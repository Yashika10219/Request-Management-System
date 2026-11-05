
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      await register(form.full_name, form.email, form.password);

      setSuccess("Registration successful! Redirecting to login...");

      setTimeout(() => {
        navigate("/");
      }, 1200);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Registration failed. Please try again."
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
          <span className="visual-tag">GET STARTED TODAY</span>
          <h1>Better teamwork.<br />Smarter requests.</h1>
          <p>
            Create your account and experience a simpler way
            to submit, manage and track service requests.
          </p>

          <div className="visual-preview">
            <div className="preview-top">
              <span>Your workspace</span>
              <span className="preview-dots">•••</span>
            </div>

            <div className="preview-item">
              <div className="preview-symbol">✓</div>
              <div>
                <strong>Create your account</strong>
                <small>Get started in a few simple steps</small>
              </div>
              <span className="preview-status">Easy</span>
            </div>

            <div className="preview-item">
              <div className="preview-symbol pending">↗</div>
              <div>
                <strong>Submit your requests</strong>
                <small>Keep everything organized</small>
              </div>
              <span className="preview-status reviewing">Simple</span>
            </div>

            <div className="preview-progress">
              <span></span>
            </div>
            <small className="preview-caption">
              One platform. Better workflow.
            </small>
          </div>
        </div>

        <div className="visual-bottom">
          © 2026 RequestFlow. All rights reserved.
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-form-card register-form-card">
          <div className="mobile-brand">
            <div className="brand-icon">R</div>
            <span>RequestFlow</span>
          </div>

          <span className="form-eyebrow">JOIN REQUESTFLOW</span>
          <h2>Create your account</h2>
          <p className="form-description">
            Register as an employee to get started.
          </p>

          {error && <div className="error-message">{error}</div>}
          {success && <div className="success-message">{success}</div>}

          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <label>Full name</label>
              <input
                name="full_name"
                placeholder="Enter your full name"
                value={form.full_name}
                onChange={handleChange}
                minLength={2}
                required
              />
            </div>

            <div className="auth-field">
              <label>Email address</label>
              <input
                type="email"
                name="email"
                placeholder="name@example.com"
                value={form.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="auth-field">
              <label>Password</label>
              <input
                type="password"
                name="password"
                placeholder="Minimum 8 characters"
                value={form.password}
                onChange={handleChange}
                minLength={8}
                required
              />
            </div>

            <div className="auth-field">
              <label>Confirm password</label>
              <input
                type="password"
                name="confirmPassword"
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                onChange={handleChange}
                required
              />
            </div>

            <button className="primary-btn auth-submit" disabled={loading}>
              {loading ? "Creating account..." : "Create Account"}
              {!loading && <span>→</span>}
            </button>
          </form>

          <p className="auth-footer">
            Already registered? <Link to="/">Sign in</Link>
          </p>
        </div>
      </section>
    </div>
  );
}

export default Register;
