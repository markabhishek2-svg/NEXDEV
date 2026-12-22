import { supabase } from "../auth/supabase";

/*
=========================================
NEXDEV — GOAL SIGNAL SERVICE
=========================================

Purpose:
- Analyze goal progress
- Analyze goal activity
- Detect stalled goals
- Detect low-progress goals
- Detect completed goals
- Produce explainable goal signals

Goal progress is currently manual.

Future architecture can evolve toward:

Goal
 ↓
Milestones
 ↓
Tasks
 ↓
Automatic goal progress
*/

const RECENT_ACTIVITY_DAYS = 7;

const LOW_PROGRESS_THRESHOLD = 25;

/*
=========================================
DAYS SINCE ACTIVITY
=========================================
*/

function getDaysSince(timestamp) {
  if (!timestamp) {
    return null;
  }

  const now = new Date();
  const date = new Date(timestamp);

  const difference =
    now.getTime() - date.getTime();

  return Math.floor(
    difference /
      (1000 * 60 * 60 * 24)
  );
}

/*
=========================================
ANALYZE GOAL
=========================================
*/

function analyzeGoalSignals({
  goal,
  goalActivity,
}) {
  /*
  =======================================
  NORMALIZE PROGRESS
  =======================================
  */

  const progress = Math.min(
    Math.max(
      Number(goal.progress || 0),
      0
    ),
    100
  );

  /*
  =======================================
  LAST ACTIVITY
  =======================================
  */

  const lastActivity =
    goalActivity.length > 0
      ? goalActivity[
          goalActivity.length - 1
        ].created_at
      : null;

  const daysSinceActivity =
    getDaysSince(lastActivity);

  /*
  =======================================
  ACTIVITY COUNTS
  =======================================
  */

  const updateCount =
    goalActivity.filter(
      (event) =>
        event.event_type ===
        "GOAL_UPDATED"
    ).length;

  const completionCount =
    goalActivity.filter(
      (event) =>
        event.event_type ===
        "GOAL_COMPLETED"
    ).length;

  /*
  =======================================
  SIGNALS
  =======================================
  */

  const signals = [];

  /*
  =======================================
  COMPLETED
  =======================================
  */

  if (progress >= 100) {
    signals.push({
      type: "positive",

      code: "GOAL_COMPLETED",

      message:
        "Goal has reached 100% progress.",
    });

    return {
      state: "COMPLETED",

      signals,

      metrics: {
        progress,

        daysSinceActivity,

        activityCount:
          goalActivity.length,

        updateCount,

        completionCount,
      },

      lastActivity,
    };
  }

  /*
  =======================================
  ACTIVITY SIGNAL
  =======================================
  */

  if (daysSinceActivity === null) {
    signals.push({
      type: "warning",

      code: "NO_ACTIVITY",

      message:
        "No activity has been recorded for this goal yet.",
    });
  } else if (
    daysSinceActivity <=
    RECENT_ACTIVITY_DAYS
  ) {
    signals.push({
      type: "positive",

      code: "RECENT_ACTIVITY",

      message:
        "Goal has recent development activity.",
    });
  } else {
    signals.push({
      type: "warning",

      code: "NO_RECENT_ACTIVITY",

      message:
        `No goal activity has been recorded in the last ${daysSinceActivity} days.`,
    });
  }

  /*
  =======================================
  PROGRESS SIGNAL
  =======================================
  */

  if (progress === 0) {
    signals.push({
      type: "warning",

      code: "NO_PROGRESS",

      message:
        "Goal has not started yet.",
    });
  } else if (
    progress > 0 &&
    progress < LOW_PROGRESS_THRESHOLD
  ) {
    signals.push({
      type: "warning",

      code: "LOW_PROGRESS",

      message:
        `Goal progress is still below ${LOW_PROGRESS_THRESHOLD}%.`,
    });
  } else if (progress >= 75) {
    signals.push({
      type: "positive",

      code: "NEAR_COMPLETION",

      message:
        "Goal is close to completion.",
    });
  } else {
    signals.push({
      type: "positive",

      code: "PROGRESS_MADE",

      message:
        "Goal has measurable progress.",
    });
  }

  /*
  =======================================
  DETERMINE STATE
  =======================================
  */

  let state = "ACTIVE";

  /*
  STALLED
  */

  if (
    daysSinceActivity !== null &&
    daysSinceActivity >
      RECENT_ACTIVITY_DAYS
  ) {
    state = "STALLED";
  }

  /*
  NEW
  */

  if (
    daysSinceActivity === null &&
    progress === 0
  ) {
    state = "NEW";
  }

  /*
  AT RISK
  */

  if (
    state !== "STALLED" &&
    progress > 0 &&
    progress < LOW_PROGRESS_THRESHOLD
  ) {
    state = "AT_RISK";
  }

  /*
  =======================================
  RETURN ANALYSIS
  =======================================
  */

  return {
    state,

    signals,

    metrics: {
      progress,

      daysSinceActivity,

      activityCount:
        goalActivity.length,

      updateCount,

      completionCount,
    },

    lastActivity,
  };
}

/*
=========================================
GET GOAL SIGNALS
=========================================
*/

export async function getGoalSignals() {
  try {
    /*
    =======================================
    CURRENT USER
    =======================================
    */

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      throw userError;
    }

    if (!user) {
      throw new Error(
        "User is not authenticated."
      );
    }

    /*
    =======================================
    GOALS
    =======================================
    */

    const {
      data: goals,
      error: goalsError,
    } = await supabase
      .from("goals")
      .select(
        "id, title, description, progress, deadline, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", {
        ascending: false,
      });

    if (goalsError) {
      throw goalsError;
    }

    /*
    =======================================
    GOAL ACTIVITY
    =======================================
    */

    const {
      data: activityEvents,
      error: activityError,
    } = await supabase
      .from("activity_events")
      .select(
        "id, event_type, entity_type, entity_id, metadata, created_at"
      )
      .eq("user_id", user.id)
      .eq("entity_type", "goal")
      .order("created_at", {
        ascending: true,
      });

    if (activityError) {
      throw activityError;
    }

    /*
    =======================================
    BUILD GOAL SIGNALS
    =======================================
    */

    const goalSignals =
      (goals || []).map((goal) => {
        /*
        -----------------------------------
        FIND ACTIVITY FOR THIS GOAL
        -----------------------------------
        */

        const goalActivity =
          (activityEvents || []).filter(
            (event) =>
              event.entity_id === goal.id
          );

        /*
        -----------------------------------
        ANALYZE GOAL
        -----------------------------------
        */

        const analysis =
          analyzeGoalSignals({
            goal,
            goalActivity,
          });

        /*
        -----------------------------------
        RETURN GOAL INTELLIGENCE
        -----------------------------------
        */

        return {
          goalId:
            goal.id,

          goalTitle:
            goal.title,

          description:
            goal.description,

          progress:
            Number(
              goal.progress || 0
            ),

          deadline:
            goal.deadline,

          createdAt:
            goal.created_at,

          ...analysis,
        };
      });

    /*
    =======================================
    IMPORTANT FINAL RETURN
    =======================================
    */

    return {
      success: true,

      goals: goalSignals,
    };
  } catch (error) {
    /*
    =======================================
    ERROR HANDLING
    =======================================
    */

    console.error(
      "Goal signals error:",
      error
    );

    return {
      success: false,

      goals: [],

      error,
    };
  }
}