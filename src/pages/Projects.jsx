import { useEffect, useState } from "react";
import { supabase } from "../auth/supabase";
import { useAuth } from "../auth/AuthContext";

function Projects() {
  const { user } = useAuth();

  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);

  const [showForm, setShowForm] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    description: "",
    tech: "",
    importance: "3",
  });

  // ==========================================
  // FETCH PROJECTS + TASKS
  // ==========================================

  useEffect(() => {
    if (!user) return;

    fetchProjects();
  }, [user]);

  const fetchProjects = async () => {
    setLoading(true);
    setError("");

    const { data: projectData, error: projectError } =
      await supabase
        .from("projects")
        .select("*")
        .order("created_at", {
          ascending: false,
        });

    if (projectError) {
      console.error(
        "Could not load projects:",
        projectError
      );

      setError(projectError.message);
      setLoading(false);
      return;
    }

    const { data: taskData, error: taskError } =
      await supabase
        .from("tasks")
        .select("id, project_id, completed")
        .eq("user_id", user.id);

    if (taskError) {
      console.error(
        "Could not load project tasks:",
        taskError
      );

      setError(taskError.message);
      setLoading(false);
      return;
    }

    setProjects(projectData || []);
    setTasks(taskData || []);

    setLoading(false);
  };

  // ==========================================
  // CALCULATE PROJECT PROGRESS
  // ==========================================

  const getProjectProgress = (projectId) => {
    const projectTasks = tasks.filter(
      (task) => task.project_id === projectId
    );

    /*
      No tasks = 0% progress.

      This is intentional because NEXDEV should
      not assume that a project has progressed
      when there is no measurable work yet.
    */
    if (projectTasks.length === 0) {
      return 0;
    }

    const completedTasks = projectTasks.filter(
      (task) => task.completed === true
    ).length;

    return Math.round(
      (completedTasks / projectTasks.length) * 100
    );
  };

  // ==========================================
  // GET PROJECT TASK COUNTS
  // ==========================================

  const getProjectTaskStats = (projectId) => {
    const projectTasks = tasks.filter(
      (task) => task.project_id === projectId
    );

    const completedTasks = projectTasks.filter(
      (task) => task.completed === true
    ).length;

    return {
      total: projectTasks.length,
      completed: completedTasks,
      remaining:
        projectTasks.length - completedTasks,
    };
  };

  // ==========================================
  // FORM CHANGE
  // ==========================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));
  };

  // ==========================================
  // RESET FORM
  // ==========================================

  const resetForm = () => {
    setForm({
      name: "",
      description: "",
      tech: "",
      importance: "3",
    });

    setEditingProjectId(null);
    setShowForm(false);
  };

  // ==========================================
  // OPEN CREATE FORM
  // ==========================================

  const openCreateForm = () => {
    setError("");

    setForm({
      name: "",
      description: "",
      tech: "",
      importance: "3",
    });

    setEditingProjectId(null);
    setShowForm(true);
  };

  // ==========================================
  // OPEN EDIT FORM
  // ==========================================

  const editProject = (project) => {
    setError("");

    setForm({
      name: project.name || "",
      description: project.description || "",
      tech: project.tech || "",
      importance: String(project.importance || 3),
    });

    setEditingProjectId(project.id);
    setShowForm(true);
  };

  // ==========================================
  // CREATE PROJECT
  // ==========================================

  const createProject = async () => {
    if (!user) {
      setError(
        "You must be logged in to create a project."
      );

      return false;
    }

    const newProject = {
      user_id: user.id,
      name: form.name.trim(),
      description: form.description.trim(),
      tech: form.tech.trim(),
      importance: Number(form.importance) || 3,

      /*
        Keep the database column for compatibility.

        Actual project progress is now calculated
        from linked tasks.
      */
      progress: 0,

      status: "In Progress",
    };

    const { data, error } = await supabase
      .from("projects")
      .insert([newProject])
      .select()
      .single();

    if (error) {
      console.error(
        "Could not create project:",
        error
      );

      setError(error.message);

      return false;
    }

    // ==========================================
    // LOG CREATION ACTIVITY
    // ==========================================

    

    

    setProjects((currentProjects) => [
      data,
      ...currentProjects,
    ]);

    return true;
  };

  // ==========================================
  // UPDATE PROJECT
  // ==========================================

  const updateProject = async () => {
    if (!user) {
      setError(
        "You must be logged in to update a project."
      );

      return false;
    }

    const existingProject = projects.find(
      (project) =>
        project.id === editingProjectId
    );

    if (!existingProject) {
      setError("Project not found.");

      return false;
    }

    const updatedProject = {
      name: form.name.trim(),
      description: form.description.trim(),
      tech: form.tech.trim(),
      importance: Number(form.importance) || 3,
    };

    const { data, error } = await supabase
      .from("projects")
      .update(updatedProject)
      .eq("id", editingProjectId)
      .eq("user_id", user.id)
      .select()
      .single();

    if (error) {
      console.error(
        "Could not update project:",
        error
      );

      setError(error.message);

      return false;
    }

    // ==========================================
    // CALCULATE CURRENT PROGRESS FOR ACTIVITY
    // ==========================================

    const currentProgress =
      getProjectProgress(data.id);

    // ==========================================
    // LOG UPDATE ACTIVITY
    // ==========================================

    

    

    setProjects((currentProjects) =>
      currentProjects.map((project) =>
        project.id === data.id
          ? data
          : project
      )
    );

    return true;
  };

  // ==========================================
  // SAVE PROJECT
  // ==========================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");

    if (!form.name.trim()) {
      setError(
        "Please enter a project name."
      );

      return;
    }

    setSaving(true);

    let success = false;

    if (editingProjectId) {
      success = await updateProject();
    } else {
      success = await createProject();
    }

    setSaving(false);

    if (success) {
      resetForm();
    }
  };

  // ==========================================
  // DELETE PROJECT
  // ==========================================

  const deleteProject = async (id) => {
    setError("");

    const project = projects.find(
      (currentProject) =>
        currentProject.id === id
    );

    if (!project) {
      setError("Project not found.");

      return;
    }

    const confirmed = window.confirm(
      `Delete "${project.name}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    const { error } = await supabase
      .from("projects")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error(
        "Could not delete project:",
        error
      );

      setError(error.message);

      return;
    }

    // ==========================================
    // LOG DELETION ACTIVITY
    // ==========================================

    

    

    setProjects((currentProjects) =>
      currentProjects.filter(
        (currentProject) =>
          currentProject.id !== id
      )
    );

    setTasks((currentTasks) =>
      currentTasks.filter(
        (task) => task.project_id !== id
      )
    );
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="projects-page">

        <div className="page-header">

          <div>

            <h1>
              Projects
            </h1>

            <p>
              Loading your projects...
            </p>

          </div>

        </div>

      </div>
    );
  }

  // ==========================================
  // UI
  // ==========================================

  return (
    <div className="projects-page">

      {/* ======================================
          PAGE HEADER
      ====================================== */}

      <div className="page-header">

        <div>

          <h1>
            Projects
          </h1>

          <p>
            Manage your development projects.
          </p>

        </div>

        <button
          className="new-project-btn"
          onClick={() =>
            showForm
              ? resetForm()
              : openCreateForm()
          }
        >
          {showForm
            ? "\u00d7 Close"
            : "+ New Project"}
        </button>

      </div>

      {/* ======================================
          ERROR
      ====================================== */}

      {error && (
        <div className="auth-error">
          {error}
        </div>
      )}

      {/* ======================================
          CREATE / UPDATE FORM
      ====================================== */}

      {showForm && (
        <form
          className="project-form"
          onSubmit={handleSubmit}
        >

          <h2>
            {editingProjectId
              ? "Update Project"
              : "Create Project"}
          </h2>

          <input
            type="text"
            name="name"
            placeholder="Project name"
            value={form.name}
            onChange={handleChange}
          />

          <textarea
            name="description"
            placeholder="Project description"
            value={form.description}
            onChange={handleChange}
          />

          <input
            type="text"
            name="tech"
            placeholder="Tech stack (React, Node.js...)"
            value={form.tech}
            onChange={handleChange}
          />

          <label style={{ fontSize: "13px", color: "#737e75" }}>
            Project importance (higher importance raises the priority of its tasks)
          </label>

          <select
            name="importance"
            value={form.importance}
            onChange={handleChange}
          >
            <option value="1">1 - Low</option>
            <option value="2">2 - Minor</option>
            <option value="3">3 - Normal</option>
            <option value="4">4 - High</option>
            <option value="5">5 - Critical</option>
          </select>

          {/* ==================================
              PROGRESS IS AUTOMATIC
          ================================== */}

          <div
            style={{
              padding: "12px 0",
              fontSize: "14px",
              color: "#737e75",
            }}
          >
            Project progress is automatically
            calculated from completed tasks.
          </div>

          {/* ==================================
              FORM ACTIONS
          ================================== */}

          <div
            style={{
              display: "flex",
              gap: "10px",
            }}
          >

            <button
              type="submit"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingProjectId
                  ? "Update Project"
                  : "Create Project"}
            </button>

            {editingProjectId && (
              <button
                type="button"
                onClick={resetForm}
              >
                Cancel
              </button>
            )}

          </div>

        </form>
      )}

      {/* ======================================
          EMPTY STATE
      ====================================== */}

      {projects.length === 0 ? (

        <div className="project-empty">

          <div className="project-empty-icon">
            +
          </div>

          <h2>
            No projects yet
          </h2>

          <p>
            Create your first development
            project to start using NEXDEV.
          </p>

          <button
            onClick={openCreateForm}
          >
            + Create Your First Project
          </button>

        </div>

      ) : (

        /* ====================================
           PROJECT GRID
        ==================================== */

        <div className="projects-grid">

          {projects.map((project) => {

            const progress =
              getProjectProgress(
                project.id
              );

            const taskStats =
              getProjectTaskStats(
                project.id
              );

            const projectStatus =
              taskStats.total > 0 &&
              taskStats.completed ===
                taskStats.total
                ? "Completed"
                : project.status || "In Progress";

            return (
              <div
                className="project-card"
                key={project.id}
              >

                {/* ============================
                    CARD HEADER
                ============================ */}

                <div className="project-card-header">

                  <h2>
                    {project.name}
                  </h2>

                  <span
                    className={`project-status ${
                      projectStatus ===
                      "Completed"
                        ? "completed"
                        : ""
                    }`}
                  >
                    {projectStatus}
                  </span>

                </div>

                {/* ============================
                    DESCRIPTION
                ============================ */}

                <p>
                  {project.description ||
                    "No description provided."}
                </p>

                {/* ============================
                    TECH
                ============================ */}

                {project.tech && (
                  <p className="tech-stack">

                    <strong>
                      Tech:
                    </strong>{" "}

                    {project.tech}

                  </p>
                )}

                <p className="tech-stack">
                  <strong>
                    Importance:
                  </strong>{" "}
                  {project.importance || 3}/5
                </p>

                {/* ============================
                    PROGRESS
                ============================ */}

                <div className="progress-container">

                  <div className="progress-info">

                    <span>
                      Progress
                    </span>

                    <span>
                      {progress}%
                    </span>

                  </div>

                  <div className="progress-bar">

                    <div
                      className="progress-fill"
                      style={{
                        width: `${progress}%`,
                      }}
                    />

                  </div>

                  {/* ==========================
                      TASK PROGRESS DETAILS
                  ========================== */}

                  <div
                    style={{
                      marginTop: "8px",
                      fontSize: "12px",
                      color: "#737e75",
                    }}
                  >
                    {taskStats.total === 0
                      ? "No tasks linked yet"
                      : `${taskStats.completed} of ${taskStats.total} tasks completed`}
                  </div>

                </div>

                {/* ============================
                    ACTIONS
                ============================ */}

                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    marginTop: "16px",
                  }}
                >

                  <button
                    type="button"
                    onClick={() =>
                      editProject(project)
                    }
                  >
                    Edit Project
                  </button>

                  <button
                    type="button"
                    className="delete-note"
                    onClick={() =>
                      deleteProject(project.id)
                    }
                  >
                    Delete Project
                  </button>

                </div>

              </div>
            );
          })}

        </div>
      )}

    </div>
  );
}

export default Projects;