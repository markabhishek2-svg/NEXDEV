// src/components/Sidebar.jsx
// Goals and Notes links are hidden for now (their pages still exist).
// To bring one back, add: <NavLink to="/goals" className="nav-item">Goals</NavLink>
import { NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const signOutStyle = {
  background: "transparent",
  color: "#737e75",
  textAlign: "left",
  padding: "11px 14px",
  borderRadius: 7,
  fontSize: 14,
  fontWeight: 500,
  boxShadow: "none",
};

function Sidebar() {
  const { logout } = useAuth();

  const handleSignOut = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Sign out failed:", error);
    }
  };

  return (
    <aside className="sidebar">
      <div className="logo">NEXDEV</div>

      <nav className="nav">
        <NavLink to="/" className="nav-item">
          Dashboard
        </NavLink>

        <NavLink to="/projects" className="nav-item">
          Projects
        </NavLink>

        <NavLink to="/tasks" className="nav-item">
          Tasks
        </NavLink>

        <NavLink to="/github" className="nav-item">
          GitHub
        </NavLink>

        <NavLink to="/analytics" className="nav-item">
          Analytics
        </NavLink>

        <NavLink to="/help" className="nav-item">
          Help
        </NavLink>
      </nav>

      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 5 }}>
        <NavLink to="/settings" className="settings" style={{ marginTop: 0 }}>
          ⚙ Settings
        </NavLink>

        <button type="button" onClick={handleSignOut} style={signOutStyle}>
          Sign out
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;