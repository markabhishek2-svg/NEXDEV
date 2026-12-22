import { getHistoricalAnalytics } from "./analyticsService";
import { getProjectHealth } from "./projectHealthService";
import { getTaskSignals } from "./taskSignalService";
import { getGoalSignals } from "./goalSignalService";

/*
=========================================
NEXDEV — AI CONTEXT SERVICE
=========================================
*/

function buildProjectContext(projects) {
  return (projects || []).map((project) => ({
    projectId: project.projectId,
    name: project.projectName,
    progress: project.progress ?? 0,
    health: project.health || null,
    status: project.status || null,

    metrics: {
      totalTasks:
        project.metrics?.totalTasks ?? 0,

      completedTasks:
        project.metrics?.completedTasks ?? 0,

      activeTasks:
        project.metrics?.activeTasks ?? 0,

      highPriorityActiveTasks:
        project.metrics?.highPriorityActiveTasks ?? 0,

      daysSinceActivity:
        project.metrics?.daysSinceActivity ?? null,
    },

    signals: project.signals || [],

    lastActivity:
      project.lastActivity || null,
  }));
}

function buildTaskContext(taskResult) {
  const tasks = taskResult?.tasks || [];

  return {
    tasks: tasks.map((task) => ({
      taskId: task.taskId,

      title: task.taskTitle,

      projectId:
        task.projectId || null,

      projectName:
        task.projectName || null,

      priority:
        task.priority || "Medium",

      completed:
        task.completed === true,

      state:
        task.state || null,

      projectProgress:
        task.projectProgress ?? null,

      projectStatus:
        task.projectStatus || null,

      metrics: {
        daysSinceActivity:
          task.metrics?.daysSinceActivity ?? null,

        activityCount:
          task.metrics?.activityCount ?? 0,

        updateCount:
          task.metrics?.updateCount ?? 0,
      },

      signals:
        task.signals || [],

      lastActivity:
        task.lastActivity || null,
    })),

    summary: {
      totalTasks:
        taskResult?.summary?.totalTasks ?? 0,

      completedTasks:
        taskResult?.summary?.completedTasks ?? 0,

      pendingTasks:
        taskResult?.summary?.pendingTasks ?? 0,

      highPriorityPending:
        taskResult?.summary?.highPriorityPending ?? 0,

      staleTasks:
        taskResult?.summary?.staleTasks ?? 0,

      repeatedUpdateTasks:
        taskResult?.summary?.repeatedUpdateTasks ?? 0,
    },

    workspaceSignals:
      taskResult?.workspaceSignals || [],
  };
}

function buildGoalContext(goalResult) {
  const goals = goalResult?.goals || [];

  return {
    goals: goals.map((goal) => ({
      goalId: goal.goalId,

      title: goal.goalTitle,

      description:
        goal.description || null,

      progress:
        goal.progress ?? 0,

      deadline:
        goal.deadline || null,

      state:
        goal.state || null,

      metrics: {
        daysSinceActivity:
          goal.metrics?.daysSinceActivity ?? null,

        activityCount:
          goal.metrics?.activityCount ?? 0,

        updateCount:
          goal.metrics?.updateCount ?? 0,

        completionCount:
          goal.metrics?.completionCount ?? 0,
      },

      signals:
        goal.signals || [],

      lastActivity:
        goal.lastActivity || null,
    })),
  };
}

function buildActivityContext(
  historicalAnalytics
) {
  return {
    totalActivities:
      historicalAnalytics?.totalActivities ?? 0,

    dailyActivity:
      historicalAnalytics?.dailyActivity || [],

    activityByType:
      historicalAnalytics?.activityByType || [],

    activityByCategory:
      historicalAnalytics?.activityByCategory || [],

    weeklyComparison:
      historicalAnalytics?.weeklyComparison || {
        currentWeek: 0,
        previousWeek: 0,
        percentageChange: 0,
      },
  };
}

