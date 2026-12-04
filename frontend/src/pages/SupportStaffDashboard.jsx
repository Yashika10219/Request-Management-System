import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import NotificationBell from "../components/NotificationBell";

const API_URL = "http://127.0.0.1:8000";

export default function SupportStaffDashboard() {
  const { user, logout } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [message, setMessage] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("access_token");

      const response = await fetch(
        `${API_URL}/requests/support/assigned`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to load assigned requests.");
      }

      setRequests(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const updateStatus = async (requestId, newStatus) => {
    try {
      setUpdatingId(requestId);
      setError("");
      setMessage("");

      const token = localStorage.getItem("access_token");

      const response = await fetch(
        `${API_URL}/requests/${requestId}/status`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: newStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Status update failed.");
      }

      setMessage(`Request successfully marked as ${newStatus}.`);
      await loadRequests();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const getPriorityClass = (priority) => {
    return (priority || "Medium").toLowerCase();
  };

  const getStatusClass = (status) => {
    return (status || "Pending").toLowerCase().replace(/\s+/g, "-");
  };

  return (
    <div className="support-dashboard">
      <header className="support-header">
        <div className="support-welcome">
          <span className="support-eyebrow">WORKSPACE</span>
          {user?.profile_image && (
  <img
    src={`http://127.0.0.1:8000${user.profile_image}`}
    alt="Profile"
    style={{
      width: "55px",
      height: "55px",
      borderRadius: "50%",
      objectFit: "cover",
      marginBottom: "10px",
    }}
  />
)}
          <h1>Support Staff Dashboard</h1>
          <p>
            Welcome back, <strong>{user?.full_name || "Support Staff"}</strong>
          </p>
        </div>

                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <NotificationBell />
          <Link
            to="/profile"
            style={{
              textDecoration: "none",
              padding: "10px 16px",
              borderRadius: "8px",
              background: "#2563eb",
              color: "#ffffff",
              fontWeight: "600",
            }}
          >
            My Profile
          </Link>

          <button onClick={logout} className="support-logout-btn">
            Logout
          </button>
        </div>
      </header>

      <section className="support-content-card">
        <div className="support-section-heading">
          <div>
            <span className="support-eyebrow">REQUEST MANAGEMENT</span>
            <h2>My Assigned Requests</h2>
            <p>View and manage requests assigned to your account.</p>
          </div>

          <button onClick={loadRequests} className="support-refresh-btn" disabled={loading}>
            {loading ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>

        <div className="support-summary">
          <div className="support-summary-item">
            <span>Total Assigned</span>
            <strong>{requests.length}</strong>
          </div>
          <div className="support-summary-item">
            <span>In Progress</span>
            <strong>{requests.filter((r) => r.status === "In Progress").length}</strong>
          </div>
          <div className="support-summary-item">
            <span>Resolved</span>
            <strong>{requests.filter((r) => r.status === "Resolved").length}</strong>
          </div>
        </div>

        {message && <div className="support-message success">{message}</div>}
        {error && <div className="support-message error">{error}</div>}

        {loading ? (
          <div className="support-empty-state">Loading assigned requests...</div>
        ) : requests.length === 0 ? (
          <div className="support-empty-state">
            <div className="support-empty-icon">📋</div>
            <h3>No assigned requests yet</h3>
            <p>Requests assigned to your account will appear here.</p>
          </div>
        ) : (
          <div className="support-request-list">
            {requests.map((request) => (
              <article key={request.id} className="support-request-card">
                <div className="support-request-top">
                  <div>
                    <span className="support-request-label">REQUEST CODE</span>
                    <h3>{request.request_code}</h3>
                  </div>

                  <span className={`support-status ${getStatusClass(request.status)}`}>
                    {request.status}
                  </span>
                </div>

                <div className="support-request-details">
                  <div className="support-detail">
                    <span>Category</span>
                    <strong>{request.category}</strong>
                  </div>

                  <div className="support-detail">
                    <span>Priority</span>
                    <strong className={`support-priority ${getPriorityClass(request.priority)}`}>
                      {request.priority}
                    </strong>
                  </div>

                  <div className="support-detail">
                    <span>Request ID</span>
                    <strong>#{request.id}</strong>
                  </div>

                  <div className="support-detail support-description">
                    <span>Description</span>
                    <strong>{request.description}</strong>
                  </div>
                </div>

                {["Assigned", "In Progress"].includes(request.status) && (
                  <div className="support-request-actions">
                    {request.status === "Assigned" && (
                      <button
                        disabled={updatingId === request.id}
                        onClick={() => updateStatus(request.id, "In Progress")}
                        className="support-start-btn"
                      >
                        {updatingId === request.id ? "Updating..." : "Start Working"}
                      </button>
                    )}

                    <button
                      disabled={updatingId === request.id}
                      onClick={() => updateStatus(request.id, "Resolved")}
                      className="support-resolve-btn"
                    >
                      {updatingId === request.id ? "Updating..." : "Mark as Resolved"}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
