
const RECENT_ACTIVITY_DAYS = 7;
const LOW_PROGRESS_THRESHOLD = 25;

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
GOAL ANALYSIS
=======================================
*/

function analyzeGoal(goal, goalActivity) {
  const rawProgress = Number(goal.progress || 0);

  const progress = Math.min(
    100,
    Math.max(0, rawProgress)
  );

  const lastActivity = getLatestActivity(goalActivity);

  const daysSinceActivity = lastActivity
    ? getDaysSince(lastActivity.created_at)
    : getDaysSince(goal.created_at);

  const activityCount = goalActivity.length;

  const updateCount = goalActivity.filter(
    (event) => event.event_type === "GOAL_UPDATED"
  ).length;

  const completionCount = goalActivity.filter(
    (event) => event.event_type === "GOAL_COMPLETED"
  ).length;

  const signals = [];

  /*
  =======================================
  COMPLETED GOAL
  =======================================
  */

  if (progress >= 100) {
    signals.push({
      type: "positive",
      code: "GOAL_COMPLETED",
      message: "Goal has reached 100% progress.",
    });

    return {
      state: "COMPLETED",
      metrics: {
        progress,
        daysSinceActivity,
        activityCount,
        updateCount,
        completionCount,
      },
      signals,
      lastActivity,
    };
  }

  /*
  =======================================
  ACTIVITY SIGNALS
  =======================================
  */

  if (!lastActivity) {
    signals.push({
      type: "warning",
      code: "NO_ACTIVITY",
      message: "No activity has been recorded for this goal.",
    });
  } else if (daysSinceActivity <= RECENT_ACTIVITY_DAYS) {
    signals.push({
      type: "positive",
      code: "RECENT_ACTIVITY",
      message: "This goal has recent activity.",
    });
  } else {
    signals.push({
      type: "warning",
      code: "NO_RECENT_ACTIVITY",
      message: "This goal has no recent activity.",
    });
  }

  /*
  =======================================
  PROGRESS SIGNALS
  =======================================
  */

  if (progress === 0) {
    signals.push({
      type: "warning",
      code: "NO_PROGRESS",
      message: "No progress has been recorded for this goal.",
    });
  } else if (progress < LOW_PROGRESS_THRESHOLD) {
    signals.push({
      type: "warning",
      code: "LOW_PROGRESS",
      message: "This goal has low recorded progress.",
    });
  } else if (progress >= 75) {
    signals.push({
      type: "positive",
      code: "NEAR_COMPLETION",
      message: "This goal is close to completion.",
    });
  } else {
    signals.push({
      type: "positive",
      code: "PROGRESS_MADE",
      message: "Progress has been made on this goal.",
    });
  }

  /*
  =======================================
  GOAL STATE
  =======================================
  */

  let state = "ACTIVE";

  if (
    daysSinceActivity !== null &&
    daysSinceActivity > RECENT_ACTIVITY_DAYS
  ) {
    state = "STALLED";
  }

  if (!lastActivity && progress === 0) {
    state = "NEW";
  }

  if (
    state !== "STALLED" &&
    progress > 0 &&
    progress < LOW_PROGRESS_THRESHOLD
  ) {
    state = "AT_RISK";
  }

  return {
    state,
    metrics: {
      progress,
      daysSinceActivity,
      activityCount,
      updateCount,
      completionCount,
    },
    signals,
    lastActivity,
  };
}

/*
=======================================
BUILD GOAL SIGNALS
=======================================
*/

export function buildGoalSignals({
  goals = [],
  events = [],
} = {}) {
  if (
    !Array.isArray(goals) ||
    !Array.isArray(events)
  ) {
    throw new Error("Invalid goal signal input.");
  }

  const enrichedGoals = goals.map((goal) => {
    const goalActivity = events.filter(
      (event) =>
        event.entity_type === "goal" &&
        event.entity_id === goal.id
    );

    const analysis = analyzeGoal(goal, goalActivity);

    return {
      goalId: goal.id,
      title: goal.title,
      description: goal.description || "",
      progress: Number(goal.progress || 0),
      deadline: goal.deadline || null,
      createdAt: goal.created_at,
      state: analysis.state,
      metrics: analysis.metrics,
      signals: analysis.signals,
      lastActivity: analysis.lastActivity,
    };
  });

  return {
    success: true,
    goals: enrichedGoals,
  };
}

