import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import NotificationBell from "../components/NotificationBell";
import {
  LayoutDashboard,
  ClipboardList,
  ChartNoAxesCombined,
  Settings,
  Search,
  Bell,
  Clock3,
  CheckCircle2,
  CircleAlert,
  Activity,
  ArrowUpRight,
  Menu,
  X,
  RefreshCw,
  History,
  Filter,
  UserRound,
  FileText,
  TrendingUp,
  Users,
  Eye,
  LoaderCircle,
  Check,
  RotateCcw,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

import "./AdminDashboard.css";

const API_URL = "http://127.0.0.1:8000";

const STATUSES = [
  "Pending",
  "Assigned",
  "In Progress",
  "Resolved",
  "Approved",
  "Rejected",
];

const PRIORITIES = ["Low", "Medium", "High", "Critical"];

const STATUS_COLORS = [
  "#2563eb",
  "#60a5fa",
  "#0ea5e9",
  "#1d4ed8",
  "#38bdf8",
  "#93c5fd",
];

const NAV_ITEMS = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Requests", icon: ClipboardList },
  { label: "Analytics", icon: ChartNoAxesCombined },
  { label: "Settings", icon: Settings },
];

const inputStyle = {
  width: "100%",
  padding: "12px 14px",
  border: "1px solid var(--border, #e2e8f0)",
  borderRadius: 10,
  background: "var(--input-bg, #fff)",
  color: "var(--text, #172033)",
  font: "inherit",
  boxSizing: "border-box",
};

const fieldLabelStyle = {
  display: "block",
  fontSize: 13,
  fontWeight: 600,
  marginBottom: 7,
};

function normalizeRequest(item) {
  return {
    ...item,
    id: item.id,
    title: item.request_code || `Request #${item.id}`,
    description: item.description || "",
    category: item.category || "General",
    priority: item.priority || "Medium",
    status: item.status || "Pending",

    requester:
      item.requester ||
      item.full_name ||
      (item.user_id ? `User #${item.user_id}` : "Unknown user"),

    assigned_to: item.assigned_to
  ? `Staff #${item.assigned_to}`
  : "",

assigned_staff: item.assigned_staff ||
  (item.assigned_to ? `Staff #${item.assigned_to}` : ""),

    date: item.created_at
      ? new Date(item.created_at).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "-",
  };
}

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem("access_token");

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { detail: text };
  }

  if (!response.ok) {
    throw new Error(
      data.detail ||
        data.message ||
        `Request failed with status ${response.status}`
    );
  }

  return data;
}

