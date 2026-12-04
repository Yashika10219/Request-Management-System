
import { useEffect, useRef, useState } from "react";
import AppLayout from "../components/AppLayout";
import { useAuth } from "../context/AuthContext";

function Profile() {
  const { user, updateProfile, uploadProfilePhoto } = useAuth();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [photoLoading, setPhotoLoading] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const profileImageUrl = previewUrl
    ? previewUrl
    : user?.profile_image
      ? `http://127.0.0.1:8000${user.profile_image}`
      : "";

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    setMessage("");
    setError("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG and WEBP images are allowed.");
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Photo size must be less than 2 MB.");
      e.target.value = "";
      return;
    }

    setSelectedPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handlePhotoUpload = async () => {
    if (!selectedPhoto) {
      setError("Please choose a photo first.");
      return;
    }

    setPhotoLoading(true);
    setMessage("");
    setError("");

    try {
      await uploadProfilePhoto(selectedPhoto);

      setSelectedPhoto(null);
      setPreviewUrl("");
      setMessage("Profile photo uploaded successfully!");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        typeof detail === "string"
          ? detail
          : "Unable to upload profile photo."
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");

    if (fullName.trim().length < 2) {
      setError("Full name must contain at least 2 characters.");
      return;
    }

    setLoading(true);

    try {
      await updateProfile(fullName.trim());
      setMessage("Profile updated successfully!");
    } catch (err) {
      const detail = err.response?.data?.detail;

      setError(
        typeof detail === "string"
          ? detail
          : "Unable to update profile."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout
      title="My Profile"
      subtitle="Manage your personal information and account details."
      active="profile"
    >
      <section className="page-intro">
        <div>
          <span className="page-eyebrow">ACCOUNT SETTINGS</span>
          <h1>Personal Information</h1>
          <p>
            View your account details and update your personal information.
          </p>
        </div>

        <div className="page-intro-icon">♙</div>
      </section>

      <section className="content-card profile-content-card">
        <div className="profile-header">
          <div
            className="profile-avatar"
            style={{
              width: "90px",
              height: "90px",
              borderRadius: "50%",
              overflow: "hidden",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "32px",
              flexShrink: 0,
            }}
          >
            {profileImageUrl ? (
              <img
                src={profileImageUrl}
                alt="Profile"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                }}
              />
            ) : (
              user?.full_name?.charAt(0).toUpperCase()
            )}
          </div>

          <div>
            <h2>{user?.full_name}</h2>
            <p>{user?.role} Account</p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              style={{ display: "none" }}
            />

            <button
              type="button"
              className="primary-btn"
              onClick={() => fileInputRef.current?.click()}
              style={{ marginTop: "10px" }}
            >
              Choose Photo
            </button>

            {selectedPhoto && (
              <button
                type="button"
                className="primary-btn"
                onClick={handlePhotoUpload}
                disabled={photoLoading}
                style={{ marginTop: "10px", marginLeft: "8px" }}
              >
                {photoLoading ? "Uploading..." : "Upload Photo"}
              </button>
            )}

            <small style={{ display: "block", marginTop: "8px" }}>
              JPG, PNG or WEBP. Maximum size: 2 MB.
            </small>
          </div>
        </div>

        <div className="content-card-heading">
          <div>
            <h3>Edit Personal Information</h3>
            <p>Update your name and review your account details.</p>
          </div>
        </div>

        {message && (
          <div className="success-message">{message}</div>
        )}

        {error && (
          <div className="error-message">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="profile-form">
          <div className="form-field">
            <label>Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setMessage("");
                setError("");
              }}
              minLength={2}
              maxLength={100}
              required
            />
          </div>

          <div className="form-field">
            <label>Email Address</label>
            <input
              type="email"
              value={user?.email || ""}
              disabled
            />
            <small>Email address cannot be changed here.</small>
          </div>

          <div className="form-field">
            <label>Account Role</label>
            <input
              type="text"
              value={user?.role || ""}
              disabled
            />
          </div>

          <div className="profile-actions">
            <button
              type="submit"
              className="primary-btn profile-save-btn"
              disabled={loading}
            >
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </section>
    </AppLayout>
  );
}

export default Profile;
