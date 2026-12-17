import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";

import Sidebar from "../components/Sidebar/Sidebar";
import Navbar from "../components/Navbar/Navbar";
import Dashboard from "../components/Dashboard/Dashboard";
import { getCurrentUser } from "../services/authService";

const MainLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  const closeSidebar = () => setSidebarOpen(false);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((response) => {
        if (active) {
          setCurrentUser(response.data?.user || response.data);
        }
      })
      .catch((error) => {
        console.error("Failed to load authenticated user:", error);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          onClick={closeSidebar}
          aria-label="Close navigation"
        />
      )}

      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <Navbar
        user={currentUser}
        onMenuToggle={() => setSidebarOpen((open) => !open)}
      />

      <Dashboard>
        <Outlet context={{ currentUser }} />
      </Dashboard>
    </>
  );
};

export default MainLayout;