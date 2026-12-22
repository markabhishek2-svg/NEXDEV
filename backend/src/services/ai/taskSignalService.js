
const RECENT_ACTIVITY_DAYS = 7;
const HIGH_ACTIVE_TASK_THRESHOLD = 3;

/*
=======================================
DATE HELPERS
=======================================
*/

function getDaysSince(timestamp) {
  if (!timestamp) return null;

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return null;

  return Math.floor(
    (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function getLatestActivity(events = []) {
  if (!events.length) return null;

  return [...events].sort(
    (a, b) =>
      new Date(b.created_at).getTime() -
      new Date(a.created_at).getTime()
  )[0];
}

/*
=======================================
TASK ANALYSIS
=======================================
*/

function analyzeTask(task, taskActivity) {
  const completed = Boolean(task.completed);

  const lastActivity = getLatestActivity(taskActivity);

  const daysSinceActivity = lastActivity
    ? getDaysSince(lastActivity.created_at)
    : getDaysSince(task.created_at);

  const activityCount = taskActivity.length;

  const updateCount = taskActivity.filter(
    (event) => event.event_type === "TASK_UPDATED"
  ).length;

  const signals = [];

  if (completed) {
    signals.push({
      type: "positive",
      code: "TASK_COMPLETED",
      message: "Task has been completed.",
    });

    return {
      state: "COMPLETED",
      metrics: {
        daysSinceActivity,
        activityCount,
        updateCount,
      },
      signals,
      lastActivity,
    };
  }

  if (
    String(task.priority || "").toLowerCase() === "high"
  ) {
    signals.push({
      type: "warning",
      code: "HIGH_PRIORITY",
      message: "This task has high priority.",
    });
  }

  if (!lastActivity) {
    signals.push({
      type: "warning",
      code: "NO_ACTIVITY",
      message: "No activity has been recorded for this task.",
    });
  } else if (daysSinceActivity <= RECENT_ACTIVITY_DAYS) {
    signals.push({
      type: "positive",
      code: "RECENT_ACTIVITY",
      message: "This task has recent activity.",
    });
  } else {
    signals.push({
      type: "warning",
      code: "NO_RECENT_ACTIVITY",
      message: "This task has no recent activity.",
    });
  }

  if (updateCount >= HIGH_ACTIVE_TASK_THRESHOLD) {
    signals.push({
      type: "warning",
      code: "REPEATED_UPDATES",
      message: "This task has been updated repeatedly.",
    });
  }

  let state = "ACTIVE";

  if (
    daysSinceActivity !== null &&
    daysSinceActivity > RECENT_ACTIVITY_DAYS
  ) {
    state = "STALE";
  }

  if (!lastActivity) {
    state = "NEW";
  }

  if (
    String(task.priority || "").toLowerCase() === "high" &&
    state !== "STALE"
  ) {
    state = "AT_RISK";
  }

  if (updateCount >= HIGH_ACTIVE_TASK_THRESHOLD) {
    state = "AT_RISK";
  }

  return {
    state,
    metrics: {
      daysSinceActivity,
      activityCount,
      updateCount,
    },
    signals,
    lastActivity,
  };
}

/*
=======================================
PROJECT PROGRESS
=======================================
*/

function calculateProjectProgress(projectTasks = []) {
  if (!projectTasks.length) return 0;

  const completedTasks = projectTasks.filter(
    (task) => Boolean(task.completed)
  ).length;

  return Math.round(
    (completedTasks / projectTasks.length) * 100
  );
}

/*
=======================================
BUILD TASK SIGNALS
=======================================
*/

export function buildTaskSignals({
  tasks = [],
  projects = [],
  events = [],
} = {}) {
  if (
    !Array.isArray(tasks) ||
    !Array.isArray(projects) ||
    !Array.isArray(events)
  ) {
    throw new Error("Invalid task signal input.");
  }

  const enrichedTasks = tasks.map((task) => {
    const taskActivity = events.filter(
      (event) =>
        event.entity_type === "task" &&
        event.entity_id === task.id
    );

    const project = projects.find(
      (item) => item.id === task.project_id
    );

    const projectTasks = task.project_id
      ? tasks.filter(
          (item) => item.project_id === task.project_id
        )
      : [];

    const projectProgress =
      projectTasks.length > 0
        ? calculateProjectProgress(projectTasks)
        : null;

    const projectStatus =
      projectTasks.length > 0 &&
      projectProgress === 100
        ? "Completed"
        : project?.status || "In Progress";

    const analysis = analyzeTask(task, taskActivity);

    return {
      taskId: task.id,
      title: task.title,
      projectId: task.project_id || null,
      projectName: project?.name || task.project || null,
      priority: task.priority || "Medium",
      completed: Boolean(task.completed),
      createdAt: task.created_at,
      projectProgress,
      projectStatus,
      state: analysis.state,
      metrics: analysis.metrics,
      signals: analysis.signals,
      lastActivity: analysis.lastActivity,
    };
  });

  /*
  =======================================
  SUMMARY
  =======================================
  */

  const totalTasks = enrichedTasks.length;

  const completedTasks = enrichedTasks.filter(
    (task) => task.completed
  ).length;

  const pendingTasks = totalTasks - completedTasks;

  const highPriorityPending = enrichedTasks.filter(
    (task) =>
      !task.completed &&
      String(task.priority).toLowerCase() === "high"
  ).length;

  const staleTasks = enrichedTasks.filter(
    (task) =>
      !task.completed &&
      task.state === "STALE"
  ).length;

  const repeatedUpdateTasks = enrichedTasks.filter(
    (task) =>
      !task.completed &&
      task.metrics.updateCount >= HIGH_ACTIVE_TASK_THRESHOLD
  ).length;

  /*
  =======================================
  WORKSPACE SIGNALS
  =======================================
  */

  const workspaceSignals = [];

  if (highPriorityPending > 0) {
    workspaceSignals.push({
      type: "warning",
      code: "HIGH_PRIORITY_BACKLOG",
      message: `${highPriorityPending} high-priority task(s) are pending.`,
    });
  }

  if (pendingTasks >= HIGH_ACTIVE_TASK_THRESHOLD) {
    workspaceSignals.push({
      type: "warning",
      code: "ACTIVE_TASK_BACKLOG",
      message: `${pendingTasks} tasks are still pending.`,
    });
  }

  if (staleTasks > 0) {
    workspaceSignals.push({
      type: "warning",
      code: "STALE_TASKS",
      message: `${staleTasks} pending task(s) have become stale.`,
    });
  }

  if (repeatedUpdateTasks > 0) {
    workspaceSignals.push({
      type: "warning",
      code: "REPEATEDLY_UPDATED_TASKS",
      message: `${repeatedUpdateTasks} task(s) have been updated repeatedly.`,
    });
  }

  if (totalTasks > 0 && completedTasks === totalTasks) {
    workspaceSignals.push({
      type: "positive",
      code: "ALL_TASKS_COMPLETED",
      message: "All tasks have been completed.",
    });
  }

  return {
    success: true,
    tasks: enrichedTasks,
    summary: {
      totalTasks,
      completedTasks,
      pendingTasks,
      highPriorityPending,
      staleTasks,
      repeatedUpdateTasks,
    },
    workspaceSignals,
  };
}
