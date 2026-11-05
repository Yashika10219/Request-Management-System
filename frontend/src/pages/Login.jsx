import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-visual">
        <div className="visual-brand">
          <div className="brand-icon">R</div>
          <span>RequestFlow</span>
        </div>

        <div className="visual-content">
          <span className="visual-tag">SMART REQUEST MANAGEMENT</span>
          <h1>Every request.<br />One simple flow.</h1>
          <p>
            Manage requests, track progress and stay connected
            with your team — all in one place.
          </p>

          <div className="visual-preview">
            <div className="preview-top">
              <span>Request Overview</span>
              <span className="preview-dots">•••</span>
            </div>

            <div className="preview-item">
              <div className="preview-symbol">✓</div>
              <div>
                <strong>Request submitted</strong>
                <small>Your request is in the system</small>
              </div>
              <span className="preview-status">Done</span>
            </div>

            <div className="preview-item">
              <div className="preview-symbol pending">↗</div>
              <div>
                <strong>Under review</strong>
                <small>Team is reviewing your request</small>
              </div>
              <span className="preview-status reviewing">Active</span>
            </div>

            <div className="preview-progress">
              <span></span>
            </div>
            <small className="preview-caption">Simple. Organized. Efficient.</small>
          </div>
        </div>

        <div className="visual-bottom">
          © 2026 RequestFlow. All rights reserved.
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-form-card">
          <div className="mobile-brand">
            <div className="brand-icon">R</div>
            <span>RequestFlow</span>
          </div>

          <span className="form-eyebrow">WELCOME BACK</span>
          <h2>Sign in to your account</h2>
          <p className="form-description">
            Enter your details to access your workspace.
          </p>

          {error && <div className="error-message">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <label>Email address</label>
              <input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label>Password</label>
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button className="primary-btn auth-submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
              {!loading && <span>→</span>}
            </button>
          </form>

          <p className="auth-footer">
            Don't have an account? <Link to="/register">Create account</Link>
          </p>
        </div>
      </section>
    </div>
  );
}

export default Login;