// src/pages/Settings.jsx  (replaces the empty placeholder)
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { loadDemoData, resetDemoData } from "../utils/demoData";

const note = { margin: "10px 0 0", fontSize: 13 };

function Settings() {
  const { user, logout, updatePassword } = useAuth();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoMessage, setDemoMessage] = useState({ type: "", text: "" });

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (password.length < 8) {
      setMessage({ type: "error", text: "Use at least 8 characters." });
      return;
    }
    if (password !== confirm) {
      setMessage({ type: "error", text: "Passwords do not match." });
      return;
    }

    setSaving(true);
    try {
      const { error } = await updatePassword(password);
      if (error) throw error;
      setPassword("");
      setConfirm("");
      setMessage({ type: "success", text: "Password updated." });
    } catch (err) {
      setMessage({ type: "error", text: err.message || "Could not update the password." });
    } finally {
      setSaving(false);
    }
  };

  const runDemo = async (action) => {
    setDemoBusy(true);
    setDemoMessage({ type: "", text: "" });
    try {
      if (action === "load") {
        const result = await loadDemoData();
        setDemoMessage({
          type: "success",
          text: result.alreadyLoaded
            ? "Demo data is already loaded."
            : "Demo data loaded. Open the Dashboard to see the recommendation.",
        });
      } else {
        const result = await resetDemoData();
        setDemoMessage({
          type: "success",
          text: result.removed ? "Demo data removed." : "There was no demo data to remove.",
        });
      }
    } catch (err) {
      setDemoMessage({ type: "error", text: err.message || "Something went wrong." });
    } finally {
      setDemoBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err) {
      console.error("Sign out failed:", err);
    }
  };

  return (
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Manage your NEXDEV account.</p>
        </div>
      </div>

      <div className="settings-section">
        <h2>Account</h2>
        <p style={note}>Signed in as <strong>{user?.email}</strong></p>
        <div style={{ marginTop: 16 }}>
          <button type="button" onClick={handleLogout}>Sign out</button>
        </div>
      </div>

      <div className="settings-section">
        <h2>Change password</h2>
        <form onSubmit={handlePasswordChange} style={{ display: "grid", gap: 12, maxWidth: 360, marginTop: 12 }}>
          <input
            type="password"
            placeholder="New password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
          <input
            type="password"
            placeholder="Confirm new password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
          />
          <div>
            <button type="submit" disabled={saving}>{saving ? "Saving..." : "Update password"}</button>
          </div>
        </form>
        {message.text && (
          <p style={{ ...note, color: message.type === "error" ? "#b42318" : "#1a7f37" }}>{message.text}</p>
        )}
      </div>

      <div className="settings-section">
        <h2>Demo data</h2>
        <p style={note}>
          Load sample projects and tasks (with dependencies) to see how NEXDEV recommends your next action.
          Removing the demo data deletes only the projects named "Demo: ..." and the tasks inside them.
        </p>
        <div style={{ display: "flex", gap: 12, marginTop: 16, flexWrap: "wrap" }}>
          <button type="button" disabled={demoBusy} onClick={() => runDemo("load")}>
            {demoBusy ? "Working..." : "Load demo data"}
          </button>
          <button type="button" disabled={demoBusy} onClick={() => runDemo("reset")}>Remove demo data</button>
        </div>
        {demoMessage.text && (
          <p style={{ ...note, color: demoMessage.type === "error" ? "#b42318" : "#1a7f37" }}>{demoMessage.text}</p>
        )}
      </div>

      <div className="settings-section">
        <h2>How NEXDEV decides</h2>
        <p style={note}>
          The recommendation comes from a scoring engine, not from the AI. Blocked and completed tasks are never
          recommended. Each remaining task is scored on how many tasks it unblocks, its deadline, its project's
          importance, how long it has been idle, and its priority. The AI only explains the result in plain language.
        </p>
      </div>
    </div>
  );
}

export default Settings;