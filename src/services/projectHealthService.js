import { supabase } from "../auth/supabase";

/*
=========================================
NEXDEV — PROJECT HEALTH SERVICE
=========================================

Purpose:
- Calculate project progress from tasks
- Analyze project tasks
- Analyze recent activity
- Produce explainable project-health signals

Project progress is derived from:

completed tasks / total tasks × 100

The old projects.progress database field is
kept for compatibility but is NOT used as the
source of truth.

This is NOT a productivity score.
Every health state is based on explicit signals.
*/

const RECENT_ACTIVITY_DAYS = 7;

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
    difference / (1000 * 60 * 60 * 24)
  );
}

/*
=========================================
CALCULATE PROJECT PROGRESS
=========================================

Single source of truth for project progress.

Example:

5 total tasks
3 completed

3 / 5 × 100 = 60%
*/

function calculateProjectProgress(tasks) {
  if (!tasks || tasks.length === 0) {
    return 0;
  }

  const completedTasks = tasks.filter(
    (task) => task.completed === true
  ).length;

  return Math.round(
    (completedTasks / tasks.length) * 100
  );
}

/*
=========================================
PROJECT HEALTH STATE
=========================================
*/

function getHealthState({
  tasks,
  projectActivity,
}) {
  /*
  =========================================
  TASK METRICS
  =========================================
  */

  const totalTasks = tasks.length;

  const completedTasks = tasks.filter(
    (task) => task.completed === true
  ).length;

  const activeTasks = tasks.filter(
    (task) => task.completed !== true
  ).length;

  const highPriorityActiveTasks =
    tasks.filter(
      (task) =>
        task.completed !== true &&
        String(task.priority || "").toLowerCase() ===
          "high"
    ).length;

  /*
  =========================================
  PROJECT PROGRESS
  =========================================
  */

  const progress =
    calculateProjectProgress(tasks);

  /*
  =========================================
  ACTIVITY
  =========================================
  */

  const lastActivity =
    projectActivity.length > 0
      ? projectActivity[
          projectActivity.length - 1
        ].created_at
      : null;

  const daysSinceActivity =
    getDaysSince(lastActivity);

  /*
  =========================================
  SIGNALS
  =========================================
  */

  const signals = [];

  /*
  =========================================
  COMPLETED PROJECT
  =========================================

  A project is completed only when it has
  at least one task and every task is complete.

  This prevents the old manual progress field
  from falsely marking projects as completed.
  */

  if (
    totalTasks > 0 &&
    completedTasks === totalTasks
  ) {
    signals.push({
      type: "positive",
      code: "PROJECT_COMPLETED",
      message:
        "All linked project tasks have been completed.",
    });

    return {
      health: "COMPLETED",

      progress,

      signals,

      metrics: {
        totalTasks,
        completedTasks,
        activeTasks,
        highPriorityActiveTasks,
        daysSinceActivity,
      },

      lastActivity,
    };
  }

  /*
  =========================================
  RECENT ACTIVITY
  =========================================
  */

  if (daysSinceActivity === null) {
    signals.push({
      type: "warning",
      code: "NO_ACTIVITY",
      message:
        "No activity has been recorded yet.",
    });
  } else if (
    daysSinceActivity <= RECENT_ACTIVITY_DAYS
  ) {
    signals.push({
      type: "positive",
      code: "RECENT_ACTIVITY",
      message:
        "Project has recent activity.",
    });
  } else {
    signals.push({
      type: "warning",
      code: "NO_RECENT_ACTIVITY",
      message:
        `No activity in the last ${daysSinceActivity} days.`,
    });
  }

  /*
  =========================================
  TASK PROGRESS
  =========================================
  */

  if (totalTasks === 0) {
    signals.push({
      type: "warning",
      code: "NO_TASKS",
      message:
        "No tasks are linked to this project.",
    });
  } else if (completedTasks > 0) {
    signals.push({
      type: "positive",
      code: "TASKS_PROGRESSING",
      message:
        `${completedTasks} of ${totalTasks} tasks completed.`,
    });
  } else {
    signals.push({
      type: "warning",
      code: "NO_COMPLETED_TASKS",
      message:
        "No linked tasks have been completed yet.",
    });
  }

  /*
  =========================================
  HIGH PRIORITY TASKS
  =========================================
  */

  if (highPriorityActiveTasks > 0) {
    signals.push({
      type: "warning",
      code: "HIGH_PRIORITY_TASKS",
      message:
        `${highPriorityActiveTasks} high-priority task${
          highPriorityActiveTasks === 1
            ? ""
            : "s"
        } still active.`,
    });
  }

  /*
  =========================================
  HEALTH STATE
  =========================================
  */

  let health = "ACTIVE";

  /*
  -----------------------------------------
  STALLED
  -----------------------------------------

  No recent activity for more than 7 days.
  */

  if (
    daysSinceActivity !== null &&
    daysSinceActivity > RECENT_ACTIVITY_DAYS
  ) {
    health = "STALLED";
  }

  /*
  -----------------------------------------
  AT RISK
  -----------------------------------------

  Recent activity exists but unresolved
  high-priority work remains.
  */

  if (
    health !== "STALLED" &&
    highPriorityActiveTasks > 0
  ) {
    health = "AT_RISK";
  }

  /*
  -----------------------------------------
  NEW
  -----------------------------------------

  No tasks and no activity.
  */

  if (
    daysSinceActivity === null &&
    totalTasks === 0
  ) {
    health = "NEW";
  }

  return {
    health,

    progress,

    signals,

    metrics: {
      totalTasks,
      completedTasks,
      activeTasks,
      highPriorityActiveTasks,
      daysSinceActivity,
    },

    lastActivity,
  };
}

