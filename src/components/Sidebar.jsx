import { NavLink } from "react-router-dom";

function Sidebar() {
  return (
    <aside className="sidebar">

      <div className="logo">
        NEXDEV
      </div>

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

        <NavLink to="/goals" className="nav-item">
          Goals
        </NavLink>

        <NavLink to="/github" className="nav-item">
          GitHub
        </NavLink>

        <NavLink to="/analytics" className="nav-item">
          Analytics
        </NavLink>

        <NavLink to="/notes" className="nav-item">
          Notes
        </NavLink>

      </nav>

      <NavLink to="/settings" className="settings">
        ⚙ Settings
      </NavLink>

    </aside>
  );
}

export default Sidebar;