function buildDeveloperInsights({
  projects,
  tasks,
  goals,
  activity,
}) {
  const insights = [];

  const stalledProjects =
    projects.filter(
      (project) =>
        project.health === "STALLED"
    );

  const atRiskProjects =
    projects.filter(
      (project) =>
        project.health === "AT_RISK"
    );

  const completedProjects =
    projects.filter(
      (project) =>
        project.health === "COMPLETED"
    );

  const highPriorityTasks =
    tasks.tasks.filter(
      (task) =>
        !task.completed &&
        String(task.priority).toLowerCase() ===
          "high"
    );

  const staleTasks =
    tasks.tasks.filter(
      (task) =>
        !task.completed &&
        task.state === "STALE"
    );

  const repeatedUpdateTasks =
    tasks.tasks.filter(
      (task) =>
        !task.completed &&
        (task.metrics?.updateCount || 0) >= 3
    );

  const stalledGoals =
    goals.goals.filter(
      (goal) =>
        goal.state === "STALLED"
    );

  const atRiskGoals =
    goals.goals.filter(
      (goal) =>
        goal.state === "AT_RISK"
    );

  const completedGoals =
    goals.goals.filter(
      (goal) =>
        goal.state === "COMPLETED"
    );

  stalledProjects.forEach(
    (project) => {
      insights.push({
        type: "warning",
        category: "project",
        code: "PROJECT_STALLED",

        message:
          `${project.name} appears stalled with no recent activity.`,

        projectId:
          project.projectId,
      });
    }
  );

  atRiskProjects.forEach(
    (project) => {
      insights.push({
        type: "warning",
        category: "project",
        code: "PROJECT_AT_RISK",

        message:
          `${project.name} has unresolved high-priority work.`,

        projectId:
          project.projectId,
      });
    }
  );

  highPriorityTasks.forEach(
    (task) => {
      insights.push({
        type: "warning",
        category: "task",
        code: "HIGH_PRIORITY_TASK",

        message:
          `${task.title} is high priority and still incomplete.`,

        taskId:
          task.taskId,

        projectId:
          task.projectId,
      });
    }
  );

  staleTasks.forEach(
    (task) => {
      insights.push({
        type: "warning",
        category: "task",
        code: "STALE_TASK",

        message:
          `${task.title} has not had recent activity.`,

        taskId:
          task.taskId,

        projectId:
          task.projectId,
      });
    }
  );

  repeatedUpdateTasks.forEach(
    (task) => {
      insights.push({
        type: "warning",
        category: "task",
        code: "REPEATED_TASK_UPDATES",

        message:
          `${task.title} has been repeatedly updated without completion.`,

        taskId:
          task.taskId,

        projectId:
          task.projectId,
      });
    }
  );

  stalledGoals.forEach(
    (goal) => {
      insights.push({
        type: "warning",
        category: "goal",
        code: "GOAL_STALLED",

        message:
          `${goal.title} has no recent activity.`,

        goalId:
          goal.goalId,
      });
    }
  );

  atRiskGoals.forEach(
    (goal) => {
      insights.push({
        type: "warning",
        category: "goal",
        code: "GOAL_AT_RISK",

        message:
          `${goal.title} has low progress and needs attention.`,

        goalId:
          goal.goalId,
      });
    }
  );

  if (completedProjects.length > 0) {
    insights.push({
      type: "positive",
      category: "project",
      code: "PROJECTS_COMPLETED",

      message:
        `${completedProjects.length} project${
          completedProjects.length === 1
            ? ""
            : "s"
        } have been completed.`,
    });
  }

  if (completedGoals.length > 0) {
    insights.push({
      type: "positive",
      category: "goal",
      code: "GOALS_COMPLETED",

      message:
        `${completedGoals.length} goal${
          completedGoals.length === 1
            ? ""
            : "s"
        } have been completed.`,
    });
  }

  const weeklyChange =
    activity.weeklyComparison
      ?.percentageChange ?? 0;

  if (weeklyChange < 0) {
    insights.push({
      type: "warning",
      category: "activity",
      code: "ACTIVITY_DECLINING",

      message:
        `Development activity is ${Math.abs(
          weeklyChange
        )}% lower than the previous 7-day period.`,
    });
  }

  if (weeklyChange > 0) {
    insights.push({
      type: "positive",
      category: "activity",
      code: "ACTIVITY_INCREASING",

      message:
        `Development activity is ${weeklyChange}% higher than the previous 7-day period.`,
    });
  }

  if (
    tasks.summary.pendingTasks === 0 &&
    tasks.summary.totalTasks > 0
  ) {
    insights.push({
      type: "positive",
      category: "workspace",
      code: "ALL_TASKS_COMPLETED",

      message:
        "All current tasks have been completed.",
    });
  }

  if (insights.length === 0) {
    insights.push({
      type: "neutral",
      category: "workspace",
      code: "NO_MAJOR_SIGNALS",

      message:
        "No major development risks have been detected.",
    });
  }

  return insights;
}