function calculateAnalytics(requests) {
  const countStatus = (statuses) =>
    requests.filter((request) =>
      statuses.includes(request.status)
    ).length;

  const statusBreakdown = STATUSES.map((status) => ({
    status,
    count: requests.filter((request) => request.status === status).length,
  })).filter((item) => item.count > 0);

  const priorityBreakdown = PRIORITIES.map((priority) => ({
    priority,
    count: requests.filter((request) => request.priority === priority).length,
  })).filter((item) => item.count > 0);

  return {
    total_requests: requests.length,
    pending: countStatus(["Pending"]),
    approved: countStatus(["Approved"]),
    in_progress: countStatus(["In Progress"]),
    resolved: countStatus(["Resolved"]),
    rejected: countStatus(["Rejected"]),
    status_breakdown: statusBreakdown,
    priority_breakdown: priorityBreakdown,
  };
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusClass(status) {
  return (status || "Submitted")
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function getPriorityClass(priority) {
  return (priority || "Medium").toLowerCase();
}

function AdminDashboard() {
    const { user } = useAuth();
  const [activePage, setActivePage] = useState("Overview");
  const [requests, setRequests] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [slaAnalytics, setSlaAnalytics] = useState(null);
  const [apiConnected, setApiConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const [processRequest, setProcessRequest] = useState(null);
  const [historyRequest, setHistoryRequest] = useState(null);
  const [detailRequest, setDetailRequest] = useState(null);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [processForm, setProcessForm] = useState({
    status: "Assigned",
    assigned_to: "",
    remarks: "",
    changed_by: "Admin",
  });

  const [settings, setSettings] = useState({
    displayName: "Admin",
    department: "Request Management",
    notifications: true,
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const showMessage = useCallback((message, type = "success") => {
    if (type === "error") {
      setError(message);
      setSuccess("");
    } else {
      setSuccess(message);
      setError("");
    }

    window.setTimeout(() => {
      setError("");
      setSuccess("");
    }, 4000);
  }, []);

  const loadRequests = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
try {
  const requestData = await apiRequest("/requests/admin/all");

  const rawRequests = Array.isArray(requestData)
    ? requestData
    : requestData.requests || requestData.data || [];

  const normalized = rawRequests.map(normalizeRequest);

  setRequests(normalized);
  setAnalytics(null);
  setSlaAnalytics(null);
  setApiConnected(true);
  setError("");

  try {
    const slaData = await apiRequest("/requests/admin/sla-analytics");
    setSlaAnalytics(slaData);
  } catch (slaError) {
    console.error("SLA analytics loading failed:", slaError);
  }

  return normalized;
       } catch (err) {
      setApiConnected(false);
      setError(`Backend connection failed: ${err.message}`);
      return null;
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();

    const interval = window.setInterval(() => {
      loadRequests(false);
    }, 30000);

    return () => window.clearInterval(interval);
  }, [loadRequests]);

  const calculatedAnalytics = useMemo(
    () => calculateAnalytics(requests),
    [requests]
  );

  const stats = {
    ...calculatedAnalytics,
    ...(analytics || {}),
  };

  const categories = useMemo(() => {
    return [...new Set(requests.map((request) => request.category))]
      .filter(Boolean)
      .sort();
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();

    return requests.filter((request) => {
      const matchesSearch =
        !query ||
        String(request.id).toLowerCase().includes(query) ||
        request.title.toLowerCase().includes(query) ||
        request.requester.toLowerCase().includes(query) ||
        request.category.toLowerCase().includes(query) ||
        request.description.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "All" || request.status === statusFilter;

      const matchesPriority =
        priorityFilter === "All" ||
        request.priority === priorityFilter;

      const matchesCategory =
        categoryFilter === "All" ||
        request.category === categoryFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesCategory
      );
    });
  }, [
    requests,
    search,
    statusFilter,
    priorityFilter,
    categoryFilter,
  ]);

  const recentRequests = useMemo(
    () =>
      [...filteredRequests].sort(
        (a, b) => Number(b.id) - Number(a.id)
      ),
    [filteredRequests]
  );

  const statusChartData = useMemo(
    () =>
      STATUSES.map((status) => ({
        name: status,
        value: requests.filter((request) => request.status === status).length,
      })).filter((item) => item.value > 0),
    [requests]
  );

  const priorityChartData = useMemo(
    () =>
      PRIORITIES.map((priority) => ({
        name: priority,
        count: requests.filter((request) => request.priority === priority)
          .length,
      })),
    [requests]
  );

  const categoryChartData = useMemo(() => {
    const grouped = {};

    requests.forEach((request) => {
      grouped[request.category] = (grouped[request.category] || 0) + 1;
    });

    return Object.entries(grouped).map(([name, count]) => ({
      name,
      count,
    }));
  }, [requests]);

  function openProcessModal(request) {
    setProcessRequest(request);

    setProcessForm({
      status: request.status === "Resolved" ? "Approved" : "Assigned",
      assigned_to: String(request.assigned_to || "").replace(/^Staff #/, ""),
      remarks: "",
      changed_by: settings.displayName || "Admin",
    });
  }

  async function handleProcessRequest(event) {
    event.preventDefault();

    if (!processRequest) return;

    setSaving(true);

    try {
      const action = processForm.status;
      const comment = processForm.remarks.trim();

      if (action === "Assigned") {
        const staffId = Number(processForm.assigned_to);

        if (!Number.isInteger(staffId) || staffId <= 0) {
          throw new Error("Please enter a valid Support Staff user ID.");
        }

        await apiRequest(`/requests/${processRequest.id}/assign`, {
          method: "POST",
          body: JSON.stringify({
            support_staff_id: staffId,
          }),
        });
      } else if (action === "Approved" || action === "Rejected") {
        await apiRequest(`/requests/${processRequest.id}/decision`, {
          method: "PATCH",
          body: JSON.stringify({
            decision: action,
            comment: comment,
          }),
        });
      } else {
        throw new Error(
          "Admin can assign, approve or reject. Support Staff updates progress."
        );
      }

      setProcessRequest(null);

      await loadRequests(false);

      showMessage(`Request ${action.toLowerCase()} successfully!`);
    } catch (err) {
      showMessage(`Could not process request: ${err.message}`, "error");
    } finally {
      setSaving(false);
    }
  }

  async function openHistory(request) {
    setHistoryRequest(request);
    setHistory([]);
    setHistoryLoading(true);

    try {
      const data = await apiRequest(`/requests/${request.id}/history`);

      setHistory(
        Array.isArray(data)
          ? data
          : data.history || data.data || []
      );
    } catch (err) {
      showMessage(`Unable to load history: ${err.message}`, "error");
    } finally {
      setHistoryLoading(false);
    }
  }

  function clearFilters() {
    setSearch("");
    setStatusFilter("All");
    setPriorityFilter("All");
    setCategoryFilter("All");
  }

  function navigateTo(page) {
    setActivePage(page);
    setMobileMenuOpen(false);

    if (page === "Requests") {
      setStatusFilter("All");
    }
  }

  function refreshDashboard() {
    setRefreshing(true);
    loadRequests(false);
  }

  const pendingCount = Number(stats.pending) || 0;
  const inProgressCount = Number(stats.in_progress) || 0;
  const resolvedCount = Number(stats.resolved) || 0;
  const totalCount = Number(stats.total_requests) || requests.length;

  return (
    <div className="app-shell">
      {mobileMenuOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close menu"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileMenuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <Activity size={23} />
          </div>

          <div className="brand-copy">
            <h2>RequestFlow</h2>
            <span>Management Portal</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.label}
                className={`nav-item ${
                  activePage === item.label ? "active" : ""
                }`}
                onClick={() => navigateTo(item.label)}
              >
                <Icon size={19} />
                <span>{item.label}</span>

                {item.label === "Requests" && (
                  <span className="nav-count">{requests.length}</span>
                )}
              </button>
            );
          })}
        </nav>
                <Link
          to="/profile"
          className="nav-item"
          onClick={() => setMobileMenuOpen(false)}
        >
          <UserRound size={19} />
          <span>My Profile</span>
        </Link>
        <div className="sidebar-bottom">
          <div className="sidebar-help-card">
            <div className="help-icon">
              <FileText size={19} />
            </div>
            <strong>Request tracking</strong>
            <p>Manage submissions and monitor their progress.</p>
            <button
              onClick={() => navigateTo("Requests")}
              className="help-link"
            >
              Open requests <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="sidebar-user">
  <div className="user-avatar">
    {user?.profile_image ? (
      <img
        src={`http://127.0.0.1:8000${user.profile_image}`}
        alt="Profile"
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          borderRadius: "50%",
        }}
      />
    ) : (
      (user?.full_name || "A").slice(0, 1).toUpperCase()
    )}
  </div>

  <div className="user-info">
    <strong>{user?.full_name || "Administrator"}</strong>
    <span>{user?.role || "Admin"}</span>
  </div>

  <Settings size={17} className="user-settings-icon" />
