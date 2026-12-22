
import { getHistoricalAnalytics } from "../analyticsService.js";

import { buildProjectHealth } from "./projectHealthService.js";
import { buildTaskSignals } from "./taskSignalService.js";
import { buildGoalSignals } from "./goalSignalService.js";

/*
=======================================
DEVELOPER INSIGHTS
=======================================
*/

function buildDeveloperInsights({
  projects,
  tasks,
  goals,
  activity,
}) {
  const insights = [];

  for (const project of projects) {
    if (project.health === "STALLED") {
      insights.push({
        type: "warning",
        code: "PROJECT_STALLED",
        message: `${project.projectName} appears stalled.`,
        source: { projectId: project.projectId },
      });
    }

    if (project.health === "AT_RISK") {
      insights.push({
        type: "warning",
        code: "PROJECT_AT_RISK",
        message: `${project.projectName} has high-priority work that needs attention.`,
        source: { projectId: project.projectId },
      });
    }

    if (project.health === "COMPLETED") {
      insights.push({
        type: "positive",
        code: "PROJECT_COMPLETED",
        message: `${project.projectName} has been completed.`,
        source: { projectId: project.projectId },
      });
    }

    if (project.metrics.totalTasks === 0) {
      insights.push({
        type: "info",
        code: "PROJECT_NO_TASKS",
        message: `${project.projectName} has no tasks yet.`,
        source: { projectId: project.projectId },
      });
    }
  }

  for (const task of tasks.tasks) {
    if (
      !task.completed &&
      task.priority.toLowerCase() === "high"
    ) {
      insights.push({
        type: "warning",
        code: "HIGH_PRIORITY_TASK",
        message: `${task.title} is a pending high-priority task.`,
        source: { taskId: task.taskId },
      });
    }

    if (!task.completed && task.state === "STALE") {
      insights.push({
        type: "warning",
        code: "STALE_TASK",
        message: `${task.title} has become stale.`,
        source: { taskId: task.taskId },
      });
    }

    if (
      !task.completed &&
      task.metrics.updateCount >= 3
    ) {
      insights.push({
        type: "warning",
        code: "REPEATED_TASK_UPDATES",
        message: `${task.title} has been updated repeatedly.`,
        source: { taskId: task.taskId },
      });
    }
  }

  for (const goal of goals.goals) {
    if (goal.state === "STALLED") {
      insights.push({
        type: "warning",
        code: "GOAL_STALLED",
        message: `${goal.title} appears stalled.`,
        source: { goalId: goal.goalId },
      });
    }

    if (goal.state === "AT_RISK") {
      insights.push({
        type: "warning",
        code: "GOAL_AT_RISK",
        message: `${goal.title} has low progress.`,
        source: { goalId: goal.goalId },
      });
    }

    if (goal.state === "COMPLETED") {
      insights.push({
        type: "positive",
        code: "GOAL_COMPLETED",
        message: `${goal.title} has been completed.`,
        source: { goalId: goal.goalId },
      });
    }
  }

  if (
    tasks.summary.totalTasks > 0 &&
    tasks.summary.completedTasks === tasks.summary.totalTasks
  ) {
    insights.push({
      type: "positive",
      code: "ALL_TASKS_COMPLETED",
      message: "All workspace tasks have been completed.",
      source: {},
    });
  }

  if (
    activity.weeklyComparison?.weeklyChange !== undefined
  ) {
    const weeklyChange = Number(
      activity.weeklyComparison.weeklyChange
    );

    if (weeklyChange < 0) {
      insights.push({
        type: "warning",
        code: "ACTIVITY_DECLINE",
        message: "Developer activity has declined compared with the previous week.",
        source: {},
      });
    } else if (weeklyChange > 0) {
      insights.push({
        type: "positive",
        code: "ACTIVITY_INCREASE",
        message: "Developer activity has increased compared with the previous week.",
        source: {},
      });
    }
  }

  if (insights.length === 0) {
    insights.push({
      type: "info",
      code: "NO_MAJOR_SIGNALS",
      message: "No major workspace issues were detected.",
      source: {},
    });
  }

  return insights;
}

/*
=======================================
BUILD AI CONTEXT
=======================================
*/

export async function getAIContext({ supabase, userId } = {}) {
  try {
    if (!supabase || !userId) {
      throw new Error(
        "Supabase client and user ID are required."
      );
    }

    /*
    =======================================
    FETCH USER DATA
    =======================================
    */

    const [
      projectsResult,
      tasksResult,
      goalsResult,
      eventsResult,
    ] = await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .eq("user_id", userId),

      supabase
        .from("tasks")
        .select("*")
        .eq("user_id", userId),

      supabase
        .from("goals")
        .select("*")
        .eq("user_id", userId),

      supabase
        .from("activity_events")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
    ]);

    const results = [
      projectsResult,
      tasksResult,
      goalsResult,
      eventsResult,
    ];

    const failedQuery = results.find(
      (result) => result.error
    );

    if (failedQuery) {
      throw failedQuery.error;
    }

    const projectsData = projectsResult.data || [];
    const tasksData = tasksResult.data || [];
    const goalsData = goalsResult.data || [];
    const eventsData = eventsResult.data || [];

    /*
    =======================================
    ANALYZE PROJECTS
    =======================================
    */

    const projectAnalysis = buildProjectHealth({
      projects: projectsData,
      tasks: tasksData,
      events: eventsData,
    });

    /*
    =======================================
    ANALYZE TASKS
    =======================================
    */

    const taskAnalysis = buildTaskSignals({
      tasks: tasksData,
      projects: projectsData,
      events: eventsData,
    });

    /*
    =======================================
    ANALYZE GOALS
    =======================================
    */

    const goalAnalysis = buildGoalSignals({
      goals: goalsData,
      events: eventsData,
    });

    /*
    =======================================
    ANALYTICS
    =======================================
    */

    const analytics = await getHistoricalAnalytics({
      supabase,
      userId,
      events: eventsData,
    });

    if (!analytics.success) {
      throw new Error(
        analytics.error || "Failed to generate historical analytics."
      );
    }

    const activity = {
      totalActivities: analytics.totalActivities,
      dailyActivity: analytics.dailyActivity,
      activityByType: analytics.activityByType,
      activityByCategory: analytics.activityByCategory,
      weeklyComparison: analytics.weeklyComparison,
    };

    /*
    =======================================
    WORKSPACE SUMMARY
    =======================================
    */

    const workspace = {
      totalProjects: projectsData.length,
      totalTasks: taskAnalysis.summary.totalTasks,
      completedTasks: taskAnalysis.summary.completedTasks,
      pendingTasks: taskAnalysis.summary.pendingTasks,
      totalGoals: goalsData.length,
      totalActivities: activity.totalActivities,
    };

    /*
    =======================================
    FINAL CONTEXT
    =======================================
    */

    const context = {
      success: true,

      generatedAt: new Date().toISOString(),

      workspace,

      projects: projectAnalysis,

      tasks: taskAnalysis,

      goals: goalAnalysis,

      activity,

      insights: [],
    };

    context.insights = buildDeveloperInsights({
      projects: context.projects,
      tasks: context.tasks,
      goals: context.goals,
      activity: context.activity,
    });

    return context;
  } catch (error) {
    console.error(
      "NEXDEV AI Context Error:",
      error?.message || error
    );

    return {
      success: false,
      error: error?.message || "Failed to build AI context.",
    };
  }
}