/*
=========================================
GET AI CONTEXT
=========================================
*/

export async function getAIContext() {
  try {
    /*
    =======================================
    RUN SERVICES INDIVIDUALLY
    =======================================

    We intentionally do NOT use Promise.all
    here during debugging.

    This lets us identify exactly which
    intelligence service is failing.
    */

    const historicalAnalytics =
      await getHistoricalAnalytics();

    console.log(
      "AI Context — Historical Analytics:",
      historicalAnalytics
    );

    if (!historicalAnalytics) {
      throw new Error(
        "getHistoricalAnalytics() returned undefined."
      );
    }

    if (!historicalAnalytics.success) {
      throw (
        historicalAnalytics.error ||
        new Error(
          "Historical analytics failed."
        )
      );
    }

    /*
    =======================================
    PROJECT HEALTH
    =======================================
    */

    const projectHealth =
      await getProjectHealth();

    console.log(
      "AI Context — Project Health:",
      projectHealth
    );

    if (!projectHealth) {
      throw new Error(
        "getProjectHealth() returned undefined."
      );
    }

    if (!projectHealth.success) {
      throw (
        projectHealth.error ||
        new Error(
          "Project health analysis failed."
        )
      );
    }

    /*
    =======================================
    TASK SIGNALS
    =======================================
    */

    const taskSignals =
      await getTaskSignals();

    console.log(
      "AI Context — Task Signals:",
      taskSignals
    );

    if (!taskSignals) {
      throw new Error(
        "getTaskSignals() returned undefined."
      );
    }

    if (!taskSignals.success) {
      throw (
        taskSignals.error ||
        new Error(
          "Task signal analysis failed."
        )
      );
    }

    /*
    =======================================
    GOAL SIGNALS
    =======================================
    */

    const goalSignals =
      await getGoalSignals();

    console.log(
      "AI Context — Goal Signals:",
      goalSignals
    );

    if (!goalSignals) {
      throw new Error(
        "getGoalSignals() returned undefined."
      );
    }

    if (!goalSignals.success) {
      throw (
        goalSignals.error ||
        new Error(
          "Goal signal analysis failed."
        )
      );
    }

    /*
    =======================================
    BUILD CONTEXT
    =======================================
    */

    const projects =
      buildProjectContext(
        projectHealth.projects
      );

    const tasks =
      buildTaskContext(
        taskSignals
      );

    const goals =
      buildGoalContext(
        goalSignals
      );

    const activity =
      buildActivityContext(
        historicalAnalytics
      );

    /*
    =======================================
    BUILD INSIGHTS
    =======================================
    */

    const insights =
      buildDeveloperInsights({
        projects,
        tasks,
        goals,
        activity,
      });

    /*
    =======================================
    FINAL CONTEXT
    =======================================
    */

    return {
      success: true,

      generatedAt:
        new Date().toISOString(),

      workspace: {
        projectCount:
          projects.length,

        taskCount:
          tasks.summary.totalTasks,

        pendingTaskCount:
          tasks.summary.pendingTasks,

        goalCount:
          goals.goals.length,

        activityCount:
          activity.totalActivities,
      },

      projects,

      tasks,

      goals,

      activity,

      insights,
    };
  } catch (error) {
    console.error(
      "AI context error:",
      error
    );

    return {
      success: false,

      generatedAt:
        new Date().toISOString(),

      workspace: {
        projectCount: 0,
        taskCount: 0,
        pendingTaskCount: 0,
        goalCount: 0,
        activityCount: 0,
      },

      projects: [],

      tasks: {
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
      },

      goals: {
        goals: [],
      },

      activity: {
        totalActivities: 0,

        dailyActivity: [],

        activityByType: [],

        activityByCategory: [],

        weeklyComparison: {
          currentWeek: 0,
          previousWeek: 0,
          percentageChange: 0,
        },
      },

      insights: [],

      error: {
        message:
          error?.message ||
          "Unknown AI context error",

        name:
          error?.name ||
          "UnknownError",

        details:
          error?.details ||
          null,

        hint:
          error?.hint ||
          null,

        code:
          error?.code ||
          null,
      },
    };
  }
}