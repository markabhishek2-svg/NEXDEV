import {
  useCallback,
  useEffect,
  useState,
} from "react";

import { useAuth } from "../auth/AuthContext";
import { supabase } from "../auth/supabase";

import {
  getHistoricalAnalytics,
} from "../services/analyticsService";

import {
  getProjectHealth,
} from "../services/projectHealthService";

import {
  getGoalSignals,
} from "../services/goalSignalService";

import {
  getTaskSignals,
} from "../services/taskSignalService";

import "../styles/Analytics.css";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Analytics() {
  const {
    user,
    loading: authLoading,
  } = useAuth();

  /* =========================================
     CORE DATA
  ========================================= */

  const [projects, setProjects] =
    useState([]);

  const [tasks, setTasks] =
    useState([]);

  const [goals, setGoals] =
    useState([]);

  /* =========================================
     ANALYTICS DATA
  ========================================= */

  const [github, setGithub] =
    useState(null);

  const [
    historicalAnalytics,
    setHistoricalAnalytics,
  ] = useState(null);

  const [
    projectHealth,
    setProjectHealth,
  ] = useState([]);

  const [
    goalSignals,
    setGoalSignals,
  ] = useState({
    goals: [],
  });

  const [
    taskSignals,
    setTaskSignals,
  ] = useState({
    tasks: [],
    summary: {},
    workspaceSignals: [],
  });

  /* =========================================
     LOADING STATES
  ========================================= */

  const [loading, setLoading] =
    useState(true);

  const [
    loadingGithub,
    setLoadingGithub,
  ] = useState(false);

  const [
    loadingHistorical,
    setLoadingHistorical,
  ] = useState(false);

  const [
    loadingProjectHealth,
    setLoadingProjectHealth,
  ] = useState(false);

  const [
    loadingGoalSignals,
    setLoadingGoalSignals,
  ] = useState(false);

  const [
    loadingTaskSignals,
    setLoadingTaskSignals,
  ] = useState(false);

  const [error, setError] =
    useState("");

  /* =========================================
     LOAD PROJECTS, TASKS AND GOALS
  ========================================= */

  const loadNexdevData =
    useCallback(async () => {
      if (!user) return;

      try {
        setLoading(true);
        setError("");

        const [
          projectsResponse,
          tasksResponse,
          goalsResponse,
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
        ]);

        if (projectsResponse.error) {
          throw new Error(
            projectsResponse.error.message
          );
        }

        if (tasksResponse.error) {
          throw new Error(
            tasksResponse.error.message
          );
        }

        if (goalsResponse.error) {
          throw new Error(
            goalsResponse.error.message
          );
        }

        setProjects(
          Array.isArray(
            projectsResponse.data
          )
            ? projectsResponse.data
            : []
        );

        setTasks(
          Array.isArray(
            tasksResponse.data
          )
            ? tasksResponse.data
            : []
        );

        setGoals(
          Array.isArray(
            goalsResponse.data
          )
            ? goalsResponse.data
            : []
        );
      } catch (error) {
        console.error(
          "Analytics data loading error:",
          error
        );

        setError(
          error.message ||
            "Could not load analytics data."
        );

        setProjects([]);
        setTasks([]);
        setGoals([]);
      } finally {
        setLoading(false);
      }
    }, [user]);

  /* =========================================
     LOAD HISTORICAL ANALYTICS
  ========================================= */

  const loadHistoricalAnalytics =
    useCallback(async () => {
      if (!user) return;

      try {
        setLoadingHistorical(true);

        const result =
          await getHistoricalAnalytics();

        if (!result.success) {
          console.error(
            "Historical analytics error:",
            result.error
          );

          setHistoricalAnalytics(null);
          return;
        }

        setHistoricalAnalytics(result);
      } catch (error) {
        console.error(
          "Historical analytics loading error:",
          error
        );

        setHistoricalAnalytics(null);
      } finally {
        setLoadingHistorical(false);
      }
    }, [user]);

  /* =========================================
     LOAD PROJECT HEALTH
  ========================================= */

  const loadProjectHealth =
    useCallback(async () => {
      if (!user) return;

      try {
        setLoadingProjectHealth(true);

        const result =
          await getProjectHealth();

        if (!result.success) {
          console.error(
            "Project health error:",
            result.error
          );

          setProjectHealth([]);
          return;
        }

        setProjectHealth(
          Array.isArray(result.projects)
            ? result.projects
            : []
        );
      } catch (error) {
        console.error(
          "Project health loading error:",
          error
        );

        setProjectHealth([]);
      } finally {
        setLoadingProjectHealth(false);
      }
    }, [user]);

  /* =========================================
     LOAD GOAL SIGNALS
  ========================================= */

  const loadGoalSignals =
    useCallback(async () => {
      if (!user) return;

      try {
        setLoadingGoalSignals(true);

        const result =
          await getGoalSignals();

        if (!result.success) {
          console.error(
            "Goal signals error:",
            result.error
          );

          setGoalSignals({
            goals: [],
          });

          return;
        }

        setGoalSignals(result);
      } catch (error) {
        console.error(
          "Goal signals loading error:",
          error
        );

        setGoalSignals({
          goals: [],
        });
      } finally {
        setLoadingGoalSignals(false);
      }
    }, [user]);

  /* =========================================
     LOAD TASK SIGNALS
  ========================================= */

  const loadTaskSignals =
    useCallback(async () => {
      if (!user) return;

      try {
        setLoadingTaskSignals(true);

        const result =
          await getTaskSignals();

        if (!result.success) {
          console.error(
            "Task signals error:",
            result.error
          );

          setTaskSignals({
            tasks: [],
            summary: {},
            workspaceSignals: [],
          });

          return;
        }

        setTaskSignals(result);
      } catch (error) {
        console.error(
          "Task signals loading error:",
          error
        );

        setTaskSignals({
          tasks: [],
          summary: {},
          workspaceSignals: [],
        });
      } finally {
        setLoadingTaskSignals(false);
      }
    }, [user]);

  /* =========================================
     AUTHENTICATED SUPABASE TOKEN
  ========================================= */

  const getAuthHeaders =
    async () => {
      const {
        data: { session },
        error: sessionError,
      } =
        await supabase.auth.getSession();

      if (
        sessionError ||
        !session?.access_token
      ) {
        throw new Error(
          "Your session has expired. Please sign in again."
        );
      }

      return {
        Authorization: `Bearer ${session.access_token}`,
      };
    };

  /* =========================================
     LOAD GITHUB ANALYTICS
  ========================================= */

  const loadGithub =
    useCallback(async () => {
      if (!user) return;

      try {
        setLoadingGithub(true);

        const authHeaders =
          await getAuthHeaders();

        const response =
          await fetch(
            `${API_BASE_URL}/api/github/data`,
            {
              method: "GET",
              headers: authHeaders,
            }
          );

        const result =
          await response.json();

        if (response.status === 404) {
          setGithub(null);
          return;
        }

        if (!response.ok) {
          throw new Error(
            result.message ||
              "Could not load GitHub analytics."
          );
        }

        if (!result.data) {
          setGithub(null);
          return;
        }

        const profile =
          result.data.profile || {};

        const stats =
          result.data.stats || {};

        setGithub({
          username:
            profile.login || "",

          repositories:
            profile.publicRepos || 0,

          followers:
            profile.followers || 0,

          following:
            profile.following || 0,

          stars:
            stats.totalStars || 0,

          forks:
            stats.totalForks || 0,

          topLanguage:
            stats.topLanguage || "N/A",
        });
      } catch (error) {
        console.error(
          "GitHub analytics error:",
          error
        );

        setGithub(null);
      } finally {
        setLoadingGithub(false);
      }
    }, [user]);

  /* =========================================
     INITIAL LOAD
  ========================================= */

  useEffect(() => {
    if (!authLoading && user) {
      loadNexdevData();
      loadGithub();
      loadHistoricalAnalytics();
      loadProjectHealth();
      loadGoalSignals();
      loadTaskSignals();
    }
  }, [
    authLoading,
    user,
    loadNexdevData,
    loadGithub,
    loadHistoricalAnalytics,
    loadProjectHealth,
    loadGoalSignals,
    loadTaskSignals,
  ]);

  /* =========================================
     REFRESH WHEN RETURNING TO ANALYTICS
  ========================================= */

  useEffect(() => {
    const handleFocus = () => {
      if (user) {
        loadNexdevData();
        loadGithub();
        loadHistoricalAnalytics();
        loadProjectHealth();
        loadGoalSignals();
        loadTaskSignals();
      }
    };

    window.addEventListener(
      "focus",
      handleFocus
    );

    return () => {
      window.removeEventListener(
        "focus",
        handleFocus
      );
    };
  }, [
    user,
    loadNexdevData,
    loadGithub,
    loadHistoricalAnalytics,
    loadProjectHealth,
    loadGoalSignals,
    loadTaskSignals,
  ]);

  /* =========================================
     PROJECT ANALYTICS
  ========================================= */

  const completedProjects =
    projects.filter(
      (project) =>
        project.status ===
          "Completed" ||
        Number(project.progress) >= 100
    );

  const activeProjects =
    projects.filter(
      (project) =>
        project.status !==
          "Completed" &&
        Number(project.progress || 0) <
          100
    );

  const projectProgress =
    projects.length > 0
      ? Math.round(
          projects.reduce(
            (total, project) =>
              total +
              Math.min(
                Math.max(
                  Number(
                    project.progress || 0
                  ),
                  0
                ),
                100
              ),
            0
          ) / projects.length
        )
      : 0;

  /* =========================================
     TASK ANALYTICS
  ========================================= */

  const completedTasks =
    tasks.filter(
      (task) =>
        task.completed === true ||
        task.status === "Completed"
    );

  const pendingTasks =
    tasks.filter(
      (task) =>
        task.completed !== true &&
        task.status !== "Completed"
    );

  const taskCompletion =
    tasks.length > 0
      ? Math.round(
          (completedTasks.length /
            tasks.length) *
            100
        )
      : 0;

  /* =========================================
     GOAL ANALYTICS
  ========================================= */

  const completedGoals =
    goals.filter(
      (goal) =>
        Number(goal.progress || 0) >=
          100 ||
        goal.status === "Completed"
    );

  const goalProgress =
    goals.length > 0
      ? Math.round(
          goals.reduce(
            (total, goal) =>
              total +
              Math.min(
                Math.max(
                  Number(
                    goal.progress || 0
                  ),
                  0
                ),
                100
              ),
            0
          ) / goals.length
        )
      : 0;

  /* =========================================
     OVERALL NEXDEV PROGRESS
  ========================================= */

  const overallProgress =
    Math.round(
      (projectProgress +
        taskCompletion +
        goalProgress) /
        3
    );

  /* =========================================
     HISTORICAL ANALYTICS DATA
  ========================================= */

  const weeklyComparison =
    historicalAnalytics?.weeklyComparison ||
    {
      currentWeek: 0,
      previousWeek: 0,
      percentageChange: 0,
    };

  const dailyActivity =
    historicalAnalytics?.dailyActivity ||
    [];

  const activityByType =
    historicalAnalytics?.activityByType ||
    [];

  const activityByCategory =
    historicalAnalytics?.activityByCategory ||
    [];

  /* =========================================
     PROJECT HEALTH HELPERS
  ========================================= */

  const formatHealthLabel =
    (health) => {
      switch (health) {
        case "AT_RISK":
          return "At Risk";

        case "STALLED":
          return "Stalled";

        case "COMPLETED":
          return "Completed";

        case "NEW":
          return "New";

        case "ACTIVE":
          return "Active";

        default:
          return health || "Unknown";
      }
    };

  const formatLastActivity =
    (daysSinceActivity) => {
      if (daysSinceActivity === null) {
        return "No activity recorded";
      }

      if (
        daysSinceActivity === 0
      ) {
        return "Today";
      }

      if (
        daysSinceActivity === 1
      ) {
        return "1 day ago";
      }

      return `${daysSinceActivity} days ago`;
    };

  /* =========================================
     TASK SIGNAL HELPERS
  ========================================= */

  const formatTaskState =
    (state) => {
      switch (state) {
        case "AT_RISK":
          return "At Risk";

        case "STALE":
          return "Stale";

        case "COMPLETED":
          return "Completed";

        case "NEW":
          return "New";

        case "ACTIVE":
          return "Active";

        default:
          return state || "Unknown";
      }
    };

  /* =========================================
     DEVELOPER INTELLIGENCE
  ========================================= */

  const developerInsights = [];

  const highPriorityTasks =
    taskSignals.summary
      ?.highPriorityPending || 0;

  const staleTasks =
    taskSignals.summary?.staleTasks ||
    0;

  const repeatedUpdateTasks =
    taskSignals.summary
      ?.repeatedUpdateTasks || 0;

  const activeTaskCount =
    taskSignals.summary?.pendingTasks ||
    0;

  const stalledProjects =
    projectHealth.filter(
      (project) =>
        project.health === "STALLED"
    ).length;

  const atRiskProjects =
    projectHealth.filter(
      (project) =>
        project.health === "AT_RISK"
    ).length;

  const stalledGoals =
    goalSignals.goals.filter(
      (goal) =>
        goal.state === "STALLED"
    ).length;

  const atRiskGoals =
    goalSignals.goals.filter(
      (goal) =>
        goal.state === "AT_RISK"
    ).length;

  const completedSignalGoals =
    goalSignals.goals.filter(
      (goal) =>
        goal.state === "COMPLETED"
    ).length;

  /* =========================================
     INSIGHT PRIORITY ORDER
  ========================================= */

  if (highPriorityTasks > 0) {
    developerInsights.push({
      type: "warning",
      title:
        "High-priority work needs attention",
      message:
        `${highPriorityTasks} high-priority task${
          highPriorityTasks === 1
            ? ""
            : "s"
        } remain incomplete.`,
    });
  }

  if (stalledProjects > 0) {
    developerInsights.push({
      type: "warning",
      title:
        "Project momentum is slowing",
      message:
        `${stalledProjects} project${
          stalledProjects === 1
            ? ""
            : "s"
        } currently show stalled activity.`,
    });
  }

  if (atRiskProjects > 0) {
    developerInsights.push({
      type: "warning",
      title:
        "Projects need attention",
      message:
        `${atRiskProjects} project${
          atRiskProjects === 1
            ? ""
            : "s"
        } currently have active risk signals.`,
    });
  }

  if (staleTasks > 0) {
    developerInsights.push({
      type: "warning",
      title:
        "Stale tasks detected",
      message:
        `${staleTasks} task${
          staleTasks === 1
            ? ""
            : "s"
        } have not had recent activity.`,
    });
  }

  if (repeatedUpdateTasks > 0) {
    developerInsights.push({
      type: "warning",
      title:
        "Tasks may be getting stuck",
      message:
        `${repeatedUpdateTasks} task${
          repeatedUpdateTasks === 1
            ? ""
            : "s"
        } have been repeatedly updated without completion.`,
    });
  }

  if (stalledGoals > 0) {
    developerInsights.push({
      type: "warning",
      title:
        "Goals are losing momentum",
      message:
        `${stalledGoals} goal${
          stalledGoals === 1
            ? ""
            : "s"
        } show no recent activity.`,
    });
  }

  if (atRiskGoals > 0) {
    developerInsights.push({
      type: "warning",
      title:
        "Goal progress needs attention",
      message:
        `${atRiskGoals} goal${
          atRiskGoals === 1
            ? ""
            : "s"
        } are currently considered at risk.`,
    });
  }

  if (
    activeTaskCount >= 3 &&
    highPriorityTasks === 0
  ) {
    developerInsights.push({
      type: "warning",
      title:
        "Active task backlog",
      message:
        `You currently have ${activeTaskCount} incomplete tasks.`,
    });
  }

  if (
    completedSignalGoals > 0
  ) {
    developerInsights.push({
      type: "positive",
      title:
        "Goal progress",
      message:
        `${completedSignalGoals} goal${
          completedSignalGoals === 1
            ? ""
            : "s"
        } have been completed.`,
    });
  }

  if (
    activeTaskCount === 0 &&
    tasks.length > 0
  ) {
    developerInsights.push({
      type: "positive",
      title:
        "Task backlog is clear",
      message:
        "All current tasks have been completed.",
    });
  }

  /*
   * Fallback insight when there are
   * currently no warning signals.
   */

  if (
    developerInsights.length === 0
  ) {
    if (
      projects.length === 0 &&
      tasks.length === 0 &&
      goals.length === 0
    ) {
      developerInsights.push({
        type: "neutral",
        title:
          "Start building your workspace",
        message:
          "Create a project, add tasks, and define goals to let NEXDEV begin analyzing your development activity.",
      });
    } else {
      developerInsights.push({
        type: "positive",
        title:
          "Development activity looks healthy",
        message:
          "No major project, task, or goal risk signals were detected from your current workspace data.",
      });
    }
  }

  /* =========================================
     AUTH LOADING
  ========================================= */

  if (authLoading) {
    return (
      <div className="analytics-page">
        <div className="analytics-section">
          <p>
            Loading Analytics...
          </p>
        </div>
      </div>
    );
  }

  /* =========================================
     DATA LOADING
  ========================================= */

  if (loading) {
    return (
      <div className="analytics-page">
        <div className="page-header">
          <div>
            <h1>
              Analytics
            </h1>

            <p>
              Loading your development
              analytics...
            </p>
          </div>
        </div>

        <div className="analytics-section">
          <p>
            Loading NEXDEV data...
          </p>
        </div>
      </div>
    );
  }

  /* =========================================
     RENDER
  ========================================= */

  return (
    <div className="analytics-page">

      {/* HEADER */}

      <div className="page-header">
        <div>
          <h1>
            Analytics
          </h1>

          <p>
            Understand your development
            progress across NEXDEV.
          </p>
        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div className="analytics-section analytics-error">
          <p>
            {error}
          </p>
        </div>
      )}

      {/* MAIN STATS */}

      <div className="analytics-stats">

        <div className="analytics-card">
          <span>
            Overall Progress
          </span>

          <h2>
            {overallProgress}%
          </h2>

          <p>
            Combined progress across
            projects, tasks and goals
          </p>
        </div>

        <div className="analytics-card">
          <span>
            Project Progress
          </span>

          <h2>
            {projectProgress}%
          </h2>

          <p>
            Average project progress
          </p>
        </div>

        <div className="analytics-card">
          <span>
            Task Completion
          </span>

          <h2>
            {taskCompletion}%
          </h2>

          <p>
            {completedTasks.length} of{" "}
            {tasks.length} completed
          </p>
        </div>

        <div className="analytics-card">
          <span>
            Goal Progress
          </span>

          <h2>
            {goalProgress}%
          </h2>

          <p>
            Average goal progress
          </p>
        </div>

      </div>

      {/* HISTORICAL ACTIVITY */}

      <div className="analytics-section">

        <h2>
          Historical Activity
        </h2>

        <p>
          Activity recorded by NEXDEV
          over the last 30 days.
        </p>

        {loadingHistorical ? (
          <p>
            Loading historical analytics...
          </p>
        ) : historicalAnalytics ? (
          <>
            <div className="getting-started">

              <div>
                <strong>
                  Total Activities
                </strong>

                <span>
                  {
                    historicalAnalytics.totalActivities
                  }
                </span>
              </div>

              <div>
                <strong>
                  Current Week
                </strong>

                <span>
                  {
                    weeklyComparison.currentWeek
                  }
                </span>
              </div>

              <div>
                <strong>
                  Previous Week
                </strong>

                <span>
                  {
                    weeklyComparison.previousWeek
                  }
                </span>
              </div>

              <div>
                <strong>
                  Current vs Previous Week
                </strong>

                <span>
                  {weeklyComparison.percentageChange >
                  0
                    ? "+"
                    : ""}
                  {
                    weeklyComparison.percentageChange
                  }%
                </span>
              </div>

            </div>

            <div className="analytics-subsection">

              <h3>
                Current vs Previous Week
              </h3>

              <div className="comparison-grid">

                <div className="comparison-card">
                  <span>
                    Current Week
                  </span>

                  <strong>
                    {
                      weeklyComparison.currentWeek
                    }
                  </strong>

                  <p>
                    activities
                  </p>
                </div>

                <div className="comparison-card">
                  <span>
                    Previous Week
                  </span>

                  <strong>
                    {
                      weeklyComparison.previousWeek
                    }
                  </strong>

                  <p>
                    activities
                  </p>
                </div>

              </div>

              <div className="weekly-change">
                <strong>
                  Weekly Change
                </strong>

                <span>
                  {weeklyComparison.percentageChange >
                  0
                    ? "+"
                    : ""}
                  {
                    weeklyComparison.percentageChange
                  }%
                </span>

                <p>
                  Compared with the previous
                  7-day period.
                </p>
              </div>

            </div>

            <div className="analytics-subsection">

              <h3>
                Daily Activity
              </h3>

              {dailyActivity.length ===
              0 ? (
                <p>
                  No activity recorded yet.
                </p>
              ) : (
                dailyActivity.map(
                  (day) => (
                    <div
                      key={day.date}
                      className="progress-row"
                    >
                      <div className="progress-label">
                        <span>
                          {day.date}
                        </span>

                        <span>
                          {day.count}
                        </span>
                      </div>

                      <div className="progress-bar">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${Math.min(
                              day.count * 10,
                              100
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )
                )
              )}

            </div>

            <div className="analytics-subsection">

              <h3>
                Activity by Type
              </h3>

              {activityByType.length ===
              0 ? (
                <p>
                  No activity types available.
                </p>
              ) : (
                <div className="getting-started">
                  {activityByType.map(
                    (item) => (
                      <div
                        key={
                          item.eventType
                        }
                      >
                        <strong>
                          {
                            item.eventType
                          }
                        </strong>

                        <span>
                          {item.count}
                        </span>
                      </div>
                    )
                  )}
                </div>
              )}

            </div>

            <div className="analytics-subsection">

              <h3>
                Activity by Category
              </h3>

              {activityByCategory.length ===
              0 ? (
                <p>
                  No categories available.
                </p>
              ) : (
                <div className="getting-started">
                  {activityByCategory.map(
                    (item) => (
                      <div
                        key={
                          item.entityType
                        }
                      >
                        <strong>
                          {
                            item.entityType
                          }
                        </strong>

                        <span>
                          {item.count}
                        </span>
                      </div>
                    )
                  )}
                </div>
              )}

            </div>
          </>
        ) : (
          <p>
            Historical activity could not
            be loaded.
          </p>
        )}

      </div>

      {/* PROJECT HEALTH */}

      <div className="analytics-section">

        <div className="section-heading-row">

          <div>
            <h2>
              Project Health
            </h2>

            <p>
              Explainable health signals based
              on project progress, task activity,
              and recent development activity.
            </p>
          </div>

          <span className="section-label">
            NOT A SCORE
          </span>

        </div>

        {loadingProjectHealth ? (
          <div className="health-empty">
            <p>
              Analyzing project health...
            </p>
          </div>
        ) : projectHealth.length ===
          0 ? (
          <div className="health-empty">
            <p>
              Create a project and link tasks
              to start generating project health
              signals.
            </p>
          </div>
        ) : (
          <div className="project-health-grid">

            {projectHealth.map(
              (project) => (
                <div
                  key={
                    project.projectId
                  }
                  className={`project-health-card health-${String(
                    project.health ||
                      "unknown"
                  ).toLowerCase()}`}
                >

                  <div className="health-card-header">

                    <div>
                      <h3>
                        {
                          project.projectName
                        }
                      </h3>

                      <span>
                        {project.status ||
                          "In Progress"}
                      </span>
                    </div>

                    <span className="health-badge">
                      {formatHealthLabel(
                        project.health
                      )}
                    </span>

                  </div>

                  <div className="health-progress">

                    <div className="progress-label">
                      <span>
                        Project Progress
                      </span>

                      <span>
                        {project.progress}%
                      </span>
                    </div>

                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(
                            Math.max(
                              Number(
                                project.progress ||
                                  0
                              ),
                              0
                            ),
                            100
                          )}%`,
                        }}
                      />
                    </div>

                  </div>

                  <div className="health-metrics">

                    <div>
                      <span>
                        Tasks
                      </span>

                      <strong>
                        {
                          project.metrics
                            ?.completedTasks ||
                          0
                        }{" "}
                        /{" "}
                        {
                          project.metrics
                            ?.totalTasks ||
                          0
                        }
                      </strong>
                    </div>

                    <div>
                      <span>
                        Active
                      </span>

                      <strong>
                        {
                          project.metrics
                            ?.activeTasks ||
                          0
                        }
                      </strong>
                    </div>

                    <div>
                      <span>
                        High Priority
                      </span>

                      <strong>
                        {
                          project.metrics
                            ?.highPriorityActiveTasks ||
                          0
                        }
                      </strong>
                    </div>

                    <div>
                      <span>
                        Last Activity
                      </span>

                      <strong>
                        {formatLastActivity(
                          project.metrics
                            ?.daysSinceActivity
                        )}
                      </strong>
                    </div>

                  </div>

                  <div className="health-signals">

                    <h4>
                      Health Signals
                    </h4>

                    {project.signals
                      ?.length > 0 ? (
                      project.signals.map(
                        (
                          signal,
                          index
                        ) => (
                          <div
                            key={`${signal.code}-${index}`}
                            className={`health-signal ${signal.type}`}
                          >
                            <span>
                              {signal.type ===
                              "positive"
                                ? "✓"
                                : "!"}
                            </span>

                            <p>
                              {
                                signal.message
                              }
                            </p>
                          </div>
                        )
                      )
                    ) : (
                      <p>
                        No additional
                        signals.
                      </p>
                    )}

                  </div>

                </div>
              )
            )}

          </div>
        )}

      </div>

      {/* TASK INTELLIGENCE */}

      <div className="analytics-section">

        <div className="section-heading-row">

          <div>
            <h2>
              Task Intelligence
            </h2>

            <p>
              Detect incomplete, stale,
              high-priority, and repeatedly
              updated tasks.
            </p>
          </div>

          <span className="section-label">
            SIGNALS
          </span>

        </div>

        {loadingTaskSignals ? (
          <div className="health-empty">
            <p>
              Analyzing task activity...
            </p>
          </div>
        ) : (
          <>
            <div className="getting-started">

              <div>
                <strong>
                  Active Tasks
                </strong>

                <span>
                  {
                    taskSignals.summary
                      ?.pendingTasks || 0
                  }
                </span>
              </div>

              <div>
                <strong>
                  High Priority
                </strong>

                <span>
                  {
                    taskSignals.summary
                      ?.highPriorityPending ||
                    0
                  }
                </span>
              </div>

              <div>
                <strong>
                  Stale Tasks
                </strong>

                <span>
                  {
                    taskSignals.summary
                      ?.staleTasks || 0
                  }
                </span>
              </div>

              <div>
                <strong>
                  Repeated Updates
                </strong>

                <span>
                  {
                    taskSignals.summary
                      ?.repeatedUpdateTasks ||
                    0
                  }
                </span>
              </div>

            </div>

            {taskSignals.workspaceSignals
              ?.length > 0 && (
              <div className="health-signals">

                <h4>
                  Workspace Signals
                </h4>

                {taskSignals.workspaceSignals.map(
                  (
                    signal,
                    index
                  ) => (
                    <div
                      key={`${signal.code}-${index}`}
                      className={`health-signal ${signal.type}`}
                    >
                      <span>
                        {signal.type ===
                        "positive"
                          ? "✓"
                          : "!"}
                      </span>

                      <p>
                        {
                          signal.message
                        }
                      </p>
                    </div>
                  )
                )}

              </div>
            )}

            {taskSignals.tasks
              ?.length > 0 && (
              <div className="analytics-subsection">

                <h3>
                  Task Signals
                </h3>

                <div className="project-health-grid">

                  {taskSignals.tasks.map(
                    (task) => (
                      <div
                        key={
                          task.taskId
                        }
                        className={`project-health-card health-${String(
                          task.state ||
                            "unknown"
                        ).toLowerCase()}`}
                      >

                        <div className="health-card-header">

                          <div>
                            <h3>
                              {
                                task.taskTitle
                              }
                            </h3>

                            <span>
                              {task.projectName ||
                                "No project"}
                            </span>
                          </div>

                          <span className="health-badge">
                            {formatTaskState(
                              task.state
                            )}
                          </span>

                        </div>

                        <div className="health-metrics">

                          <div>
                            <span>
                              Priority
                            </span>

                            <strong>
                              {
                                task.priority
                              }
                            </strong>
                          </div>

                          <div>
                            <span>
                              Updates
                            </span>

                            <strong>
                              {
                                task.metrics
                                  ?.updateCount ||
                                0
                              }
                            </strong>
                          </div>

                          <div>
                            <span>
                              Activity
                            </span>

                            <strong>
                              {
                                task.metrics
                                  ?.activityCount ||
                                0
                              }
                            </strong>
                          </div>

                          <div>
                            <span>
                              Last Activity
                            </span>

                            <strong>
                              {formatLastActivity(
                                task.metrics
                                  ?.daysSinceActivity
                              )}
                            </strong>
                          </div>

                        </div>

                        <div className="health-signals">

                          <h4>
                            Task Signals
                          </h4>

                          {task.signals
                            ?.length > 0 ? (
                            task.signals.map(
                              (
                                signal,
                                index
                              ) => (
                                <div
                                  key={`${signal.code}-${index}`}
                                  className={`health-signal ${signal.type}`}
                                >
                                  <span>
                                    {signal.type ===
                                    "positive"
                                      ? "✓"
                                      : "!"}
                                  </span>

                                  <p>
                                    {
                                      signal.message
                                    }
                                  </p>
                                </div>
                              )
                            )
                          ) : (
                            <p>
                              No additional
                              signals.
                            </p>
                          )}

                        </div>

                      </div>
                    )
                  )}

                </div>

              </div>
            )}
          </>
        )}

      </div>

      {/* GOAL INTELLIGENCE */}

      <div className="analytics-section">

        <div className="section-heading-row">

          <div>
            <h2>
              Goal Intelligence
            </h2>

            <p>
              Detect goal progress, stalled
              goals, and development momentum.
            </p>
          </div>

          <span className="section-label">
            SIGNALS
          </span>

        </div>

        {loadingGoalSignals ? (
          <div className="health-empty">
            <p>
              Analyzing goal activity...
            </p>
          </div>
        ) : goalSignals.goals
            ?.length === 0 ? (
          <div className="health-empty">
            <p>
              Create a goal to start
              generating goal signals.
            </p>
          </div>
        ) : (
          <div className="project-health-grid">

            {goalSignals.goals.map(
              (goal) => (
                <div
                  key={goal.goalId}
                  className={`project-health-card health-${String(
                    goal.state ||
                      "unknown"
                  ).toLowerCase()}`}
                >

                  <div className="health-card-header">

                    <div>
                      <h3>
                        {
                          goal.goalTitle
                        }
                      </h3>

                      <span>
                        {goal.deadline ||
                          "No deadline set"}
                      </span>
                    </div>

                    <span className="health-badge">
                      {formatHealthLabel(
                        goal.state
                      )}
                    </span>

                  </div>

                  <div className="health-progress">

                    <div className="progress-label">
                      <span>
                        Goal Progress
                      </span>

                      <span>
                        {goal.progress}%
                      </span>
                    </div>

                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(
                            Math.max(
                              Number(
                                goal.progress ||
                                  0
                              ),
                              0
                            ),
                            100
                          )}%`,
                        }}
                      />
                    </div>

                  </div>

                  <div className="health-metrics">

                    <div>
                      <span>
                        Activity
                      </span>

                      <strong>
                        {
                          goal.metrics
                            ?.activityCount ||
                          0
                        }
                      </strong>
                    </div>

                    <div>
                      <span>
                        Updates
                      </span>

                      <strong>
                        {
                          goal.metrics
                            ?.updateCount ||
                          0
                        }
                      </strong>
                    </div>

                    <div>
                      <span>
                        Last Activity
                      </span>

                      <strong>
                        {formatLastActivity(
                          goal.metrics
                            ?.daysSinceActivity
                        )}
                      </strong>
                    </div>

                    <div>
                      <span>
                        Progress
                      </span>

                      <strong>
                        {goal.progress}%
                      </strong>
                    </div>

                  </div>

                  <div className="health-signals">

                    <h4>
                      Goal Signals
                    </h4>

                    {goal.signals
                      ?.length > 0 ? (
                      goal.signals.map(
                        (
                          signal,
                          index
                        ) => (
                          <div
                            key={`${signal.code}-${index}`}
                            className={`health-signal ${signal.type}`}
                          >
                            <span>
                              {signal.type ===
                              "positive"
                                ? "✓"
                                : "!"}
                            </span>

                            <p>
                              {
                                signal.message
                              }
                            </p>
                          </div>
                        )
                      )
                    ) : (
                      <p>
                        No additional
                        signals.
                      </p>
                    )}

                  </div>

                </div>
              )
            )}

          </div>
        )}

      </div>

      {/* DEVELOPMENT OVERVIEW */}

      <div className="analytics-section">

        <h2>
          Development Overview
        </h2>

        <p>
          Your current progress across
          different areas.
        </p>

        <div className="analytics-progress">

          <div className="progress-row">

            <div className="progress-label">
              <span>
                Projects
              </span>

              <span>
                {projectProgress}%
              </span>
            </div>

            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{
                  width: `${projectProgress}%`,
                }}
              />
            </div>

          </div>

          <div className="progress-row">

            <div className="progress-label">
              <span>
                Tasks
              </span>

              <span>
                {taskCompletion}%
              </span>
            </div>

            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{
                  width: `${taskCompletion}%`,
                }}
              />
            </div>

          </div>

          <div className="progress-row">

            <div className="progress-label">
              <span>
                Goals
              </span>

              <span>
                {goalProgress}%
              </span>
            </div>

            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{
                  width: `${goalProgress}%`,
                }}
              />
            </div>

          </div>

        </div>

      </div>

      {/* PROJECT STATISTICS */}

      <div className="analytics-section">

        <h2>
          Project Statistics
        </h2>

        <div className="getting-started">

          <div>
            <strong>
              Total Projects
            </strong>

            <span>
              {projects.length}
            </span>
          </div>

          <div>
            <strong>
              Active Projects
            </strong>

            <span>
              {activeProjects.length}
            </span>
          </div>

          <div>
            <strong>
              Completed Projects
            </strong>

            <span>
              {completedProjects.length}
            </span>
          </div>

          <div>
            <strong>
              Average Progress
            </strong>

            <span>
              {projectProgress}%
            </span>
          </div>

        </div>

      </div>

      {/* TASK STATISTICS */}

      <div className="analytics-section">

        <h2>
          Task Statistics
        </h2>

        <div className="getting-started">

          <div>
            <strong>
              Total Tasks
            </strong>

            <span>
              {tasks.length}
            </span>
          </div>

          <div>
            <strong>
              Completed
            </strong>

            <span>
              {completedTasks.length}
            </span>
          </div>

          <div>
            <strong>
              Pending
            </strong>

            <span>
              {pendingTasks.length}
            </span>
          </div>

          <div>
            <strong>
              Completion
            </strong>

            <span>
              {taskCompletion}%
            </span>
          </div>

        </div>

      </div>

      {/* GOAL STATISTICS */}

      <div className="analytics-section">

        <h2>
          Goal Statistics
        </h2>

        <div className="getting-started">

          <div>
            <strong>
              Total Goals
            </strong>

            <span>
              {goals.length}
            </span>
          </div>

          <div>
            <strong>
              Completed
            </strong>

            <span>
              {completedGoals.length}
            </span>
          </div>

          <div>
            <strong>
              In Progress
            </strong>

            <span>
              {goals.length -
                completedGoals.length}
            </span>
          </div>

          <div>
            <strong>
              Average Progress
            </strong>

            <span>
              {goalProgress}%
            </span>
          </div>

        </div>

      </div>

      {/* GITHUB ANALYTICS */}

      <div className="analytics-section">

        <h2>
          GitHub Activity
        </h2>

        {loadingGithub ? (
          <p>
            Loading GitHub analytics...
          </p>
        ) : github ? (
          <div className="getting-started">

            <div>
              <strong>
                Username
              </strong>

              <span>
                @{github.username}
              </span>
            </div>

            <div>
              <strong>
                Repositories
              </strong>

              <span>
                {github.repositories}
              </span>
            </div>

            <div>
              <strong>
                Stars
              </strong>

              <span>
                {github.stars}
              </span>
            </div>

            <div>
              <strong>
                Forks
              </strong>

              <span>
                {github.forks}
              </span>
            </div>

            <div>
              <strong>
                Top Language
              </strong>

              <span>
                {github.topLanguage}
              </span>
            </div>

          </div>
        ) : (
          <p>
            Connect GitHub to see your
            GitHub development statistics.
          </p>
        )}

      </div>

      {/* DEVELOPER INTELLIGENCE */}

      <div className="analytics-section">

        <div className="section-heading-row">

          <div>
            <h2>
              Developer Intelligence
            </h2>

            <p>
              Explainable observations
              generated from your actual
              projects, tasks, goals, and
              activity history.
            </p>
          </div>

          <span className="section-label">
            NEXDEV INTELLIGENCE
          </span>

        </div>

        <div className="health-signals">

          {developerInsights.map(
            (item, index) => (
              <div
                key={`${item.title}-${index}`}
                className={`health-signal ${item.type}`}
              >
                <span>
                  {item.type ===
                  "positive"
                    ? "✓"
                    : item.type ===
                      "warning"
                    ? "!"
                    : "•"}
                </span>

                <div>
                  <strong>
                    {item.title}
                  </strong>

                  <p>
                    {item.message}
                  </p>
                </div>
              </div>
            )
          )}

        </div>

      </div>

    </div>
  );
}

export default Analytics;