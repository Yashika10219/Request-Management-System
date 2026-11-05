
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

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

  return (
    <div style={{
      minHeight: "100vh",
      background: "#f1f5f9",
      padding: 30
    }}>
      <header style={{
        background: "#fff",
        padding: 22,
        borderRadius: 14,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 25
      }}>
        <div>
          <h2 style={{ margin: 0, color: "#0f172a" }}>
            Support Staff Dashboard
          </h2>
          <p style={{ margin: "7px 0 0", color: "#64748b" }}>
            Welcome, {user?.full_name || "Support Staff"}
          </p>
        </div>

        <button onClick={logout} style={buttonStyle}>
          Logout
        </button>
      </header>

      <section style={{
        background: "#fff",
        padding: 22,
        borderRadius: 14
      }}>
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20
        }}>
          <div>
            <h3 style={{ margin: 0, color: "#0f172a" }}>
              My Assigned Requests
            </h3>
            <p style={{ color: "#64748b", marginBottom: 0 }}>
              Requests assigned to your account
            </p>
          </div>

          <button onClick={loadRequests} style={buttonStyle}>
            Refresh
          </button>
        </div>

        {message && (
          <p style={{ color: "#15803d", fontWeight: 600 }}>
            {message}
          </p>
        )}

        {error && (
          <p style={{ color: "#dc2626", fontWeight: 600 }}>
            {error}
          </p>
        )}

        {loading ? (
          <p>Loading assigned requests...</p>
        ) : requests.length === 0 ? (
          <p style={{ color: "#64748b" }}>
            No requests have been assigned to you yet.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 16 }}>
            {requests.map((request) => (
              <article key={request.id} style={{
                border: "1px solid #e2e8f0",
                borderRadius: 12,
                padding: 18,
                background: "#fff"
              }}>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10
                }}>
                  <strong style={{ color: "#2563eb" }}>
                    {request.request_code}
                  </strong>

                  <strong style={{ color: "#0f172a" }}>
                    {request.status}
                  </strong>
                </div>

                <p><strong>Category:</strong> {request.category}</p>
                <p><strong>Priority:</strong> {request.priority}</p>
                <p><strong>Description:</strong> {request.description}</p>
                <p><strong>Request ID:</strong> {request.id}</p>

                {["Assigned", "In Progress"].includes(request.status) && (
                  <div style={{
                    display: "flex",
                    gap: 10,
                    flexWrap: "wrap",
                    marginTop: 18
                  }}>
                    {request.status === "Assigned" && (
                      <button
                        disabled={updatingId === request.id}
                        onClick={() =>
                          updateStatus(request.id, "In Progress")
                        }
                        style={{
                          ...buttonStyle,
                          background: "#d97706",
                          opacity: updatingId === request.id ? 0.6 : 1
                        }}
                      >
                        {updatingId === request.id
                          ? "Updating..."
                          : "Start Working"}
                      </button>
                    )}

                    <button
                      disabled={updatingId === request.id}
                      onClick={() =>
                        updateStatus(request.id, "Resolved")
                      }
                      style={{
                        ...buttonStyle,
                        background: "#16a34a",
                        opacity: updatingId === request.id ? 0.6 : 1
                      }}
                    >
                      {updatingId === request.id
                        ? "Updating..."
                        : "Mark as Resolved"}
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

const buttonStyle = {
  background: "#2563eb",
  color: "#fff",
  border: "none",
  borderRadius: 8,
  padding: "10px 16px",
  cursor: "pointer",
  fontWeight: 600
};