/*
=========================================
GET PROJECT HEALTH
=========================================
*/

export async function getProjectHealth() {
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
    PROJECTS
    =======================================

    Notice that projects.progress is no longer
    requested as an analytical source of truth.
    */

    const {
      data: projects,
      error: projectsError,
    } = await supabase
      .from("projects")
      .select(
        "id, name, description, tech, status, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", {
        ascending: false,
      });

    if (projectsError) {
      throw projectsError;
    }

    /*
    =======================================
    TASKS
    =======================================
    */

    const {
      data: tasks,
      error: tasksError,
    } = await supabase
      .from("tasks")
      .select(
        "id, title, project_id, priority, completed, created_at"
      )
      .eq("user_id", user.id);

    if (tasksError) {
      throw tasksError;
    }

    /*
    =======================================
    ACTIVITY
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
      .order("created_at", {
        ascending: true,
      });

    if (activityError) {
      throw activityError;
    }

    /*
    =======================================
    BUILD HEALTH FOR EACH PROJECT
    =======================================
    */

    const projectHealth = (
      projects || []
    ).map((project) => {
      /*
      ---------------------------------------
      PROJECT TASKS
      ---------------------------------------
      */

      const projectTasks =
        (tasks || []).filter(
          (task) =>
            task.project_id === project.id
        );

      /*
      ---------------------------------------
      PROJECT ACTIVITY
      ---------------------------------------
      */

      const projectActivity =
        (activityEvents || []).filter(
          (event) => {
            /*
            Direct project activity
            */

            if (
              event.entity_type ===
                "project" &&
              event.entity_id ===
                project.id
            ) {
              return true;
            }

            /*
            Task activity belonging to
            this project.
            */

            if (
              event.entity_type ===
                "task" &&
              event.metadata?.projectId ===
                project.id
            ) {
              return true;
            }

            return false;
          }
        );

      /*
      ---------------------------------------
      CALCULATE HEALTH
      ---------------------------------------
      */

      const health = getHealthState({
        tasks: projectTasks,
        projectActivity,
      });

      /*
      ---------------------------------------
      RETURN PROJECT INTELLIGENCE
      ---------------------------------------
      */

      return {
        projectId: project.id,

        projectName: project.name,

        description:
          project.description,

        tech: project.tech,

        /*
        IMPORTANT:
        This is now calculated from tasks.
        */

        progress:
          health.progress,

        status:
          health.health === "COMPLETED"
            ? "Completed"
            : project.status,

        ...health,
      };
    });

    return {
      success: true,
      projects: projectHealth,
    };
  } catch (error) {
    console.error(
      "Project health error:",
      error
    );

    return {
      success: false,
      projects: [],
      error,
    };
  }
}