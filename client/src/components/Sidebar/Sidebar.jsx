import {
  NavLink,
  useNavigate,
} from "react-router-dom";

import "./Sidebar.css";

import {
  FaHome,
  FaProjectDiagram,
  FaTasks,
  FaUsers,
  FaRobot,
  FaCog,
  FaSignOutAlt,
  FaTimes,
} from "react-icons/fa";


const menuItems = [
  {
    icon: <FaHome />,
    label: "Dashboard",
    path: "/",
  },

  {
    icon: <FaProjectDiagram />,
    label: "Projects",
    path: "/projects",
  },

  {
    icon: <FaTasks />,
    label: "Tasks",
    path: "/tasks",
  },

  {
    icon: <FaUsers />,
    label: "Team",
    path: "/team",
  },

  {
    icon: <FaRobot />,
    label: "AI Assistant",
    path: "/ai",
  },

  {
    icon: <FaCog />,
    label: "Settings",
    path: "/settings",
  },
];


const Sidebar = ({ isOpen, onClose }) => {
  const navigate =
    useNavigate();


  // ============================================
  // LOGOUT
  // ============================================

  const handleLogout = () => {
    localStorage.removeItem(
      "token"
    );

    localStorage.removeItem(
      "user"
    );

    onClose();
    navigate("/login");
  };


  return (
    <aside className={`sidebar${isOpen ? " sidebar-open" : ""}`}>

      {/* ====================================== */}
      {/* LOGO */}
      {/* ====================================== */}

      <div className="logo">
        <div className="logo-mark" aria-hidden="true">C</div>
        <h2>
          CollabFlow
        </h2>

        <span>
          TEAM WORKSPACE
        </span>

        <button
          type="button"
          className="sidebar-close"
          onClick={onClose}
          aria-label="Close navigation"
        >
          <FaTimes />
        </button>
      </div>


      {/* ====================================== */}
      {/* MENU */}
      {/* ====================================== */}

      <nav className="menu">

        {menuItems.map(
          (item) => (
            <NavLink
              key={
                item.label
              }

              to={
                item.path
              }

              end={
                item.path ===
                "/"
              }

              className={({
                isActive,
              }) =>
                isActive
                  ? "menu-item active"
                  : "menu-item"
              }
              onClick={onClose}
            >

              <div className="menu-icon">
                {item.icon}
              </div>

              <span>
                {item.label}
              </span>

            </NavLink>
          )
        )}

      </nav>


      {/* ====================================== */}
      {/* LOGOUT */}
      {/* ====================================== */}

      <button
        type="button"
        className="logout-btn"
        onClick={
          handleLogout
        }
      >

        <FaSignOutAlt />

        <span>
          Logout
        </span>

      </button>

    </aside>
  );
};


export default Sidebar;