// src/pages/Tasks.jsx
// Full Tasks page: CRUD + due date + "blocked by" dependencies.
import { useEffect, useState } from "react";
import { supabase } from "../auth/supabase";
import { useAuth } from "../auth/AuthContext";

const EMPTY_FORM = { title: "", projectId: "", priority: "Medium", dueDate: "" };

const styles = {
  meta: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6, alignItems: "center" },
  badge: { fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 999 },
  blocked: { background: "#fde8e8", color: "#b42318" },
  due: { background: "#f2f5f1", color: "#202b24" },
  overdue: { background: "#fff1d6", color: "#9a5b00" },
  chip: { fontSize: 11, padding: "2px 8px", borderRadius: 999, background: "#f2f5f1", color: "#3730a3" },
  chipBtn: { background: "none", border: "none", color: "inherit", cursor: "pointer", padding: "0 0 0 4px", fontSize: 12 },
  select: { fontSize: 12, padding: "2px 6px", maxWidth: 190 },
};

const todayString = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
const formatDue = (due) =>
  new Date(`${due}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

function dependencyError(error) {
  if (/circular/i.test(error.message)) return "That would create a circular dependency.";
  if (error.code === "23505") return "That prerequisite is already added.";
  return error.message;
}

function Tasks() {
  const { user } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [dependencies, setDependencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [error, setError] = useState("");

  const [newTask, setNewTask] = useState(EMPTY_FORM);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editTask, setEditTask] = useState(EMPTY_FORM);
  const [savingEdit, setSavingEdit] = useState(false);

  /* ---------- LOAD ---------- */

  useEffect(() => {
    if (!user) return;
    fetchTasks();
    fetchProjects();
    fetchDependencies();
  }, [user]);

  const fetchTasks = async () => {
    setLoading(true);
    setError("");
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Could not load tasks:", error);
      setError(error.message);
    } else {
      setTasks(data || []);
    }
    setLoading(false);
  };

  const fetchProjects = async () => {
    setProjectsLoading(true);
    const { data, error } = await supabase
      .from("projects")
      .select("id, name")
      .order("name", { ascending: true });
    if (error) {
      console.error("Could not load projects:", error);
      setError(error.message);
    } else {
      setProjects(data || []);
    }
    setProjectsLoading(false);
  };

  const fetchDependencies = async () => {
    const { data, error } = await supabase
      .from("task_dependencies")
      .select("id, task_id, depends_on_task_id");
    if (error) {
      console.error("Could not load dependencies:", error);
      setError(error.message);
      return;
    }
    setDependencies(data || []);
  };

  /* ---------- DERIVED HELPERS ---------- */

  const getProjectName = (projectId) =>
    projects.find((item) => item.id === projectId)?.name || "No project";

  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const prereqsOf = (taskId) => dependencies.filter((d) => d.task_id === taskId);
  const openPrereqs = (taskId) =>
    prereqsOf(taskId)
      .map((d) => taskById.get(d.depends_on_task_id))
      .filter((t) => t && !t.completed);
  const isBlocked = (task) => !task.completed && openPrereqs(task.id).length > 0;

  // does `startId` depend (directly or indirectly) on `targetId`?
  const dependsOn = (startId, targetId) => {
    const seen = new Set();
    const stack = [startId];
    while (stack.length) {
      const current = stack.pop();
      for (const d of dependencies) {
        if (d.task_id !== current) continue;
        if (d.depends_on_task_id === targetId) return true;
        if (!seen.has(d.depends_on_task_id)) {
          seen.add(d.depends_on_task_id);
          stack.push(d.depends_on_task_id);
        }
      }
    }
    return false;
  };

  // tasks that can safely become a prerequisite of `task`
  const prereqChoices = (task) =>
    tasks.filter(
      (t) =>
        t.id !== task.id &&
        !t.completed &&
        !prereqsOf(task.id).some((d) => d.depends_on_task_id === t.id) &&
        !dependsOn(t.id, task.id)
    );

  /* ---------- ADD TASK ---------- */

  const addTask = async (e) => {
    e.preventDefault();
    setError("");

    if (!newTask.title.trim()) {
      setError("Please enter a task.");
      return;
    }
    if (!user) {
      setError("You must be logged in to create a task.");
      return;
    }

    const task = {
      user_id: user.id,
      title: newTask.title.trim(),
      project_id: newTask.projectId || null,
      project: newTask.projectId ? getProjectName(newTask.projectId) : "No project",
      priority: newTask.priority,
      due_date: newTask.dueDate || null,
      completed: false,
    };

    const { data, error } = await supabase.from("tasks").insert([task]).select().single();
    if (error) {
      console.error("Could not create task:", error);
      setError(error.message);
      return;
    }

    setTasks((current) => [data, ...current]);
    setNewTask(EMPTY_FORM);
  };

  /* ---------- TOGGLE COMPLETE ---------- */

  const toggleTask = async (id) => {
    setError("");
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    if (!user) {
      setError("You must be logged in to update a task.");
      return;
    }

    const completing = !task.completed;
    if (completing && isBlocked(task)) {
      const names = openPrereqs(task.id).map((t) => `"${t.title}"`).join(", ");
      setError(`Finish its prerequisites first: ${names}.`);
      return;
    }

    const { data, error } = await supabase
      .from("tasks")
      .update({ completed: completing })
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();
    if (error) {
      console.error("Could not update task:", error);
      setError(error.message);
      return;
    }

    setTasks((current) => current.map((item) => (item.id === id ? data : item)));
  };

  /* ---------- EDIT ---------- */

  const startEditing = (task) => {
    setError("");
    setEditingTaskId(task.id);
    setEditTask({
      title: task.title || "",
      projectId: task.project_id || "",
      priority: task.priority || "Medium",
      dueDate: task.due_date || "",
    });
  };

  const cancelEditing = () => {
    setEditingTaskId(null);
    setEditTask(EMPTY_FORM);
    setError("");
  };

  const saveEditedTask = async (id) => {
    setError("");
    if (!user) {
      setError("You must be logged in to update a task.");
      return;
    }
    if (!editTask.title.trim()) {
      setError("Task title cannot be empty.");
      return;
    }

    setSavingEdit(true);
    const { data, error } = await supabase
      .from("tasks")
      .update({
        title: editTask.title.trim(),
        project_id: editTask.projectId || null,
        project: editTask.projectId ? getProjectName(editTask.projectId) : "No project",
        priority: editTask.priority,
        due_date: editTask.dueDate || null,
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      console.error("Could not edit task:", error);
      setError(error.message);
      setSavingEdit(false);
      return;
    }

    setTasks((current) => current.map((task) => (task.id === id ? data : task)));
    setEditingTaskId(null);
    setEditTask(EMPTY_FORM);
    setSavingEdit(false);
  };

  /* ---------- DELETE ---------- */

  const deleteTask = async (id) => {
    setError("");
    const task = tasks.find((item) => item.id === id);
    if (!task) {
      setError("Task not found.");
      return;
    }
    if (!user) {
      setError("You must be logged in to delete a task.");
      return;
    }
    if (!window.confirm(`Delete "${task.title}"?\n\nThis action cannot be undone.`)) return;

    const { error } = await supabase.from("tasks").delete().eq("id", id).eq("user_id", user.id);
    if (error) {
      console.error("Could not delete task:", error);
      setError(error.message);
      return;
    }

    setTasks((current) => current.filter((t) => t.id !== id));
    setDependencies((current) => current.filter((d) => d.task_id !== id && d.depends_on_task_id !== id));
    if (editingTaskId === id) cancelEditing();
  };

  /* ---------- DEPENDENCIES ---------- */

  const addDependency = async (taskId, prereqId) => {
    if (!prereqId || !user) return;
    setError("");
    const { data, error } = await supabase
      .from("task_dependencies")
      .insert([{ user_id: user.id, task_id: taskId, depends_on_task_id: prereqId }])
      .select("id, task_id, depends_on_task_id")
      .single();
    if (error) {
      console.error("Could not add dependency:", error);
      setError(dependencyError(error));
      return;
    }
    setDependencies((current) => [...current, data]);
  };

  const removeDependency = async (dependencyId) => {
    setError("");
    const { error } = await supabase.from("task_dependencies").delete().eq("id", dependencyId);
    if (error) {
      console.error("Could not remove dependency:", error);
      setError(error.message);
      return;
    }
    setDependencies((current) => current.filter((d) => d.id !== dependencyId));
  };

  /* ---------- COUNTS ---------- */

  const activeTasks = tasks.filter((task) => !task.completed);
  const completedTasks = tasks.filter((task) => task.completed);
  const blockedTasks = activeTasks.filter(isBlocked);

  /* ---------- LOADING ---------- */

  if (loading) {
    return (
      <div className="tasks-page">
        <div className="page-header">
          <div>
            <h1>Tasks</h1>
            <p>Loading your tasks...</p>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- RENDER ---------- */

  return (
    <div className="tasks-page">
      <div className="page-header">
        <div>
          <h1>Tasks</h1>
          <p>Manage your development tasks.</p>
        </div>
        <div className="task-summary" style={{ display: "flex", gap: 16 }}>
          <span>{activeTasks.length} active</span>
          <span>{blockedTasks.length} blocked</span>
          <span>{completedTasks.length} completed</span>
        </div>
      </div>

      {error && <div className="auth-error">{error}</div>}

      <form className="task-form" onSubmit={addTask}>
        <input
          type="text"
          placeholder="What needs to be done?"
          value={newTask.title}
          onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
        />

        <select
          value={newTask.projectId}
          onChange={(e) => setNewTask({ ...newTask, projectId: e.target.value })}
          disabled={projectsLoading}
        >
          <option value="">{projectsLoading ? "Loading projects..." : "No project"}</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>

        <select
          value={newTask.priority}
          onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
        >
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
        </select>

        <input
          type="date"
          title="Due date (optional)"
          value={newTask.dueDate}
          onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
        />

        <button type="submit">+ Add Task</button>
      </form>

      <div className="tasks-list">
        {tasks.length === 0 ? (
          <div className="project-card">
            <h2>No tasks yet</h2>
            <p>Add your first development task above.</p>
          </div>
        ) : (
          tasks.map((task) => {
            const choices = prereqChoices(task);
            const overdue = task.due_date && !task.completed && task.due_date < todayString();

            return (
              <div className={`task-item ${task.completed ? "completed" : ""}`} key={task.id}>
                <input type="checkbox" checked={task.completed} onChange={() => toggleTask(task.id)} />

                {editingTaskId === task.id ? (
                  <div className="task-info" style={{ display: "flex", flex: 1, gap: "8px", alignItems: "center" }}>
                    <input
                      type="text"
                      value={editTask.title}
                      onChange={(e) => setEditTask({ ...editTask, title: e.target.value })}
                      autoFocus
                    />
                    <select
                      value={editTask.projectId}
                      onChange={(e) => setEditTask({ ...editTask, projectId: e.target.value })}
                    >
                      <option value="">No project</option>
                      {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editTask.priority}
                      onChange={(e) => setEditTask({ ...editTask, priority: e.target.value })}
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                    <input
                      type="date"
                      value={editTask.dueDate}
                      onChange={(e) => setEditTask({ ...editTask, dueDate: e.target.value })}
                    />
                  </div>
                ) : (
                  <div className="task-info">
                    <h3>{task.title}</h3>
                    <span>{task.project_id ? getProjectName(task.project_id) : task.project || "No project"}</span>

                    <div style={styles.meta}>
                      {isBlocked(task) && <span style={{ ...styles.badge, ...styles.blocked }}>Blocked</span>}

                      {task.due_date && (
                        <span style={{ ...styles.badge, ...(overdue ? styles.overdue : styles.due) }}>
                          {overdue ? "Overdue " : "Due "}
                          {formatDue(task.due_date)}
                        </span>
                      )}

                      {prereqsOf(task.id).map((dep) => {
                        const prereq = taskById.get(dep.depends_on_task_id);
                        if (!prereq) return null;
                        return (
                          <span key={dep.id} style={styles.chip}>
                            Needs: <span style={prereq.completed ? { textDecoration: "line-through" } : undefined}>{prereq.title}</span>
                            <button
                              type="button"
                              title="Remove prerequisite"
                              style={styles.chipBtn}
                              onClick={() => removeDependency(dep.id)}
                            >
                              ×
                            </button>
                          </span>
                        );
                      })}

                      {!task.completed && choices.length > 0 && (
                        <select
                          style={styles.select}
                          value=""
                          onChange={(e) => addDependency(task.id, e.target.value)}
                        >
                          <option value="">+ Blocked by...</option>
                          {choices.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                )}

                {editingTaskId !== task.id && (
                  <span className={`priority ${(task.priority || "Medium").toLowerCase()}`}>{task.priority}</span>
                )}

                {editingTaskId === task.id ? (
                  <>
                    <button type="button" onClick={() => saveEditedTask(task.id)} disabled={savingEdit}>
                      {savingEdit ? "Saving..." : "Save"}
                    </button>
                    <button type="button" onClick={cancelEditing} disabled={savingEdit}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => startEditing(task)}>
                      Edit
                    </button>
                    <button type="button" className="delete-note" onClick={() => deleteTask(task.id)}>
                      Delete
                    </button>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default Tasks;