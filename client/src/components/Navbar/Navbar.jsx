import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import "./Navbar.css";

import {
  FaBell,
  FaMoon,
  FaSun,
  FaUserCircle,
  FaBars,
} from "react-icons/fa";
import MemberIdBadge from "../MemberIdBadge/MemberIdBadge";

const PAGE_TITLES = {
  "/": "Dashboard",
  "/projects": "Projects",
  "/tasks": "Tasks",
  "/team": "Team",
  "/ai": "AI Assistant",
  "/settings": "Settings",
  "/profile": "My Profile",
};

const Navbar = ({ user, onMenuToggle }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const pageTitle =
    pathname.startsWith("/projects/")
      ? "Project details"
      : PAGE_TITLES[pathname] || "Workspace";

  const [showNotifications, setShowNotifications] =
    useState(false);
  const [showProfileMenu, setShowProfileMenu] =
    useState(false);

  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("collabflow-theme") === "dark";
  });

  const notificationRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-theme",
      darkMode ? "dark" : "light"
    );

    localStorage.setItem(
      "collabflow-theme",
      darkMode ? "dark" : "light"
    );
  }, [darkMode]);

  useEffect(() => {
    const handleThemeChange = (event) => {
      setDarkMode(event.detail === "dark");
    };

    window.addEventListener(
      "collabflow-theme-change",
      handleThemeChange
    );

    return () => {
      window.removeEventListener(
        "collabflow-theme-change",
        handleThemeChange
      );
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setShowNotifications(false);
      }

      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener(
      "mousedown",
      handleOutsideClick
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );
    };
  }, []);

  const toggleTheme = () => {
    setDarkMode((previous) => !previous);
  };

  const toggleNotifications = () => {
    setShowNotifications((previous) => !previous);
  };

  return (
    <header className="navbar">
      <button
        type="button"
        className="navbar-menu-button"
        onClick={onMenuToggle}
        aria-label="Open navigation"
      >
        <FaBars />
      </button>

      <div className="navbar-context">
        <span>COLLABFLOW / WORKSPACE</span>
        <strong>{pageTitle}</strong>
      </div>

      <div className="right-section">

        {/* NOTIFICATIONS */}

        <div
          className="notification-wrapper"
          ref={notificationRef}
        >
          <button
            type="button"
            className="navbar-icon-button"
            onClick={toggleNotifications}
            title="Notifications"
            aria-label="Notifications"
            aria-expanded={showNotifications}
          >
            <FaBell />
          </button>

          {showNotifications && (
            <div className="notification-dropdown">
              <div className="notification-header">
                <div>
                  <h3>Notifications</h3>
                  <p>Workspace updates</p>
                </div>
              </div>
              <div className="notification-empty">
                <FaBell />
                <strong>No notifications yet</strong>
                <span>Workspace notifications are not connected yet.</span>
              </div>
            </div>
          )}
        </div>

        {/* DARK MODE */}

        <button
          type="button"
          className="navbar-icon-button"
          onClick={toggleTheme}
          title={
            darkMode
              ? "Switch to light mode"
              : "Switch to dark mode"
          }
        >
          {darkMode ? (
            <FaSun />
          ) : (
            <FaMoon />
          )}
        </button>

        <div className="navbar-divider" />

        {/* PROFILE */}

        <div className="profile-menu-wrapper" ref={profileRef}>
          <button
            type="button"
            className="profile-button"
            onClick={() => setShowProfileMenu((open) => !open)}
            title="Open profile menu"
            aria-label="Open profile menu"
            aria-expanded={showProfileMenu}
          >
            <span className="profile-avatar-icon">
              <FaUserCircle />
              <span className="profile-status-dot" />
            </span>
            <span className="navbar-user-name">
              {user?.full_name || "My Profile"}
            </span>
          </button>

          {showProfileMenu && (
            <div className="profile-dropdown">
              <div className="profile-dropdown-heading">
                <strong>{user?.full_name || "CollabFlow member"}</strong>
                {user?.email && <span>{user.email}</span>}
              </div>
              <MemberIdBadge
                memberId={user?.memberId}
                className="member-id-badge--compact"
              />
              <button
                type="button"
                className="profile-dropdown-link"
                onClick={() => {
                  setShowProfileMenu(false);
                  navigate("/profile");
                }}
              >
                View profile
              </button>
            </div>
          )}
        </div>

      </div>

    </header>
  );
};

export default Navbar;