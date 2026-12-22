import { supabase } from "../auth/supabase";

/*
=========================================
NEXDEV — TASK SIGNAL SERVICE
=========================================

Purpose:
- Analyze developer tasks
- Detect actionable task signals
- Connect tasks to projects
- Track recent task activity
- Produce explainable signals
- Derive project progress from linked tasks

This is NOT a productivity score.
*/

const RECENT_ACTIVITY_DAYS = 7;
const HIGH_ACTIVE_TASK_THRESHOLD = 3;

/* =========================================
   DATE HELPERS
========================================= */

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

/* =========================================
   PROJECT PROGRESS
========================================= */

/*
Project progress is derived from linked tasks.

Example:

2 linked tasks
1 completed
1 incomplete

Progress = 50%
*/

function calculateProjectProgress(
  tasks,
  projectId
) {
  const projectTasks = (
    tasks || []
  ).filter(
    (task) =>
      task.project_id === projectId
  );

  if (projectTasks.length === 0) {
    return 0;
  }

  const completedTasks =
    projectTasks.filter(
      (task) =>
        task.completed === true
    ).length;

  return Math.round(
    (completedTasks /
      projectTasks.length) *
      100
  );
}

/* =========================================
   PROJECT STATUS
========================================= */

function calculateProjectStatus(
  tasks,
  project
) {
  const projectTasks = (
    tasks || []
  ).filter(
    (task) =>
      task.project_id === project.id
  );

  /*
  If every linked task is completed,
  the project is considered completed.
  */

  if (
    projectTasks.length > 0 &&
    projectTasks.every(
      (task) =>
        task.completed === true
    )
  ) {
    return "Completed";
  }

  return (
    project.status ||
    "In Progress"
  );
}

/* =========================================
   TASK ANALYSIS
========================================= */

function analyzeTask({
  task,
  taskActivity,
}) {
  const completed =
    task.completed === true;

  const priority = String(
    task.priority || ""
  ).toLowerCase();

  const lastActivity =
    taskActivity.length > 0
      ? taskActivity[
          taskActivity.length - 1
        ].created_at
      : null;

  const daysSinceActivity =
    getDaysSince(lastActivity);

  const updateCount =
    taskActivity.filter(
      (event) =>
        event.event_type ===
        "TASK_UPDATED"
    ).length;

  const signals = [];

  /* =========================================
     COMPLETED
  ========================================= */

  if (completed) {
    signals.push({
      type: "positive",
      code: "TASK_COMPLETED",
      message:
        "Task has been completed.",
    });

    return {
      state: "COMPLETED",

      signals,

      metrics: {
        daysSinceActivity,
        activityCount:
          taskActivity.length,
        updateCount,
      },

      lastActivity,
    };
  }

  /* =========================================
     PRIORITY
  ========================================= */

  if (priority === "high") {
    signals.push({
      type: "warning",
      code: "HIGH_PRIORITY",
      message:
        "High-priority task is still incomplete.",
    });
  }

  /* =========================================
     ACTIVITY
  ========================================= */

  if (daysSinceActivity === null) {
    signals.push({
      type: "warning",
      code: "NO_ACTIVITY",
      message:
        "No activity has been recorded for this task.",
    });
  } else if (
    daysSinceActivity <=
    RECENT_ACTIVITY_DAYS
  ) {
    signals.push({
      type: "positive",
      code: "RECENT_ACTIVITY",
      message:
        "Task has recent activity.",
    });
  } else {
    signals.push({
      type: "warning",
      code: "NO_RECENT_ACTIVITY",
      message:
        `No activity has been recorded in the last ${daysSinceActivity} days.`,
    });
  }

  /* =========================================
     REPEATED UPDATES
  ========================================= */

  if (updateCount >= 3) {
    signals.push({
      type: "warning",
      code: "REPEATED_UPDATES",
      message:
        `Task has been updated ${updateCount} times without completion.`,
    });
  }

  /* =========================================
     DETERMINE STATE
  ========================================= */

  let state = "ACTIVE";

  if (
    daysSinceActivity !== null &&
    daysSinceActivity >
      RECENT_ACTIVITY_DAYS
  ) {
    state = "STALE";
  }

  if (
    daysSinceActivity === null
  ) {
    state = "NEW";
  }

  if (
    priority === "high" &&
    state !== "STALE"
  ) {
    state = "AT_RISK";
  }

  if (updateCount >= 3) {
    state = "AT_RISK";
  }

  return {
    state,

    signals,

    metrics: {
      daysSinceActivity,
      activityCount:
        taskActivity.length,
      updateCount,
    },

    lastActivity,
  };
}

/* =========================================
   MAIN SERVICE
========================================= */

