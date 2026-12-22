import { useState, useEffect } from "react";
import { supabase } from "../auth/supabase";
import { useAuth } from "../auth/AuthContext";
import NextActionCard from "../components/NextActionCard";

function Dashboard() {
  const { user } = useAuth();

  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [notes, setNotes] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  /* =========================================
     LOAD DATA FROM SUPABASE
  ========================================= */

  useEffect(() => {
    if (!user) return;

    loadDashboardData();
  }, [user]);

  const loadDashboardData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        projectsResult,
        tasksResult,
        goalsResult,
        notesResult,
      ] = await Promise.all([
        supabase
          .from("projects")
          .select("*")
          .order("created_at", {
            ascending: false,
          }),

        supabase
          .from("tasks")
          .select("*")
          .order("created_at", {
            ascending: false,
          }),

        supabase
          .from("goals")
          .select("*")
          .order("created_at", {
            ascending: false,
          }),

        supabase
          .from("notes")
          .select("*")
          .order("created_at", {
            ascending: false,
          }),
      ]);

      if (projectsResult.error) {
        throw projectsResult.error;
      }

      if (tasksResult.error) {
        throw tasksResult.error;
      }

      if (goalsResult.error) {
        throw goalsResult.error;
      }

      if (notesResult.error) {
        throw notesResult.error;
      }

      setProjects(projectsResult.data || []);
      setTasks(tasksResult.data || []);
      setGoals(goalsResult.data || []);
      setNotes(notesResult.data || []);

    } catch (error) {
      console.error(
        "Could not load dashboard data:",
        error
      );

      setError(error.message);
    } finally {
      setLoading(false);
    }
  };


  /* =========================================
     PROJECT CALCULATIONS
  ========================================= */

  const activeProjects =
    projects.filter(
      (project) =>
        project.status !== "Completed"
    );

  const completedProjects =
    projects.filter(
      (project) =>
        project.status === "Completed"
    );

  const averageProjectProgress =
    projects.length
      ? Math.round(
          projects.reduce(
            (total, project) =>
              total +
              Number(
                project.progress || 0
              ),
            0
          ) / projects.length
        )
      : 0;


  /* =========================================
     TASK CALCULATIONS
  ========================================= */

  const completedTasks =
    tasks.filter(
      (task) => task.completed
    );

  const pendingTasks =
    tasks.filter(
      (task) => !task.completed
    );

  const highPriorityTasks =
    pendingTasks.filter(
      (task) =>
        task.priority === "High"
    );

  const taskCompletion =
    tasks.length
      ? Math.round(
          (completedTasks.length /
            tasks.length) *
            100
        )
      : 0;


  /* =========================================
     GOAL CALCULATIONS
  ========================================= */

  const completedGoals =
    goals.filter(
      (goal) =>
        Number(goal.progress) === 100
    );

  const averageGoalProgress =
    goals.length
      ? Math.round(
          goals.reduce(
            (total, goal) =>
              total +
              Number(
                goal.progress || 0
              ),
            0
          ) / goals.length
        )
      : 0;


  /* =========================================
     DEVELOPER INSIGHT
  ========================================= */

  let insightTitle =
    "You're ready to build.";

  let insightMessage =
    "Start by creating a project and adding a few development tasks.";

  if (
    tasks.length > 0 &&
    pendingTasks.length === 0
  ) {
    insightTitle =
      "All tasks completed.";

    insightMessage =
      "Excellent work. Everything currently on your task list is complete.";

  } else if (
    highPriorityTasks.length > 0
  ) {
    insightTitle =
      "High-priority work needs attention.";

    insightMessage =
      `You have ${
        highPriorityTasks.length
      } high-priority task${
        highPriorityTasks.length === 1
          ? ""
          : "s"
      } waiting to be completed.`;

  } else if (
    pendingTasks.length > 0
  ) {
    insightTitle =
      "Focus on your pending tasks.";

    insightMessage =
      `You have ${
        pendingTasks.length
      } task${
        pendingTasks.length === 1
          ? ""
          : "s"
      } remaining. Completing them will move your development forward.`;

  } else if (
    activeProjects.length > 0
  ) {
    insightTitle =
      "Keep your projects moving.";

    insightMessage =
      `You currently have ${
        activeProjects.length
      } active project${
        activeProjects.length === 1
          ? ""
          : "s"
      }. Focus on meaningful progress before starting something new.`;

  } else if (
    projects.length === 0
  ) {
    insightTitle =
      "Start your first project.";

    insightMessage =
      "Create a project to begin tracking your development progress inside NEXDEV.";

  } else if (
    goals.length > 0 &&
    averageGoalProgress < 50
  ) {
    insightTitle =
      "Your goals need attention.";

    insightMessage =
      "Your average goal progress is below 50%. Consider breaking your goals into smaller tasks.";
  }


  /* =========================================
     LOADING
  ========================================= */

  if (loading) {
    return (
      <div className="dashboard-page">

        <div className="dashboard-header">

          <div>

            <h1>
              Welcome to NEXDEV 👋
            </h1>

            <p>
              Loading your developer workspace...
            </p>

          </div>

        </div>

      </div>
    );
  }


  /* =========================================
     RENDER
  ========================================= */

  return (
    <div className="dashboard-page">

      {/* ERROR */}

      {error && (
        <div className="auth-error">
          {error}
        </div>
      )}

      {/* HEADER */}

      <div className="dashboard-header">

        <div>

          <h1>
            Welcome to NEXDEV 👋
          </h1>

          <p>
            Your developer workspace at a glance.
          </p>

        </div>

      </div>
      <NextActionCard />


      {/* MAIN STATS */}

      <div className="dashboard-grid">

        <div className="dashboard-card">

          <span>
            Projects
          </span>

          <h2>
            {projects.length}
          </h2>

          <p>
            {activeProjects.length} active
          </p>

        </div>


        <div className="dashboard-card">

          <span>
            Tasks
          </span>

          <h2>
            {tasks.length}
          </h2>

          <p>
            {completedTasks.length} completed
          </p>

        </div>


        <div className="dashboard-card">

          <span>
            Goals
          </span>

          <h2>
            {goals.length}
          </h2>

          <p>
            {completedGoals.length} completed
          </p>

        </div>


        <div className="dashboard-card">

          <span>
            Notes
          </span>

          <h2>
            {notes.length}
          </h2>

          <p>
            Saved in your workspace
          </p>

        </div>

      </div>


      {/* DEVELOPER INSIGHT */}

      <div className="dashboard-section">

        <h2>
          Developer Insight
        </h2>

        <div className="insight-card">

          <div className="insight-icon">
            ✦
          </div>

          <div>

            <strong>
              {insightTitle}
            </strong>

            <p>
              {insightMessage}
            </p>

          </div>

        </div>

      </div>


      {/* TODAY'S FOCUS */}

      <div className="dashboard-section">

        <h2>
          Today's Focus
        </h2>

        <p>
          The work that currently deserves
          your attention.
        </p>

        {highPriorityTasks.length > 0 ? (

          <div className="focus-list">

            {highPriorityTasks
              .slice(0, 3)
              .map((task) => (

                <div
                  className="focus-item"
                  key={task.id}
                >

                  <div>

                    <strong>
                      {task.title}
                    </strong>

                    <span>
                      {task.project ||
                        "No project"}
                    </span>

                  </div>

                  <b>
                    HIGH
                  </b>

                </div>

              ))}

          </div>

        ) : pendingTasks.length > 0 ? (

          <div className="focus-list">

            {pendingTasks
              .slice(0, 3)
              .map((task) => (

                <div
                  className="focus-item"
                  key={task.id}
                >

                  <div>

                    <strong>
                      {task.title}
                    </strong>

                    <span>
                      {task.project ||
                        "No project"}
                    </span>

                  </div>

                  <b>
                    {task.priority ||
                      "MEDIUM"}
                  </b>

                </div>

              ))}

          </div>

        ) : (

          <p>
            No pending tasks. You're all
            caught up. 🎉
          </p>

        )}

      </div>


      {/* DEVELOPMENT OVERVIEW */}

      <div className="dashboard-section">

        <h2>
          Development Overview
        </h2>

        <p>
          A snapshot of your current
          development progress.
        </p>

        <div className="getting-started">

          <div>

            <strong>
              TASK COMPLETION
            </strong>

            <span>
              {taskCompletion}%
            </span>

          </div>


          <div>

            <strong>
              PROJECT PROGRESS
            </strong>

            <span>
              {averageProjectProgress}%
            </span>

          </div>


          <div>

            <strong>
              GOAL PROGRESS
            </strong>

            <span>
              {averageGoalProgress}%
            </span>

          </div>


          <div>

            <strong>
              COMPLETED PROJECTS
            </strong>

            <span>
              {completedProjects.length}
            </span>

          </div>

        </div>

      </div>


      {/* ACTIVE PROJECTS */}

      <div className="dashboard-section">

        <h2>
          Active Projects
        </h2>

        {activeProjects.length === 0 ? (

          <p>
            No active projects yet. Create
            your first project to start
            tracking your development.
          </p>

        ) : (

          <div className="active-projects">

            {activeProjects
              .slice(0, 5)
              .map((project) => {

                const progress =
                  Math.min(
                    100,
                    Math.max(
                      0,
                      Number(
                        project.progress || 0
                      )
                    )
                  );

                return (

                  <div
                    className="active-project"
                    key={project.id}
                  >

                    <div
                      className="active-project-info"
                    >

                      <div>

                        <strong>
                          {project.name ||
                            project.title ||
                            "Untitled Project"}
                        </strong>

                        <span>
                          {project.status ||
                            "In Progress"}
                        </span>

                      </div>

                      <b>
                        {progress}%
                      </b>

                    </div>


                    <div className="progress-bar">

                      <div
                        className="progress-fill"
                        style={{
                          width:
                            `${progress}%`,
                        }}
                      />

                    </div>

                  </div>

                );
              })}

          </div>

        )}

      </div>


      {/* QUICK START */}

      <div className="dashboard-section">

        <h2>
          Quick Start
        </h2>

        <div className="getting-started">

          <div>

            <strong>
              01
            </strong>

            <span>
              Create a project
            </span>

          </div>


          <div>

            <strong>
              02
            </strong>

            <span>
              Add development tasks
            </span>

          </div>


          <div>

            <strong>
              03
            </strong>

            <span>
              Set your goals
            </span>

          </div>


          <div>

            <strong>
              04
            </strong>

            <span>
              Track your progress
            </span>

          </div>

        </div>

      </div>

    </div>
  );
}

export default Dashboard;