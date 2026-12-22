
const PRIORITY = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

/*
=======================================
REASONING ITEM
=======================================
*/

function createReasoningItem({
  priority,
  type,
  title,
  explanation,
  recommendation,
  source = {},
}) {
  return {
    priority,
    type,
    title,
    explanation,
    recommendation,
    source,
  };
}

/*
=======================================
PROJECT REASONING
=======================================
*/

function analyzeProjects(projects = []) {
  const reasoning = [];

  for (const project of projects) {
    if (project.health === "STALLED") {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "PROJECT_STALLED",
          title: `${project.projectName} appears stalled`,
          explanation:
            "This project has had no recent activity.",
          recommendation:
            "Resume the project by selecting and completing one active task.",
          source: {
            projectId: project.projectId,
            health: project.health,
            progress: project.progress,
          },
        })
      );
    }

    if (project.health === "AT_RISK") {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "PROJECT_AT_RISK",
          title: `${project.projectName} needs attention`,
          explanation:
            "This project contains high-priority work that needs attention.",
          recommendation:
            "Review the high-priority tasks and focus on the most important one.",
          source: {
            projectId: project.projectId,
            health: project.health,
            progress: project.progress,
          },
        })
      );
    }

    if (
      project.metrics?.totalTasks === 0 &&
      project.health !== "COMPLETED"
    ) {
      reasoning.push(
        createReasoningItem({
          priority: "MEDIUM",
          type: "PROJECT_NO_TASKS",
          title: `${project.projectName} has no tasks`,
          explanation:
            "There are no tasks associated with this project.",
          recommendation:
            "Break the project into smaller, concrete tasks.",
          source: {
            projectId: project.projectId,
            progress: project.progress,
            health: project.health,
          },
        })
      );
    }
  }

  return reasoning;
}

/*
=======================================
TASK REASONING
=======================================
*/

function analyzeTasks(tasks = []) {
  const reasoning = [];

  for (const task of tasks) {
    if (task.completed) continue;

    if (task.priority?.toLowerCase() === "high") {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "HIGH_PRIORITY_TASK",
          title: `${task.title} is a high-priority task`,
          explanation:
            "This task is marked as high priority and remains incomplete.",
          recommendation:
            "Consider prioritizing this task in your next work session.",
          source: {
            taskId: task.taskId,
            projectId: task.projectId,
            projectName: task.projectName,
            priority: task.priority,
          },
        })
      );
    }

    if (task.state === "STALE") {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "STALE_TASK",
          title: `${task.title} has become stale`,
          explanation:
            "This task has not received recent activity.",
          recommendation:
            "Resume the task or review whether it is still relevant.",
          source: {
            taskId: task.taskId,
            projectId: task.projectId,
            projectName: task.projectName,
            daysSinceActivity:
              task.metrics?.daysSinceActivity,
          },
        })
      );
    }

    if (task.metrics?.updateCount >= 3) {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "TASK_REPEATEDLY_UPDATED",
          title: `${task.title} has been updated repeatedly`,
          explanation:
            "This task has received several updates, which may indicate that it needs review.",
          recommendation:
            "Review the task requirements and clarify its next concrete step.",
          source: {
            taskId: task.taskId,
            projectId: task.projectId,
            projectName: task.projectName,
            updateCount: task.metrics.updateCount,
          },
        })
      );
    }
  }

  return reasoning;
}

/*
=======================================
GOAL REASONING
=======================================
*/

function analyzeGoals(goals = []) {
  const reasoning = [];

  for (const goal of goals) {
    if (goal.state === "STALLED") {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "GOAL_STALLED",
          title: `${goal.title} appears stalled`,
          explanation:
            "This goal has not received recent activity.",
          recommendation:
            "Choose one small, measurable action to restart progress.",
          source: {
            goalId: goal.goalId,
            progress: goal.progress,
            daysSinceActivity:
              goal.metrics?.daysSinceActivity,
          },
        })
      );
    }

    if (goal.state === "AT_RISK") {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "GOAL_AT_RISK",
          title: `${goal.title} needs attention`,
          explanation:
            "Recorded progress on this goal is below the expected threshold.",
          recommendation:
            "Define the next measurable milestone and work toward it.",
          source: {
            goalId: goal.goalId,
            progress: goal.progress,
            deadline: goal.deadline,
          },
        })
      );
    }
  }

  return reasoning;
}

/*
=======================================
WORKSPACE REASONING
=======================================
*/