export async function getTaskSignals() {
  try {
    /* =========================================
       CURRENT USER
    ========================================= */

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

    /* =========================================
       LOAD TASKS
    ========================================= */

    const {
      data: tasks,
      error: tasksError,
    } = await supabase
      .from("tasks")
      .select(
        `
        id,
        title,
        project_id,
        priority,
        completed,
        created_at
        `
      )
      .eq("user_id", user.id)
      .order("created_at", {
        ascending: false,
      });

    if (tasksError) {
      throw tasksError;
    }

    /* =========================================
       LOAD PROJECTS
    ========================================= */

    /*
    IMPORTANT:

    We intentionally DO NOT read
    projects.progress here.

    Project progress is derived from
    linked tasks so that every NEXDEV
    intelligence service uses the same
    source of truth.
    */

    const {
      data: projects,
      error: projectsError,
    } = await supabase
      .from("projects")
      .select(
        "id, name, status"
      )
      .eq("user_id", user.id);

    if (projectsError) {
      throw projectsError;
    }

    /* =========================================
       LOAD TASK ACTIVITY
    ========================================= */

    const {
      data: activityEvents,
      error: activityError,
    } = await supabase
      .from("activity_events")
      .select(
        `
        id,
        event_type,
        entity_type,
        entity_id,
        metadata,
        created_at
        `
      )
      .eq("user_id", user.id)
      .eq("entity_type", "task")
      .order("created_at", {
        ascending: true,
      });

    if (activityError) {
      throw activityError;
    }

    /* =========================================
       PREPARE PROJECT METRICS
    ========================================= */

    const projectProgressMap =
      new Map();

    const projectStatusMap =
      new Map();

    (projects || []).forEach(
      (project) => {
        const progress =
          calculateProjectProgress(
            tasks || [],
            project.id
          );

        const status =
          calculateProjectStatus(
            tasks || [],
            project
          );

        projectProgressMap.set(
          project.id,
          progress
        );

        projectStatusMap.set(
          project.id,
          status
        );
      }
    );

    /* =========================================
       ANALYZE TASKS
    ========================================= */

    const taskSignals = (
      tasks || []
    ).map((task) => {
      const taskActivity =
        (activityEvents || []).filter(
          (event) =>
            event.entity_id === task.id
        );

      const analysis =
        analyzeTask({
          task,
          taskActivity,
        });

      const project =
        (projects || []).find(
          (item) =>
            item.id ===
            task.project_id
        );

      const projectProgress =
        project
          ? projectProgressMap.get(
              project.id
            )
          : null;

      const projectStatus =
        project
          ? projectStatusMap.get(
              project.id
            )
          : null;

      return {
        taskId: task.id,

        taskTitle: task.title,

        projectId:
          task.project_id || null,

        projectName:
          project?.name || null,

        priority:
          task.priority || "Medium",

        completed:
          task.completed === true,

        createdAt:
          task.created_at,

        /*
        Derived from linked tasks.
        This is now consistent with
        Project Health.
        */

        projectProgress,

        projectStatus,

        ...analysis,
      };
    });

    /* =========================================
       WORKSPACE-LEVEL SIGNALS
    ========================================= */

    const pendingTasks =
      taskSignals.filter(
        (task) =>
          !task.completed
      );

    const highPriorityPending =
      pendingTasks.filter(
        (task) =>
          String(task.priority)
            .toLowerCase() ===
          "high"
      );

    const staleTasks =
      pendingTasks.filter(
        (task) =>
          task.state === "STALE"
      );

    const repeatedUpdateTasks =
      pendingTasks.filter(
        (task) =>
          task.metrics
            ?.updateCount >= 3
      );

    const workspaceSignals = [];

    /* =========================================
       HIGH PRIORITY BACKLOG
    ========================================= */

    if (
      highPriorityPending.length > 0
    ) {
      workspaceSignals.push({
        type: "warning",
        code: "HIGH_PRIORITY_BACKLOG",
        message:
          `${highPriorityPending.length} high-priority task${
            highPriorityPending.length === 1
              ? ""
              : "s"
          } remain incomplete.`,
      });
    }

    /* =========================================
       ACTIVE TASK BACKLOG
    ========================================= */

    if (
      pendingTasks.length >=
      HIGH_ACTIVE_TASK_THRESHOLD
    ) {
      workspaceSignals.push({
        type: "warning",
        code: "ACTIVE_TASK_BACKLOG",
        message:
          `You currently have ${pendingTasks.length} active tasks.`,
      });
    }

    /* =========================================
       STALE TASKS
    ========================================= */

    if (staleTasks.length > 0) {
      workspaceSignals.push({
        type: "warning",
        code: "STALE_TASKS",
        message:
          `${staleTasks.length} task${
            staleTasks.length === 1
              ? ""
              : "s"
          } have not had recent activity.`,
      });
    }

    /* =========================================
       REPEATEDLY UPDATED TASKS
    ========================================= */

    if (
      repeatedUpdateTasks.length > 0
    ) {
      workspaceSignals.push({
        type: "warning",
        code: "REPEATEDLY_UPDATED_TASKS",
        message:
          `${repeatedUpdateTasks.length} task${
            repeatedUpdateTasks.length === 1
              ? ""
              : "s"
          } have been repeatedly updated without completion.`,
      });
    }

    /* =========================================
       ALL TASKS COMPLETED
    ========================================= */

    if (
      pendingTasks.length === 0 &&
      taskSignals.length > 0
    ) {
      workspaceSignals.push({
        type: "positive",
        code: "ALL_TASKS_COMPLETED",
        message:
          "All current tasks are completed.",
      });
    }

    /* =========================================
       FINAL RESULT
    ========================================= */

    return {
      success: true,

      tasks: taskSignals,

      summary: {
        totalTasks:
          taskSignals.length,

        completedTasks:
          taskSignals.filter(
            (task) =>
              task.completed
          ).length,

        pendingTasks:
          pendingTasks.length,

        highPriorityPending:
          highPriorityPending.length,

        staleTasks:
          staleTasks.length,

        repeatedUpdateTasks:
          repeatedUpdateTasks.length,
      },

      workspaceSignals,
    };
  } catch (error) {
    console.error(
      "Task signals error:",
      error
    );

    return {
      success: false,

      tasks: [],

      summary: {
        totalTasks: 0,
        completedTasks: 0,
        pendingTasks: 0,
        highPriorityPending: 0,
        staleTasks: 0,
        repeatedUpdateTasks: 0,
      },

      workspaceSignals: [],

      error,
    };
  }
}