</div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>

            <div>
              <div className="breadcrumb">
                Workspace <span>/</span> {activePage}
              </div>
              <h1>
                {activePage === "Overview"
                  ? "Dashboard overview"
                  : activePage === "Requests"
                    ? "Request management"
                    : activePage === "Analytics"
                      ? "Analytics & insights"
                      : "Settings"}
              </h1>
            </div>
          </div>

          <div className="topbar-actions">
            <div
              className={`connection-pill ${
                apiConnected ? "connected" : "disconnected"
              }`}
            >
              <span className="connection-dot" />
              {apiConnected ? "System online" : "Backend offline"}
            </div>

            <button
              className="icon-button"
              onClick={refreshDashboard}
              title="Refresh data"
              disabled={refreshing}
            >
              <RefreshCw
                size={18}
                className={refreshing ? "spin-animation" : ""}
              />
            </button>

            <NotificationBell />

            <div className="topbar-avatar">
              {(settings.displayName || "A").slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>

        {(error || success) && (
          <div
            className={`app-alert ${error ? "alert-error" : "alert-success"}`}
            role="status"
          >
            {error ? (
              <CircleAlert size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
            <span>{error || success}</span>
            <button
              onClick={() => {
                setError("");
                setSuccess("");
              }}
              aria-label="Dismiss message"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {activePage === "Overview" && (
          <OverviewPage
            requests={recentRequests}
            stats={stats}
            statusChartData={statusChartData}
            categoryChartData={categoryChartData}
            loading={loading}
            apiConnected={apiConnected}
            onProcess={openProcessModal}
            onHistory={openHistory}
            onViewAll={() => navigateTo("Requests")}
            onNavigate={navigateTo}
          />
        )}

        {activePage === "Requests" && (
          <RequestsPage
            requests={recentRequests}
            search={search}
            setSearch={setSearch}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            priorityFilter={priorityFilter}
            setPriorityFilter={setPriorityFilter}
            categoryFilter={categoryFilter}
            setCategoryFilter={setCategoryFilter}
            categories={categories}
            onClearFilters={clearFilters}
            onProcess={openProcessModal}
            onHistory={openHistory}
            onDetails={setDetailRequest}
            apiConnected={apiConnected}
            loading={loading}
          />
        )}

        {activePage === "Analytics" && (
          <AnalyticsPage
            requests={requests}
            slaAnalytics={slaAnalytics}
            stats={stats}
            statusChartData={statusChartData}
            priorityChartData={priorityChartData}
            categoryChartData={categoryChartData}
            onNavigate={navigateTo}
          />
        )}

        {activePage === "Settings" && (
          <SettingsPage
            settings={settings}
            setSettings={setSettings}
            onSave={() => showMessage("Settings saved for this session.")}
            apiConnected={apiConnected}
          />
        )}

        <footer className="app-footer">
          <span>© 2026 RequestFlow Management System</span>
          <span>
            <span
              className={`footer-status ${
                apiConnected ? "online" : "offline"
              }`}
            />
            {apiConnected ? "Connected to FastAPI" : "Waiting for backend"}
          </span>
        </footer>
      </main>

      {processRequest && (
        <Modal
          title={`Process request #${processRequest.id}`}
          subtitle="REQUEST PROCESSING"
          onClose={() => setProcessRequest(null)}
        >
          <div className="process-summary">
            <div className="process-summary-icon">
              <ClipboardList size={22} />
            </div>

            <div>
              <strong>{processRequest.title}</strong>
              <p>
                {processRequest.category} - {processRequest.priority} priority
              </p>
              <StatusBadge status={processRequest.status} />
            </div>
          </div>

          <form className="modal-form" onSubmit={handleProcessRequest}>
            <div className="form-field">
              <label style={fieldLabelStyle}>Admin Action *</label>

              <select
                style={inputStyle}
                value={processForm.status}
                onChange={(e) =>
                  setProcessForm({
                    ...processForm,
                    status: e.target.value,
                  })
                }
              >
                <option value="Assigned">Assign to Support Staff</option>
                {processRequest.status === "Resolved" && (
                  <option value="Approved">Approve Request</option>
                )}
                <option value="Rejected">Reject Request</option>
              </select>

              <small className="field-hint">
                Choose an action for this request.
              </small>
            </div>

            {processForm.status === "Assigned" && (
              <div className="form-field">
                <label style={fieldLabelStyle}>
                  Support Staff User ID *
                </label>

                <input
                  type="number"
                  min="1"
                  style={inputStyle}
                  placeholder="Enter Support Staff user ID"
                  value={processForm.assigned_to}
                  onChange={(e) =>
                    setProcessForm({
                      ...processForm,
                      assigned_to: e.target.value,
                    })
                  }
                />

                <small className="field-hint">
                  Enter the numeric user ID of the Support Staff member.
                </small>
              </div>
            )}

            <div className="form-field">
              <label style={fieldLabelStyle}>Processing remarks</label>
              <textarea
                style={{ ...inputStyle, minHeight: 90, resize: "vertical" }}
                placeholder="Add notes about this status update..."
                value={processForm.remarks}
                onChange={(e) =>
                  setProcessForm({
                    ...processForm,
                    remarks: e.target.value,
                  })
                }
              />
            </div>

            <div className="form-field">
              <label style={fieldLabelStyle}>Processed by</label>
              <input
                style={inputStyle}
                value={processForm.changed_by}
                onChange={(e) =>
                  setProcessForm({
                    ...processForm,
                    changed_by: e.target.value,
                  })
                }
              />
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setProcessRequest(null);
                  openHistory(processRequest);
                }}
              >
                <History size={15} /> View history
              </button>

              <button
                type="submit"
                className="primary-button"
                disabled={saving || !apiConnected}
              >
                {saving ? (
                  <>
                    <LoaderCircle size={16} className="spin-animation" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    Save changes
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {historyRequest && (
        <Modal
          title={`Request #${historyRequest.id} history`}
          subtitle="ACTIVITY TIMELINE"
          onClose={() => setHistoryRequest(null)}
        >
          <div className="history-request-heading">
            <h3>{historyRequest.title}</h3>
            <StatusBadge status={historyRequest.status} />
          </div>

                    {historyLoading ? (
            <div className="modal-loading">
              <LoaderCircle size={24} className="spin-animation" />
              <p>Loading request history...</p>
            </div>
          ) : history.length === 0 ? (
            <div className="history-empty">
              <History size={30} />
              <h3>No history entries found</h3>
              <p>
                Processing updates will appear here if the backend has
                recorded them.
              </p>
            </div>
          ) : (
            <div className="history-list">
              {history.map((item, index) => (
                <div
                  className="history-item"
                  key={
                    item.id ||
                    `${item.created_at || item.changed_at}-${index}`
                  }
                >
                  <div className="history-marker">
                    <Activity size={15} />
                  </div>

                  <div className="history-item-content">
                    <div className="history-item-top">
                      <strong>
                        {item.action ||
                          `${item.old_status || "Created"} → ${
                            item.new_status || item.status || "Updated"
                          }`}
                      </strong>
                    </div>

                    <p>
                      {item.comment || "No remarks added for this update."}
                    </p>

                    <div className="history-meta">
                      <span>
                        <UserRound size={13} />
                        {item.actor_name || item.changed_by || "System"}
                      </span>

                      <span>{item.actor_role || "User"}</span>

                      <span>
                        <Clock3 size={13} />
                        {formatDate(item.created_at || item.changed_at)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="modal-actions">
            <button
              className="secondary-button"
              onClick={() => {
                setHistoryRequest(null);
                openProcessModal(historyRequest);
              }}
            >
              Process request
            </button>

            <button
              className="primary-button"
              onClick={() => setHistoryRequest(null)}
            >
              Close
            </button>
          </div>
        </Modal>
      )}

      {detailRequest && (
        <Modal
          title={`Request #${detailRequest.id}`}
          subtitle="REQUEST DETAILS"
          onClose={() => setDetailRequest(null)}
        >
          <div className="detail-header">
            <div>
              <h3>{detailRequest.title}</h3>
              <p>Created by {detailRequest.requester}</p>
            </div>
            <StatusBadge status={detailRequest.status} />
          </div>

          <div className="detail-grid">
            <DetailItem label="Category" value={detailRequest.category} />
            <DetailItem label="Priority" value={detailRequest.priority} />
            <DetailItem label="Requester" value={detailRequest.requester} />
            <DetailItem
              label="Assigned to"
              value={detailRequest.assigned_staff || detailRequest.assigned_to || "Unassigned"}
            />
            <DetailItem label="Created date" value={detailRequest.date} />
            <DetailItem label="Request ID" value={`#${detailRequest.id}`} />
          </div>

          <div className="detail-description">
            <strong>Description</strong>
            <p>{detailRequest.description || "No description provided."}</p>
          </div>

          <div className="modal-actions">
            <button
              className="secondary-button"
              onClick={() => {
                setDetailRequest(null);
                openHistory(detailRequest);
              }}
            >
              <History size={15} /> View history
            </button>

            <button
              className="primary-button"
              onClick={() => {
                setDetailRequest(null);
                openProcessModal(detailRequest);
              }}
            >
              Process request
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function OverviewPage({
  requests,
  stats,
  statusChartData,
  categoryChartData,
  loading,
  apiConnected,
  onProcess,
  onHistory,
  onViewAll,
  onNavigate,
}) {
  const statCards = [
    {
      title: "Total Requests",
      value: stats.total_requests || 0,
      subtitle: "All submitted requests",
      icon: ClipboardList,
      color: "blue",
      trend: "Overall volume",
    },
    {
      title: "Pending Review",
      value: stats.pending || 0,
      subtitle: "Awaiting review",
      icon: Clock3,
      color: "amber",
      trend: "Needs attention",
    },
    {
      title: "In Progress",
      value: stats.in_progress || 0,
      subtitle: "Currently being processed",
      icon: Activity,
      color: "purple",
      trend: "Active work",
    },
    {
      title: "Resolved",
      value: stats.resolved || 0,
      subtitle: "Successfully completed",
      icon: CheckCircle2,
      color: "green",
      trend: "Completed",
    },
  ];

  return (
    <div className="page-content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">WORKSPACE OVERVIEW</div>
          <h2>Good to see you back </h2>
          <p>Here's what's happening with your requests today.</p>
        </div>
      </div>

      <div className="stat-grid">
        {statCards.map((card) => {
          const Icon = card.icon;

          return (
            <div className="stat-card" key={card.title}>
              <div className="stat-card-top">
                <span className="stat-title">{card.title}</span>
                <div className={`stat-icon ${card.color}`}>
                  <Icon size={20} />
                </div>
              </div>

              <div className="stat-value">
                {loading ? "-" : card.value}
              </div>

              <div className="stat-card-bottom">
                <span>{card.subtitle}</span>
                <span className="stat-trend">
                  <TrendingUp size={13} /> {card.trend}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h3>Request status distribution</h3>
              <p>Overview of all request statuses</p>
            </div>
            <button
              className="icon-button"
              title="View analytics"
              onClick={() => onNavigate("Analytics")}
            >
              <ArrowUpRight size={17} />
            </button>
          </div>

          {statusChartData.length === 0 ? (
            <ChartEmpty loading={loading} />
          ) : (
            <div className="donut-chart-container">
              <div className="donut-chart">
                <ResponsiveContainer width="100%" height={230}>
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={66}
                      outerRadius={94}
                      paddingAngle={4}
                      stroke="none"
                    >
                      {statusChartData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={
                            STATUS_COLORS[
                              STATUSES.indexOf(entry.name) %
                                STATUS_COLORS.length
                            ]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>

                <div className="donut-center">
                  <strong>{stats.total_requests || 0}</strong>
                  <span>Total requests</span>
                </div>
              </div>

              <div className="chart-legend">
                {statusChartData.map((item) => (
                  <div className="legend-item" key={item.name}>
                    <span
                      className="legend-dot"
                      style={{
                        background:
                          STATUS_COLORS[
                            STATUSES.indexOf(item.name) %
                              STATUS_COLORS.length
                          ],
                      }}
                    />
                    <span>{item.name}</span>
                    <strong>{item.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h3>Requests by category</h3>
              <p>Distribution across departments</p>
            </div>
            <ChartNoAxesCombined size={19} />
          </div>

          {categoryChartData.length === 0 ? (
            <ChartEmpty loading={loading} />
          ) : (
            <div className="bar-chart-container">
              <ResponsiveContainer width="100%" height={270}>
                <BarChart
                  data={categoryChartData}
                  margin={{ top: 10, right: 8, left: -20, bottom: 5 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e8edf4"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      border: "1px solid #bfdbfe",
                      borderRadius: "10px",
                      boxShadow: "0 4px 12px rgba(37, 99, 235, 0.12)",
                    }}
                    labelStyle={{ color: "#172033", fontWeight: 600 }}
                    itemStyle={{ color: "#2563eb" }}
                  />
                  <Bar
                    dataKey="count"
                    name="Requests"
                    fill="#2563eb"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <RequestTable
        requests={requests}
        search=""
        setSearch={() => {}}
        statusFilter="All"
        setStatusFilter={() => {}}
        priorityFilter="All"
        setPriorityFilter={() => {}}
        categoryFilter="All"
        setCategoryFilter={() => {}}
        categories={[]}
        onClearFilters={() => {}}
        onProcess={onProcess}
        onHistory={onHistory}
        onViewAll={onViewAll}
        onDetails={() => {}}
        apiConnected={apiConnected}
        loading={loading}
        compact
      />
    </div>
  );
}

function RequestsPage({
  requests,
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  priorityFilter,
  setPriorityFilter,
  categoryFilter,
  setCategoryFilter,
  categories,
  onClearFilters,
  onProcess,
  onHistory,
  onDetails,
  apiConnected,
  loading,
}) {
  return (
    <div className="page-content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">REQUEST OPERATIONS</div>
          <h2>Manage all requests</h2>
          <p>Track submissions, assign staff and update request progress.</p>
        </div>
      </div>

      <div className="request-summary-strip">
        <div>
          <ClipboardList size={20} />
          <span>Matching requests</span>
          <strong>{requests.length}</strong>
        </div>
        <div>
          <Clock3 size={20} />
          <span>Pending</span>
          <strong>
            {
              requests.filter((request) => request.status === "Pending").length
            }
          </strong>
        </div>
        <div>
          <Activity size={20} />
          <span>In progress</span>
          <strong>
            {
              requests.filter((request) => request.status === "In Progress")
                .length
            }
          </strong>
        </div>
        <div>
          <CheckCircle2 size={20} />
          <span>Resolved</span>
          <strong>
            {
              requests.filter((request) => request.status === "Resolved")
                .length
            }
          </strong>
        </div>
      </div>

      <RequestTable
        requests={requests}
        search={search}
        setSearch={setSearch}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        priorityFilter={priorityFilter}
        setPriorityFilter={setPriorityFilter}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        categories={categories}
        onClearFilters={onClearFilters}
        onProcess={onProcess}
        onHistory={onHistory}
        onDetails={onDetails}
        apiConnected={apiConnected}
        loading={loading}
      />
    </div>
  );
}

function AnalyticsPage({
  requests,
  slaAnalytics,
  stats,
  statusChartData,
  priorityChartData,
  categoryChartData,
  onNavigate,
}) {
  const completionRate = requests.length
    ? Math.round(
        (requests.filter((request) => request.status === "Resolved").length /
          requests.length) *
          100
      )
    : 0;

  const assignedCount = requests.filter(
    (request) => request.assigned_to
  ).length;
      const staffPerformance = Array.from(
    requests.reduce((staffMap, request) => {
      if (!request.assigned_to) return staffMap;

      const staffId = String(request.assigned_to);

      if (!staffMap.has(staffId)) {
        staffMap.set(staffId, {
          name: request.assigned_staff || "Unknown Staff",
          assigned: 0,
          inProgress: 0,
          resolved: 0,
        });
      }

      const staff = staffMap.get(staffId);

      staff.assigned += 1;

      if (request.status === "In Progress") {
        staff.inProgress += 1;
      }

      if (["Resolved", "Approved"].includes(request.status)) {
        staff.resolved += 1;
      }

      return staffMap;
    }, new Map()).values()
  ).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="page-content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">PERFORMANCE REPORT</div>
          <h2>Analytics & insights</h2>
          <p>Monitor request volumes, priorities and processing outcomes.</p>
        </div>

        <button
          className="secondary-button"
          onClick={() => onNavigate("Requests")}
        >
          <ClipboardList size={16} /> View requests
        </button>
      </div>

      <div className="stat-grid analytics-stat-grid">
        <AnalyticsStat
          title="Total requests"
          value={stats.total_requests || 0}
          icon={ClipboardList}
          color="blue"
        />
        <AnalyticsStat
          title="Completion rate"
          value={`${completionRate}%`}
          icon={TrendingUp}
          color="green"
        />
        <AnalyticsStat
          title="Assigned requests"
          value={assignedCount}
          icon={Users}
          color="purple"
        />
        <AnalyticsStat
          title="Rejected requests"
          value={stats.rejected || 0}
          icon={CircleAlert}
          color="amber"
        />
      </div>

      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h3>Requests by status</h3>
              <p>Current workload and completion</p>
            </div>
          </div>

          {statusChartData.length === 0 ? (
            <ChartEmpty />
          ) : (
            <div className="bar-chart-container">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={statusChartData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e8edf4"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="value"
                    name="Requests"
                    fill="#2563eb"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h3>Priority distribution</h3>
              <p>Requests grouped by urgency</p>
            </div>
          </div>

          <div className="priority-analytics-list">
            {priorityChartData.map((item) => {
              const percentage = requests.length
                ? Math.round((item.count / requests.length) * 100)
                : 0;

              return (
                <div className="priority-analytics-item" key={item.name}>
                  <div className="priority-analytics-heading">
                    <span
                      className={`priority-pill ${item.name.toLowerCase()}`}
                    >
                      <span />
                      {item.name}
                    </span>
                    <strong>{item.count}</strong>
                  </div>

                  <div className="analytics-progress-track">
                    <div
                      className={`analytics-progress-fill ${item.name.toLowerCase()}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>

                  <span className="analytics-percentage">
                    {percentage}% of requests
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      {/* Resolution Time & SLA Performance */}
      <section className="panel chart-panel analytics-category-panel">
        <div className="panel-heading">
          <div>
            <h3>Resolution Time & SLA Performance</h3>
            <p>Track request resolution time against priority-based SLA targets</p>
          </div>
        </div>

        <div className="stat-grid analytics-stat-grid">
          <AnalyticsStat
            title="Total Resolved"
            value={slaAnalytics?.total_resolved ?? 0}
            icon={CheckCircle2}
            color="green"
          />
          <AnalyticsStat
            title="Average Resolution"
            value={`${slaAnalytics?.average_resolution_hours ?? 0} hrs`}
            icon={Clock3}
            color="blue"
          />
          <AnalyticsStat
            title="SLA Met"
            value={slaAnalytics?.sla_met ?? 0}
            icon={CheckCircle2}
            color="green"
          />
          <AnalyticsStat
            title="SLA Breached"
            value={(slaAnalytics?.sla_breached ?? 0) + (slaAnalytics?.pending_breached ?? 0)}
            icon={CircleAlert}
            color="amber"
          />
        </div>

        <div className="sla-records-list">
          {(slaAnalytics?.resolution_records ?? []).length === 0 ? (
            <ChartEmpty />
          ) : (
            slaAnalytics.resolution_records.map((record) => (
              <div className="sla-record-item" key={record.request_id}>
                <div>
                  <strong>Request #{record.request_id}</strong>
                  <span>{record.priority} Priority</span>
                </div>
                <div>
                  <strong>{record.resolution_hours} hrs</strong>
                  <span>Target: {record.sla_target_hours} hrs</span>
                </div>
                <span className={record.sla_status === "Met" ? "sla-met" : "sla-breached"}>
                  {record.sla_status}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
      <section className="panel chart-panel analytics-category-panel">
        <div className="panel-heading">
          <div>
            <h3>Category performance</h3>
            <p>Number of requests received in each category</p>
          </div>
        </div>

        {categoryChartData.length === 0 ? (
          <ChartEmpty />
        ) : (
          <div className="bar-chart-container">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={categoryChartData}
                margin={{ top: 10, right: 20, left: -20, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e8edf4"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip />
                <Bar
                  dataKey="count"
                  name="Requests"
                  fill="#38bdf8"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
      <section className="panel chart-panel analytics-category-panel">
        <div className="panel-heading">
          <div>
            <h3>Staff Performance</h3>
            <p>Request assignment and resolution performance by staff member</p>
          </div>
        </div>

        {staffPerformance.length === 0 ? (
          <ChartEmpty />
        ) : (
          <div className="staff-performance-list">
  {staffPerformance.map((staff) => {
    const completionRate = staff.assigned
      ? Math.round((staff.resolved / staff.assigned) * 100)
      : 0;

    return (
      <div className="staff-performance-item" key={staff.name}>
        <div className="staff-performance-top">
          <strong>{staff.name}</strong>
          <span>{completionRate}% Completed</span>
        </div>

        <div className="staff-progress-track">
          <div
            className="staff-progress-fill"
            style={{ width: `${completionRate}%` }}
          />
        </div>

        <div className="staff-performance-stats">
          <span>
            Assigned: <strong>{staff.assigned}</strong>
          </span>
          <span>
            In Progress: <strong>{staff.inProgress}</strong>
          </span>
          <span>
            Resolved: <strong>{staff.resolved}</strong>
          </span>
        </div>
      </div>
    );
  })}
</div>
        )}
      </section>
    </div>
  );
}


function SettingsPage({ settings, setSettings, onSave, apiConnected }) {
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [createdStaff, setCreatedStaff] = useState(null);
  const [staffError, setStaffError] = useState("");

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setCreatingStaff(true);
    setCreatedStaff(null);
    setStaffError("");

    try {
      const data = await apiRequest("/auth/admin/create-user", {
        method: "POST",
        body: JSON.stringify({
          full_name: staffName.trim(),
          email: staffEmail.trim(),
          password: staffPassword,
          role: "Support Staff",
        }),
      });

      setCreatedStaff(data);
      setStaffPassword("");
    } catch (error) {
      setStaffError(error.message || "Unable to create Support Staff.");
    } finally {
      setCreatingStaff(false);
    }
  };

  return (
    <div className="page-content">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">PREFERENCES</div>
          <h2>Workspace settings</h2>
          <p>Manage your workspace and support staff.</p>
        </div>
      </div>

      <section className="panel settings-panel">
        <div className="panel-heading">
          <div>
            <h3>Administrator profile</h3>
            <p>Personalize your workspace display.</p>
          </div>
          <div className="settings-icon">
            <UserRound size={21} />
          </div>
        </div>

        <div className="settings-form">
          <div className="form-field">
            <label style={fieldLabelStyle}>Display name</label>
            <input
              style={inputStyle}
              value={settings.displayName}
              onChange={(e) =>
                setSettings({ ...settings, displayName: e.target.value })
              }
              placeholder="Enter your name"
            />
          </div>

          <div className="form-field">
            <label style={fieldLabelStyle}>Department</label>
            <input
              style={inputStyle}
              value={settings.department}
              onChange={(e) =>
                setSettings({ ...settings, department: e.target.value })
              }
              placeholder="Enter department"
            />
          </div>

          <label className="settings-toggle-row">
            <div>
              <strong>Dashboard notifications</strong>
              <p>Show pending request notification indicators.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.notifications}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  notifications: e.target.checked,
                })
              }
            />
          </label>

          <div className="settings-connection">
            <div>
              <strong>Backend connection</strong>
              <p>FastAPI request management service</p>
            </div>
            <span
              className={`connection-pill ${
                apiConnected ? "connected" : "disconnected"
              }`}
            >
              <span className="connection-dot" />
              {apiConnected ? "Connected" : "Disconnected"}
            </span>
          </div>

          <button className="primary-button" onClick={onSave}>
            <Check size={16} /> Save preferences
          </button>

          <p className="settings-note">
            Note: these preferences are stored in the current browser session
            and are not saved to the database.
          </p>
        </div>
      </section>

      <section className="panel settings-panel" style={{ marginTop: 24 }}>
        <div className="panel-heading">
          <div>
            <h3>Create Support Staff Account</h3>
            <p>Add a staff member who can receive assigned requests.</p>
          </div>
          <div className="settings-icon">
            <UserRound size={21} />
          </div>
        </div>

        <form className="settings-form" onSubmit={handleCreateStaff}>
          <div className="form-field">
            <label style={fieldLabelStyle}>Full Name</label>
            <input
              style={inputStyle}
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Enter staff full name"
              required
            />
          </div>

          <div className="form-field">
            <label style={fieldLabelStyle}>Email Address</label>
            <input
              style={inputStyle}
              type="email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="Enter staff email"
              required
            />
          </div>

          <div className="form-field">
            <label style={fieldLabelStyle}>Password</label>
            <input
              style={inputStyle}
              type="password"
              value={staffPassword}
              onChange={(e) => setStaffPassword(e.target.value)}
              placeholder="Create a password"
              minLength={6}
              required
            />
          </div>

          {staffError && (
            <p style={{ color: "#dc2626", fontSize: 14 }}>
              {staffError}
            </p>
          )}

          {createdStaff && (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                background: "#ecfdf5",
                border: "1px solid #a7f3d0",
                color: "#065f46",
              }}
            >
              <strong>Support Staff created successfully!</strong>
              <p>Name: {createdStaff.full_name}</p>
              <p>
                User ID: <strong>{createdStaff.user_id}</strong>
              </p>
              <p>Email: {createdStaff.email}</p>
              <p>Save this User ID for assigning requests.</p>
            </div>
          )}

          <button
            className="primary-button"
            type="submit"
            disabled={creatingStaff || !apiConnected}
          >
            {creatingStaff ? "Creating Account..." : "Create Support Staff"}
          </button>
        </form>
      </section>
    </div>
  );
}


function RequestTable({
  requests,
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  priorityFilter,
  setPriorityFilter,
  categoryFilter,
  setCategoryFilter,
  categories,
  onClearFilters,
  onProcess,
  onHistory,
  onViewAll,
  onDetails,
  apiConnected,
  loading,
  compact = false,
}) {
  return (
    <section className="panel table-panel">
      <div className="panel-heading table-heading">
        <div>
          <h3>{compact ? "Recent Requests" : "All Requests"}</h3>
          <p>
            {compact
              ? "Search, process and track recent submissions"
              : "Search, filter, assign, process and track submissions"}
          </p>
        </div>

        {onViewAll && (
          <button className="subtle-button" onClick={onViewAll}>
            View all <ArrowUpRight size={15} />
          </button>
        )}
      </div>

      <div className="table-toolbar">
        <div className="search-box">
          <Search size={17} />
          <input
            type="text"
            placeholder="Search ID, title, requester..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {!compact && (
          <div className="request-filters">
            <label className="filter-field">
              <Filter size={14} /> Status
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>

            <label className="filter-field">
              Priority
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="All">All priorities</option>
                {PRIORITIES.map((priority) => (
                  <option key={priority}>{priority}</option>
                ))}
              </select>
            </label>

            <label className="filter-field">
              Category
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="All">All categories</option>
                {categories.map((category) => (
                  <option key={category}>{category}</option>
                ))}
              </select>
            </label>

            <button className="secondary-button" onClick={onClearFilters}>
              <RotateCcw size={14} /> Clear filters
            </button>
          </div>
        )}
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>REQUEST</th>
              <th>REQUESTER</th>
              <th>PRIORITY</th>
              <th>STATUS</th>
              <th>ASSIGNED TO</th>
              <th>DATE</th>
              <th>ACTIONS</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="empty-state">
                  <LoaderCircle size={24} className="spin-animation" />
                  <span>Loading requests...</span>
                </td>
              </tr>
            ) : requests.length === 0 ? (
              <tr>
                <td colSpan="7" className="empty-state">
                  <ClipboardList size={26} />
                  <span>No matching requests found.</span>
                </td>
              </tr>
            ) : (
              requests.map((request) => (
                <tr key={request.id}>
                  <td>
                    <div className="request-cell">
                      <div className="request-mini-icon">
                        <ClipboardList size={17} />
                      </div>

                      <div>
                        <strong>{request.title}</strong>
                        <span>
                          #{request.id} - {request.category}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td>
                    <div className="requester-cell">
                      <div className="small-avatar">
                        {(request.requester || "U")
                          .slice(0, 1)
                          .toUpperCase()}
                      </div>
                      <span>{request.requester}</span>
                    </div>
                  </td>

                  <td>
                    <span
                      className={`priority-pill ${getPriorityClass(
                        request.priority
                      )}`}
                    >
                      <span /> {request.priority}
                    </span>
                  </td>

                  <td>
                    <StatusBadge status={request.status} />
                  </td>

                  <td>{request.assigned_staff || request.assigned_to || "Unassigned"}</td>
                  <td className="date-cell">{request.date || "-"}</td>

                  <td>
                    <div className="table-action-buttons">
                      <button
                        className="secondary-button"
                        onClick={() => onProcess(request)}
                        disabled={!apiConnected}
                        title="Process request"
                      >
                        Process
                      </button>

                      {onDetails && (
                        <button
                          className="secondary-button action-icon-button"
                          onClick={() => onDetails(request)}
                          title="View details"
                        >
                          <Eye size={14} />
                        </button>
                      )}

                      <button
                        className="secondary-button action-icon-button"
                        onClick={() => onHistory(request)}
                        title="View activity history"
                      >
                        <History size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="table-footer">
        <span>
          Showing <strong>{requests.length}</strong> requests
        </span>

        <span className="table-footer-note">
          <CircleAlert size={14} />
          {apiConnected ? "Connected to backend" : "Backend disconnected"}
        </span>
      </div>
    </section>
  );
}

function StatusBadge({ status }) {
  return (
    <span className={`status-badge status-${getStatusClass(status)}`}>
      <span className="status-badge-dot" />
      {status || "Submitted"}
    </span>
  );
}

function AnalyticsStat({ title, value, icon: Icon, color }) {
  return (
    <div className="stat-card analytics-stat-card">
      <div className="stat-card-top">
        <span className="stat-title">{title}</span>
        <div className={`stat-icon ${color}`}>
          <Icon size={20} />
        </div>
      </div>

      <div className="stat-value">{value}</div>
      <div className="stat-card-bottom">
        <span>Based on current requests</span>
      </div>
    </div>
  );
}

function ChartEmpty({ loading = false }) {
  return (
    <div className="chart-empty">
      {loading ? (
        <LoaderCircle size={26} className="spin-animation" />
      ) : (
        <ChartNoAxesCombined size={29} />
      )}
      <strong>{loading ? "Loading data..." : "No analytics data yet"}</strong>
      <p>
        {loading
          ? "Please wait while requests are loaded."
          : "Requests will appear here once employees submit them."}
      </p>
    </div>
  );
}

function DetailItem({ label, value }) {
  return (
    <div className="detail-item">
      <span>{label}</span>
      <strong>{value || "-"}</strong>
    </div>
  );
}

function Modal({ title, subtitle, onClose, children }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="request-modal"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-header">
          <div>
            <p className="eyebrow">{subtitle}</p>
            <h2>{title}</h2>
          </div>

          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

export default AdminDashboard;
