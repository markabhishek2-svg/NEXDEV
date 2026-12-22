
const RECENT_ACTIVITY_DAYS = 7;

/*
=========================================
DATE HELPERS
=========================================
*/

function getDaysSince(timestamp) {
  if (!timestamp) return null;

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return Math.floor(
    (Date.now() - date.getTime()) /
      (1000 * 60 * 60 * 24)
  );
}

/*
=========================================
PROJECT PROGRESS
=========================================
*/

function calculateProjectProgress(tasks) {
  if (tasks.length === 0) return 0;

  const completedTasks = tasks.filter(
    (task) => task.completed === true
  ).length;

  return Math.round(
    (completedTasks / tasks.length) * 100
  );
}

/*
=========================================
PROJECT HEALTH ANALYSIS
=========================================
*/

function analyzeProject({
  project,
  projectTasks,
  projectActivity,
}) {
  const totalTasks = projectTasks.length;

  const completedTasks = projectTasks.filter(
    (task) => task.completed === true
  ).length;

  const activeTasks = totalTasks - completedTasks;

  const highPriorityActiveTasks =
    projectTasks.filter(
      (task) =>
        task.completed !== true &&
        String(task.priority || "").toLowerCase() ===
          "high"
    ).length;

  const progress =
    calculateProjectProgress(projectTasks);

  const lastActivity =
    projectActivity.length > 0
      ? projectActivity[projectActivity.length - 1]
          .created_at
      : null;

  const daysSinceActivity =
    getDaysSince(lastActivity);

  const signals = [];

  /*
  COMPLETED PROJECT
  */

  if (
    totalTasks > 0 &&
    completedTasks === totalTasks
  ) {
    signals.push({
      type: "positive",
      code: "PROJECT_COMPLETED",
      message: "All linked project tasks are completed.",
    });

    return {
      projectId: project.id,
      projectName: project.name,
      description: project.description || "",
      tech: project.tech || "",
      progress,
      status: "Completed",
      health: "COMPLETED",
      metrics: {
        totalTasks,
        completedTasks,
        activeTasks,
        highPriorityActiveTasks,
        daysSinceActivity,
      },
      signals,
      lastActivity,
    };
  }

  /*
  ACTIVITY SIGNALS
  */

  if (daysSinceActivity === null) {
    signals.push({
      type: "warning",
      code: "NO_ACTIVITY",
      message: "No recent project activity has been recorded.",
    });
  } else if (
    daysSinceActivity <= RECENT_ACTIVITY_DAYS
  ) {
    signals.push({
      type: "positive",
      code: "RECENT_ACTIVITY",
      message: "Project has recent activity.",
    });
  } else {
    signals.push({
      type: "warning",
      code: "NO_RECENT_ACTIVITY",
      message: `No project activity has been recorded in the last ${daysSinceActivity} days.`,
    });
  }

  /*
  TASK SIGNALS
  */

  if (totalTasks === 0) {
    signals.push({
      type: "warning",
      code: "NO_TASKS",
      message: "Project has no linked tasks.",
    });
  } else if (completedTasks > 0) {
    signals.push({
      type: "positive",
      code: "TASKS_PROGRESSING",
      message: "Project has completed tasks.",
    });
  } else {
    signals.push({
      type: "warning",
      code: "NO_COMPLETED_TASKS",
      message: "Project has no completed tasks yet.",
    });
  }

  if (highPriorityActiveTasks > 0) {
    signals.push({
      type: "warning",
      code: "HIGH_PRIORITY_TASKS",
      message: `${highPriorityActiveTasks} high-priority task(s) remain incomplete.`,
    });
  }

  /*
  DETERMINE HEALTH
  */

  let health = "ACTIVE";

  if (
    daysSinceActivity !== null &&
    daysSinceActivity > RECENT_ACTIVITY_DAYS
  ) {
    health = "STALLED";
  }

  if (
    health !== "STALLED" &&
    highPriorityActiveTasks > 0
  ) {
    health = "AT_RISK";
  }

  if (
    daysSinceActivity === null &&
    totalTasks === 0
  ) {
    health = "NEW";
  }

  return {
    projectId: project.id,
    projectName: project.name,
    description: project.description || "",
    tech: project.tech || "",
    progress,
    status: project.status || "In Progress",
    health,
    metrics: {
      totalTasks,
      completedTasks,
      activeTasks,
      highPriorityActiveTasks,
      daysSinceActivity,
    },
    signals,
    lastActivity,
  };
}

/*
=========================================
BUILD PROJECT HEALTH
=========================================

Accepts already-fetched backend data.

No Supabase queries are performed here.
=========================================
*/

export function buildProjectHealth({
  projects = [],
  tasks = [],
  events = [],
}) {
  if (
    !Array.isArray(projects) ||
    !Array.isArray(tasks) ||
    !Array.isArray(events)
  ) {
    throw new Error(
      "Projects, tasks and events must be arrays."
    );
  }

  return projects.map((project) => {
    const projectTasks = tasks.filter(
      (task) => task.project_id === project.id
    );

    const projectActivity = events
      .filter((event) => {
        if (
          event.entity_type === "project" &&
          event.entity_id === project.id
        ) {
          return true;
        }

        if (event.entity_type === "task") {
          const linkedTask = projectTasks.find(
            (task) => task.id === event.entity_id
          );

          return (
            linkedTask?.project_id === project.id ||
            event.metadata?.projectId === project.id
          );
        }

        return false;
      })
      .filter((event) => {
        const timestamp = new Date(event.created_at);
        return !Number.isNaN(timestamp.getTime());
      })
      .sort(
        (a, b) =>
          new Date(a.created_at) -
          new Date(b.created_at)
      );

    return analyzeProject({
      project,
      projectTasks,
      projectActivity,
    });
  });
}
