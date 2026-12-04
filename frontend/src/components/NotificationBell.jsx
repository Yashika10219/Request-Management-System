
import { useEffect, useState } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import api from "../services/api";

function NotificationBell() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = async () => {
    try {
      const [listResponse, countResponse] = await Promise.all([
        api.get("/notifications/"),
        api.get("/notifications/unread-count"),
      ]);

      setNotifications(listResponse.data);
      setUnreadCount(countResponse.data.unread_count);
    } catch (error) {
      console.error("Notification fetch failed:", error);
    }
  };

  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const markAsRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      await fetchNotifications();
    } catch (error) {
      console.error("Unable to mark notification as read:", error);
    }
  };

  const markAllAsRead = async () => {
    try {
      setLoading(true);
      await api.patch("/notifications/read-all");
      await fetchNotifications();
    } catch (error) {
      console.error("Unable to mark all as read:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="notification-wrapper">
      <button
        className="notification-bell"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
      >
        <Bell size={21} />

        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <div>
              <h3>Notifications</h3>
              <p>{unreadCount} unread notifications</p>
            </div>

            <button
              className="notification-close"
              onClick={() => setIsOpen(false)}
              aria-label="Close notifications"
            >
              <X size={19} />
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              className="mark-all-btn"
              onClick={markAllAsRead}
              disabled={loading}
            >
              <CheckCheck size={15} />
              Mark all as read
            </button>
          )}

          <div className="notification-list">
            {notifications.length === 0 ? (
              <p className="notification-empty">
                No notifications yet.
              </p>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  className={`notification-item ${
                    !item.is_read ? "unread" : ""
                  }`}
                >
                  <div className="notification-dot" />

                  <div className="notification-content">
                    <strong>{item.title}</strong>
                    <p>{item.message}</p>

                    <small>
                      {new Date(item.created_at).toLocaleString()}
                    </small>

                    {!item.is_read && (
                      <button
                        className="mark-read-btn"
                        onClick={() => markAsRead(item.id)}
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
