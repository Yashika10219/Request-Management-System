import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  PlusCircle,
  ClipboardList,
  UserRound,
  LogOut,
  Mail,
  ShieldCheck,
  ArrowRight,
  FilePlus2,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import NotificationBell from "../components/NotificationBell";
import AdminDashboard from "./AdminDashboard";
import SupportStaffDashboard from "./SupportStaffDashboard";

function Dashboard() {
  const { user, logout } = useAuth();

  if (user?.role === "Admin") {
    return <AdminDashboard />;
  }

  if (user?.role === "Support Staff") {
    return <SupportStaffDashboard />;
  }

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">R</div>
          RequestFlow
        </div>

        <nav>
          <Link to="/dashboard" className="nav-link active">
            <LayoutDashboard size={20} />
            Dashboard
          </Link>

          <Link to="/create-request" className="nav-link">
            <PlusCircle size={20} />
            Create Request
          </Link>

          <Link to="/my-requests" className="nav-link">
            <ClipboardList size={20} />
            My Requests
          </Link>

          <Link to="/profile" className="nav-link">
            <UserRound size={20} />
            My Profile
          </Link>
        </nav>

        <button className="logout-btn" onClick={logout}>
          <LogOut size={19} />
          Logout
        </button>
      </aside>

      <main className="dashboard-main">
        <header className="topbar">
          <div>
            <h2>Dashboard</h2>
            <p>Welcome to your Request Management System.</p>
          </div>

          <div className="user-info">
          <NotificationBell />
            <div className="avatar">
              {user?.full_name?.charAt(0).toUpperCase()}
            </div>

            <div>
              <strong>{user?.full_name}</strong>
              <small>{user?.role}</small>
            </div>
          </div>
        </header>

        <section className="welcome-card">
          <div>
            <span className="welcome-label">EMPLOYEE PORTAL</span>

            <h1>
              Hello, {user?.full_name?.split(" ")[0]}!
            </h1>

            <p>
              Welcome to your employee portal. Create service
              requests and track their progress from one place.
            </p>

            <Link to="/create-request" className="welcome-btn">
              Create New Request
              <ArrowRight size={19} />
            </Link>
          </div>

          <div className="welcome-art">R</div>
        </section>

        <h3 className="section-heading">Account Overview</h3>

        <section className="overview-grid">
          <div className="overview-card">
            <span className="overview-icon">
              <UserRound size={22} />
            </span>

            <p>Account Name</p>
            <h3>{user?.full_name}</h3>
          </div>

          <div className="overview-card">
            <span className="overview-icon">
              <Mail size={22} />
            </span>

            <p>Email Address</p>
            <h3>{user?.email}</h3>
          </div>

          <div className="overview-card">
            <span className="overview-icon">
              <ShieldCheck size={22} />
            </span>

            <p>Account Role</p>
            <h3>{user?.role}</h3>
          </div>
        </section>

        <h3 className="section-heading">Request Management</h3>

        <section className="overview-grid">
          <div className="overview-card">
            <span className="overview-icon">
              <FilePlus2 size={22} />
            </span>

            <p>Submit a new issue</p>
            <h3>Create Request</h3>

            <Link to="/create-request" className="welcome-btn">
              Submit Request
              <ArrowRight size={18} />
            </Link>
          </div>

          <div className="overview-card">
            <span className="overview-icon">
              <ClipboardList size={22} />
            </span>

            <p>Check your submissions</p>
            <h3>My Requests</h3>

            <Link to="/my-requests" className="welcome-btn">
              View Requests
              <ArrowRight size={18} />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}

export default Dashboard;
