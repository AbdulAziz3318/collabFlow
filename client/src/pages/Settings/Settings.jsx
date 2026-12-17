import { useState } from "react";
import { FaMoon, FaSun, FaUserShield } from "react-icons/fa";
import { Link } from "react-router-dom";
import "./Settings.css";

const Settings = () => {
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("collabflow-theme") === "dark"
  );

  const handleThemeToggle = () => {
    const nextTheme = darkMode ? "light" : "dark";
    localStorage.setItem("collabflow-theme", nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
    window.dispatchEvent(
      new CustomEvent("collabflow-theme-change", {
        detail: nextTheme,
      })
    );
    setDarkMode(nextTheme === "dark");
  };

  return (
    <div className="settings-page">
      <header className="settings-header">
        <span>WORKSPACE</span>
        <h1>Settings</h1>
        <p>Manage your appearance and account preferences.</p>
      </header>

      <section className="settings-card">
        <div className="settings-card-icon">
          {darkMode ? <FaMoon /> : <FaSun />}
        </div>
        <div className="settings-card-copy">
          <span>APPEARANCE</span>
          <h2>{darkMode ? "Dark mode" : "Light mode"}</h2>
          <p>Choose the theme used across your workspace.</p>
        </div>
        <button
          type="button"
          className={`settings-toggle${darkMode ? " enabled" : ""}`}
          role="switch"
          aria-checked={darkMode}
          aria-label="Toggle dark mode"
          onClick={handleThemeToggle}
        >
          <span />
        </button>
      </section>

      <section className="settings-card account-settings-card">
        <div className="settings-card-icon">
          <FaUserShield />
        </div>
        <div className="settings-card-copy">
          <span>ACCOUNT</span>
          <h2>Profile and security</h2>
          <p>Update your resume, profile details, and password.</p>
        </div>
        <Link to="/profile" className="settings-link">
          Open profile
        </Link>
      </section>
    </div>
  );
};

export default Settings;