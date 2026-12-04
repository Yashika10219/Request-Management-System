
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import "./MyRequests.css";

function MyRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [history, setHistory] = useState([]);
  const [comment, setComment] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        const response = await api.get("/requests/");
        setRequests(response.data);
      } catch (err) {
        const detail = err.response?.data?.detail;
        setError(
          typeof detail === "string"
            ? detail
            : "Unable to load your requests."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, []);

  const getStatusClass = (status) => {
    return status?.toLowerCase().replace(/\s+/g, "-") || "pending";
  };
    const openActivity = async (request) => {
    setSelectedRequest(request);
    setHistory([]);
    setComment("");
    setReopenReason("");
    setActionMessage("");
    setActionLoading(true);

    try {
      const response = await api.get(`/requests/${request.id}/history`);
      setHistory(response.data);
    } catch (err) {
      setActionMessage("Unable to load request activity.");
    } finally {
      setActionLoading(false);
    }
  };

  const submitComment = async () => {
    if (!comment.trim() || !selectedRequest) return;

    setActionLoading(true);
    setActionMessage("");

    try {
      await api.post(
        `/requests/${selectedRequest.id}/comments`,
        { comment: comment.trim() }
      );

      setComment("");
      const response = await api.get(
        `/requests/${selectedRequest.id}/history`
      );
      setHistory(response.data);
      setActionMessage("Comment added successfully.");
    } catch (err) {
      setActionMessage(
        err.response?.data?.detail || "Unable to add comment."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const reopenRequest = async () => {
    if (!reopenReason.trim() || !selectedRequest) return;

    setActionLoading(true);
    setActionMessage("");

    try {
      const response = await api.patch(
        `/requests/${selectedRequest.id}/reopen`,
        { reason: reopenReason.trim() }
      );

      setSelectedRequest(response.data);
      setRequests((prev) =>
        prev.map((r) =>
          r.id === selectedRequest.id ? response.data : r
        )
      );

      setReopenReason("");

      const historyResponse = await api.get(
        `/requests/${selectedRequest.id}/history`
      );
      setHistory(historyResponse.data);

      setActionMessage("Request reopened successfully.");
    } catch (err) {
      setActionMessage(
        err.response?.data?.detail || "Unable to reopen request."
      );
    } finally {
      setActionLoading(false);
    }
  };
  return (
    <AppLayout
      title="My Requests"
      subtitle="View and track all your submitted service requests."
      active="requests"
    >
      <section className="page-intro requests-intro">
        <div>
          <span className="page-eyebrow">REQUEST MANAGEMENT</span>
          <h1>My Submitted Requests</h1>
          <p>
            Keep track of your requests and monitor their current status.
          </p>
        </div>

        <Link to="/create-request" className="primary-btn new-request-btn">
          ＋ Create Request
        </Link>
      </section>

      <section className="request-stats">
        <div className="stat-card">
          <span>Total Requests</span>
          <strong>{requests.length}</strong>
        </div>

        <div className="stat-card">
          <span>Pending Requests</span>
          <strong>
            {requests.filter((r) => r.status === "Pending").length}
          </strong>
        </div>

        <div className="stat-card">
          <span>Resolved Requests</span>
          <strong>
            {requests.filter((r) => r.status === "Resolved").length}
          </strong>
        </div>
      </section>

      <section className="content-card requests-table-card">
        <div className="content-card-heading">
          <div>
            <h3>Request History</h3>
            <p>All requests submitted through your account.</p>
          </div>
          <span className="request-count">
            {requests.length} Records
          </span>
        </div>

        {loading && (
          <div className="table-message">Loading your requests...</div>
        )}

        {error && (
          <div className="error-message">{error}</div>
        )}

        {!loading && !error && requests.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon">▤</div>
            <h3>No requests yet</h3>
            <p>You haven't submitted any service requests.</p>
            <Link to="/create-request" className="primary-btn new-request-btn">
              Create Your First Request
            </Link>
          </div>
        )}

        {!loading && !error && requests.length > 0 && (
          <div className="table-wrapper">
            <table className="requests-table">
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Category</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Submitted Date</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <td>
                      <strong className="request-code">
                        {request.request_code}
                      </strong>
                    </td>
                    <td>{request.category}</td>
                    <td>
                      <span className={`priority-badge ${request.priority?.toLowerCase()}`}>
                        {request.priority}
                      </span>
                    </td>
                    <td>
                      <span className={`status-badge ${getStatusClass(request.status)}`}>
                        {request.status}
                      </span>
                    </td>
                    <td>
                      {request.created_at
                        ? new Date(request.created_at).toLocaleDateString()
                        : "—"}
                    </td>
                    <td>
  <button
    className="secondary-btn"
    onClick={() => openActivity(request)}
  >
    View Activity
  </button>
</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
            {selectedRequest && (
        <section className="content-card activity-panel">
          <div className="content-card-heading">
            <div>
              <h3>Request Activity</h3>
              <p>
                Activity for {selectedRequest.request_code}
              </p>
            </div>

            <button
              className="secondary-btn"
              onClick={() => setSelectedRequest(null)}
            >
              Close
            </button>
          </div>

          {actionMessage && (
            <div className="table-message">{actionMessage}</div>
          )}

          {actionLoading && (
            <div className="table-message">Please wait...</div>
          )}

          <h4>Activity Timeline</h4>

          {history.length === 0 ? (
            <p>No activity found.</p>
          ) : (
            history.map((item, index) => (
              <div key={item.id || index} className="activity-item">
                <strong>{item.action}</strong>
                <p>
                  {item.actor_name} ({item.actor_role})
                </p>

                {item.old_status && (
                  <p>
                    {item.old_status} → {item.new_status}
                  </p>
                )}

                {item.comment && <p>{item.comment}</p>}

                <small>
                  {item.created_at
                    ? new Date(item.created_at).toLocaleString()
                    : ""}
                </small>
              </div>
            ))
          )}

          <div className="comment-section">
            <h4>Add Comment</h4>

            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Write your comment..."
              rows={3}
              className="activity-textarea"
            />

            <button
              className="primary-btn"
              onClick={submitComment}
              disabled={actionLoading || !comment.trim()}
            >
              Add Comment
            </button>
          </div>

          {selectedRequest.status === "Resolved" && (
            <div className="reopen-section">
              <h4>Reopen Request</h4>

              <textarea
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="Explain why this request needs to be reopened..."
                rows={3}
                className="activity-textarea"
              />

              <button
                className="primary-btn"
                onClick={reopenRequest}
                disabled={actionLoading || !reopenReason.trim()}
              >
                Reopen Request
              </button>
            </div>
          )}
        </section>
      )}
    </AppLayout>
  );
}

export default MyRequests;
