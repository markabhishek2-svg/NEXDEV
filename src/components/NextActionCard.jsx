// src/components/NextActionCard.jsx
// Shows the engine's "next best action" from GET /api/recommendation.
// The engine picks the task and score; the AI text only explains them.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../auth/supabase";
import { loadDemoData } from "../utils/demoData";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";

const LABELS = {
  unblocks: "Tasks it unblocks",
  deadline: "Deadline urgency",
  importance: "Project importance",
  idle: "Time since last activity",
  priority: "Task priority",
};

const s = {
  card: { border: "1px solid #dfe3e8", borderRadius: 12, padding: 22, background: "#fff", marginBottom: 24 },
  top: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 },
  label: { fontSize: 12, fontWeight: 600, letterSpacing: 0.6, textTransform: "uppercase", opacity: 0.65 },
  title: { margin: "6px 0 8px", fontSize: 20 },
  text: { margin: "0 0 14px", fontSize: 14, lineHeight: 1.5 },
  chips: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  chip: { fontSize: 12, padding: "4px 10px", borderRadius: 999, background: "#f1f3f5" },
  btn: { fontSize: 12, padding: "6px 12px", borderRadius: 8, border: "1px solid #dfe3e8", background: "#fff", color: "#18181b", cursor: "pointer" },
  small: { fontSize: 13, opacity: 0.75, margin: "10px 0 0" },
  row: { display: "flex", justifyContent: "space-between", fontSize: 13, padding: "4px 0" },
};

function deadlineText(days) {
  if (days === null || days === undefined) return "No deadline";
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} overdue`;
  if (days === 0) return "Due today";
  return `Due in ${days} day${days === 1 ? "" : "s"}`;
}

function NextActionCard() {
  const [state, setState] = useState({ status: "loading", data: null, message: "" });
  const [demoBusy, setDemoBusy] = useState(false);
  const [demoMessage, setDemoMessage] = useState("");

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, status: "loading" }));
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Please log in again.");
      const res = await fetch(`${API_BASE_URL}/api/recommendation`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message || "Could not load the recommendation.");
      setState({ status: "ready", data: body, message: "" });
    } catch (e) {
      const message = e instanceof TypeError ? "Could not reach the server. Is the backend running?" : e.message;
      setState({ status: "error", data: null, message });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleLoadDemo = async () => {
    setDemoBusy(true);
    setDemoMessage("");
    try {
      await loadDemoData();
      window.location.reload(); // refresh every dashboard section with the new data
    } catch (e) {
      setDemoMessage(e.message || "Could not load the demo data.");
      setDemoBusy(false);
    }
  };

  const { status, data, message } = state;

  if (status === "loading" && !data) {
    return <div className="next-action" style={s.card}><span style={s.label}>Recommended next action</span><p style={s.small}>Analyzing your tasks…</p></div>;
  }
  if (status === "error") {
    return (
      <div className="next-action" style={s.card}>
        <span style={s.label}>Recommended next action</span>
        <p style={s.text}>{message}</p>
        <button style={s.btn} onClick={load}>Try again</button>
      </div>
    );
  }

  const rec = data.recommendation;
  if (!rec) {
    return (
      <div className="next-action" style={s.card}>
        <div style={s.top}><span style={s.label}>Recommended next action</span><button style={s.btn} onClick={load}>Refresh</button></div>
        <h3 style={s.title}>Nothing to work on yet</h3>
        <p style={s.text}>
          {data.blockedCount > 0
            ? `${data.blockedCount} task${data.blockedCount === 1 ? " is" : "s are"} waiting on unfinished prerequisites. Finish a blocker first.`
            : "Add a task to get a recommendation, or explore NEXDEV with sample projects."}
        </p>
        {data.blockedCount === 0 && (
          <button style={s.btn} onClick={handleLoadDemo} disabled={demoBusy}>
            {demoBusy ? "Loading demo..." : "Try with demo data"}
          </button>
        )}
        {demoMessage && <p style={s.small}>{demoMessage}</p>}
      </div>
    );
  }

  const source = data.explanation?.source;
  return (
    <div className="next-action" style={s.card}>
      <div style={s.top}>
        <span style={s.label}>Recommended next action</span>
        <button style={s.btn} onClick={load}>{status === "loading" ? "Refreshing…" : "Refresh"}</button>
      </div>

      <h3 style={s.title}>{rec.title}</h3>
      <p style={s.text}>{data.explanation?.text}</p>

      <div style={s.chips}>
        <span className="chip" style={s.chip}>Score {rec.score}</span>
        <span className="chip" style={s.chip}>{rec.unblocks > 0 ? `Unblocks ${rec.unblocks} task${rec.unblocks === 1 ? "" : "s"}` : "Unblocks nothing"}</span>
        <span className="chip" style={s.chip}>{deadlineText(rec.deadlineDays)}</span>
        <span className="chip" style={s.chip}>Idle {rec.idleDays} day{rec.idleDays === 1 ? "" : "s"}</span>
        <span className="chip" style={s.chip}>Project importance {rec.projectImportance}/5</span>
        <span className="chip" style={s.chip}>{rec.priority} priority</span>
      </div>

      <details>
        <summary style={{ cursor: "pointer", fontSize: 13 }}>Why this score?</summary>
        <div style={{ marginTop: 8 }}>
          {Object.entries(rec.breakdown).map(([key, points]) => (
            <div key={key} style={s.row}><span>{LABELS[key] || key}</span><strong>+{points}</strong></div>
          ))}
        </div>
      </details>

      {data.runnersUp?.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary style={{ cursor: "pointer", fontSize: 13 }}>Other options</summary>
          <div style={{ marginTop: 8 }}>
            {data.runnersUp.map((r) => (
              <div key={r.taskId} style={s.row}><span>{r.title}</span><span>Score {r.score}</span></div>
            ))}
          </div>
        </details>
      )}

      <p style={s.small}>
        {data.eligibleCount} available · {data.blockedCount} blocked ·{" "}
        {source === "template" ? "Rule-based explanation" : `AI explanation (${source})`}
      </p>
    </div>
  );
}

export default NextActionCard;