function analyzeWorkspace(context) {
  const reasoning = [];

  const summary = context.tasks?.summary || {};

  if (summary.highPriorityPending > 0) {
    reasoning.push(
      createReasoningItem({
        priority: "HIGH",
        type: "HIGH_PRIORITY_BACKLOG",
        title: "High-priority tasks are pending",
        explanation:
          `${summary.highPriorityPending} high-priority task(s) remain incomplete.`,
        recommendation:
          "Review your pending high-priority tasks and choose the most important one.",
        source: {
          highPriorityPending: summary.highPriorityPending,
        },
      })
    );
  }

  if (summary.pendingTasks >= 3) {
    reasoning.push(
      createReasoningItem({
        priority: "MEDIUM",
        type: "ACTIVE_TASK_BACKLOG",
        title: "Your workspace has several pending tasks",
        explanation:
          `${summary.pendingTasks} tasks remain incomplete.`,
        recommendation:
          "Reduce the backlog by completing tasks before adding unnecessary new work.",
        source: {
          pendingTasks: summary.pendingTasks,
        },
      })
    );
  }

  if (summary.staleTasks > 0) {
    reasoning.push(
      createReasoningItem({
        priority: "HIGH",
        type: "STALE_TASK_BACKLOG",
        title: "Some tasks have become stale",
        explanation:
          `${summary.staleTasks} pending task(s) have no recent activity.`,
        recommendation:
          "Review stale tasks and either resume or remove tasks that are no longer relevant.",
        source: {
          staleTasks: summary.staleTasks,
        },
      })
    );
  }

  if (summary.repeatedUpdateTasks > 0) {
    reasoning.push(
      createReasoningItem({
        priority: "HIGH",
        type: "REPEATED_TASK_UPDATES",
        title: "Some tasks are being updated repeatedly",
        explanation:
          `${summary.repeatedUpdateTasks} task(s) have received repeated updates.`,
        recommendation:
          "Review these tasks to identify unclear requirements or blockers.",
        source: {
          repeatedUpdateTasks: summary.repeatedUpdateTasks,
        },
      })
    );
  }

  return reasoning;
}

/*
=======================================
POSITIVE SIGNALS
=======================================
*/

function analyzePositiveSignals(context) {
  const reasoning = [];

  const summary = context.tasks?.summary || {};

  if (summary.completedTasks > 0) {
    reasoning.push(
      createReasoningItem({
        priority: "LOW",
        type: "TASK_PROGRESS",
        title: "You are making progress",
        explanation:
          `${summary.completedTasks} of ${summary.totalTasks} tasks have been completed.`,
        recommendation:
          "Maintain your progress by continuing with the next meaningful task.",
        source: {
          completedTasks: summary.completedTasks,
          totalTasks: summary.totalTasks,
        },
      })
    );
  }

  return reasoning;
}

/*
=======================================
SORT REASONING
=======================================
*/

function sortReasoning(items = []) {
  return [...items].sort(
    (a, b) =>
      PRIORITY[b.priority] - PRIORITY[a.priority]
  );
}

/*
=======================================
GENERATE REASONING
=======================================
*/

export function generateReasoning(context) {
  if (!context || !context.success) {
    throw new Error(
      "Valid AI context is required for reasoning."
    );
  }

  const projects = context.projects || [];
  const tasks = context.tasks?.tasks || [];
  const goals = context.goals?.goals || [];

  const reasoning = [
    ...analyzeProjects(projects),
    ...analyzeTasks(tasks),
    ...analyzeGoals(goals),
    ...analyzeWorkspace(context),
    ...analyzePositiveSignals(context),
  ];

  return sortReasoning(reasoning);
}

/*
=======================================
GET AI REASONING
=======================================
*/

export function getAIReasoning(context) {
  try {
    if (!context || !context.success) {
      throw new Error(
        "AI context is missing or invalid."
      );
    }

    const reasoning = generateReasoning(context);

    return {
      success: true,
      generatedAt: context.generatedAt,
      reasoning,
      summary: {
        totalInsights: reasoning.length,
        critical: reasoning.filter(
          (item) => item.priority === "CRITICAL"
        ).length,
        high: reasoning.filter(
          (item) => item.priority === "HIGH"
        ).length,
        medium: reasoning.filter(
          (item) => item.priority === "MEDIUM"
        ).length,
        low: reasoning.filter(
          (item) => item.priority === "LOW"
        ).length,
      },
    };
  } catch (error) {
    console.error(
      "NEXDEV AI Reasoning Error:",
      error?.message || error
    );

    return {
      success: false,
      error:
        error?.message || "Failed to generate AI reasoning.",
    };
  }
}

