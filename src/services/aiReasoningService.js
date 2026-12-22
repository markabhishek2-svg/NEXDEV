
import { getAIContext } from "./aiContextService";

/*
=========================================
NEXDEV — AI REASONING SERVICE
=========================================

Purpose:
- Convert structured NEXDEV context into
  explainable developer recommendations.
- No LLM/API call.
- Deterministic and predictable.

Pipeline:

AI Context
   ↓
Signal prioritization
   ↓
Reasoning
   ↓
Recommendations
   ↓
AI-ready reasoning output
*/

const PRIORITY = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

/*
=========================================
CREATE REASONING ITEM
=========================================
*/

function createReasoningItem({
  priority,
  type,
  title,
  explanation,
  recommendation,
  source,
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
=========================================
PROJECT REASONING
=========================================
*/

function analyzeProjects(projects = []) {
  const reasoning = [];

  for (const project of projects) {
    if (project.health === "STALLED") {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "PROJECT_STALLED",
          title: `${project.name} appears stalled`,
          explanation:
            project.signals?.find(
              (signal) =>
                signal.code === "NO_RECENT_ACTIVITY"
            )?.message ||
            "The project has not had recent activity.",
          recommendation:
            `Resume work on ${project.name} and complete or update one active task.`,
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
          title: `${project.name} needs attention`,
          explanation:
            project.signals?.find(
              (signal) =>
                signal.code === "HIGH_PRIORITY_TASKS"
            )?.message ||
            "The project contains unresolved risk signals.",
          recommendation:
            `Prioritize the high-priority work in ${project.name} before starting unrelated work.`,
          source: {
            projectId: project.projectId,
            health: project.health,
            progress: project.progress,
          },
        })
      );
    }

    if (project.metrics?.totalTasks === 0) {
      reasoning.push(
        createReasoningItem({
          priority: "MEDIUM",
          type: "PROJECT_NO_TASKS",
          title: `${project.name} has no linked tasks`,
          explanation:
            "The project currently has no tasks connected to it.",
          recommendation:
            `Break ${project.name} into concrete tasks so progress can be tracked.`,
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
=========================================
TASK REASONING
=========================================
*/

function analyzeTasks(tasks = []) {
  const reasoning = [];

  for (const task of tasks) {
    if (
      !task.completed &&
      String(task.priority).toLowerCase() === "high"
    ) {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "HIGH_PRIORITY_TASK",
          title: `High-priority task: ${task.title}`,
          explanation:
            "This task is marked high priority and is still incomplete.",
          recommendation:
            `Focus on "${task.title}" before taking on additional lower-priority work.`,
          source: {
            taskId: task.taskId,
            projectId: task.projectId,
            projectName: task.projectName,
            priority: task.priority,
          },
        })
      );
    }

    if (
      !task.completed &&
      task.state === "STALE"
    ) {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "STALE_TASK",
          title: `Task needs attention: ${task.title}`,
          explanation:
            task.signals?.find(
              (signal) =>
                signal.code === "NO_RECENT_ACTIVITY"
            )?.message ||
            "This task has not received recent activity.",
          recommendation:
            `Either make progress on "${task.title}" or explicitly reprioritize it.`,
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

    if (
      !task.completed &&
      Number(task.metrics?.updateCount) >= 3
    ) {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "TASK_REPEATEDLY_UPDATED",
          title: `Task may be blocked: ${task.title}`,
          explanation:
            `This task has been updated ${task.metrics.updateCount} times without being completed.`,
          recommendation:
            `Investigate what is blocking "${task.title}" before continuing to update it.`,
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
=========================================
GOAL REASONING
=========================================
*/

function analyzeGoals(goals = []) {
  const reasoning = [];

  for (const goal of goals) {
    if (goal.state === "STALLED") {
      reasoning.push(
        createReasoningItem({
          priority: "HIGH",
          type: "GOAL_STALLED",
          title: `Goal has stalled: ${goal.title}`,
          explanation:
            goal.signals?.find(
              (signal) =>
                signal.code === "NO_RECENT_ACTIVITY"
            )?.message ||
            "This goal has not received recent activity.",
          recommendation:
            `Take one concrete action toward "${goal.title}" to restart momentum.`,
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
          title: `Goal is at risk: ${goal.title}`,
          explanation:
            goal.signals?.find(
              (signal) => signal.code === "LOW_PROGRESS"
            )?.message ||
            "The goal has low progress.",
          recommendation:
            `Define the next measurable step for "${goal.title}" and work on it before adding new goals.`,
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
=========================================
WORKSPACE REASONING
=========================================
*/

function analyzeWorkspace(context) {
  const reasoning = [];

  const taskSummary = context.tasks?.summary || {};

  if (taskSummary.highPriorityPending > 0) {
    reasoning.push(
      createReasoningItem({
        priority: "HIGH",
        type: "HIGH_PRIORITY_BACKLOG",
        title: "High-priority work is waiting",
        explanation:
          `${taskSummary.highPriorityPending} high-priority task(s) remain incomplete.`,
        recommendation:
          "Resolve the highest-priority pending task before starting unrelated work.",
        source: {
          highPriorityPending:
            taskSummary.highPriorityPending,
        },
      })
    );
  }

  if (taskSummary.pendingTasks >= 3) {
    reasoning.push(
      createReasoningItem({
        priority: "MEDIUM",
        type: "ACTIVE_TASK_BACKLOG",
        title: "Your active task list is growing",
        explanation:
          `There are currently ${taskSummary.pendingTasks} incomplete tasks.`,
        recommendation:
          "Finish existing work before creating additional tasks.",
        source: {
          pendingTasks: taskSummary.pendingTasks,
        },
      })
    );
  }

  if (taskSummary.staleTasks > 0) {
    reasoning.push(
      createReasoningItem({
        priority: "HIGH",
        type: "STALE_TASK_BACKLOG",
        title: "Some tasks have gone stale",
        explanation:
          `${taskSummary.staleTasks} pending task(s) have not received recent activity.`,
        recommendation:
          "Review stale tasks and either resume, reprioritize, or remove them.",
        source: {
          staleTasks: taskSummary.staleTasks,
        },
      })
    );
  }

  if (taskSummary.repeatedUpdateTasks > 0) {
    reasoning.push(
      createReasoningItem({
        priority: "HIGH",
        type: "REPEATED_TASK_UPDATES",
        title: "Some tasks may be blocked",
        explanation:
          `${taskSummary.repeatedUpdateTasks} task(s) have been repeatedly updated without completion.`,
        recommendation:
          "Investigate blockers instead of continuing to update the same tasks.",
        source: {
          repeatedUpdateTasks:
            taskSummary.repeatedUpdateTasks,
        },
      })
    );
  }

  return reasoning;
}

/*
=========================================
POSITIVE REASONING
=========================================
*/

function analyzePositiveSignals(context) {
  const reasoning = [];

  const completedTasks =
    context.tasks?.summary?.completedTasks || 0;

  const totalTasks =
    context.tasks?.summary?.totalTasks || 0;

  if (completedTasks > 0) {
    reasoning.push(
      createReasoningItem({
        priority: "LOW",
        type: "TASK_PROGRESS",
        title: "Work is moving forward",
        explanation:
          `${completedTasks} task(s) have been completed.`,
        recommendation:
          "Maintain the current momentum and continue prioritizing the most important work.",
        source: {
          completedTasks,
          totalTasks,
        },
      })
    );
  }

  return reasoning;
}

/*
=========================================
SORT REASONING
=========================================
*/

function sortReasoning(items) {
  return [...items].sort((a, b) => {
    const priorityA = PRIORITY[a.priority] ?? 0;
    const priorityB = PRIORITY[b.priority] ?? 0;

    return priorityB - priorityA;
  });
}

/*
=========================================
GENERATE REASONING
=========================================
*/

function generateReasoning(context) {
  const reasoning = [
    ...analyzeProjects(context.projects || []),
    ...analyzeTasks(context.tasks?.tasks || []),
    ...analyzeGoals(context.goals?.goals || []),
    ...analyzeWorkspace(context),
    ...analyzePositiveSignals(context),
  ];

  return sortReasoning(reasoning);
}

/*
=========================================
GET AI REASONING
=========================================

Accepts an existing context to avoid
fetching the same workspace data twice.

Can still be called without an argument
for standalone testing.
=========================================
*/

export async function getAIReasoning(providedContext = null) {
  try {
    const context =
      providedContext || await getAIContext();

    if (!context) {
      throw new Error(
        "getAIContext() returned undefined."
      );
    }

    if (!context.success) {
      throw new Error(
        context.error?.message ||
        "AI context generation failed."
      );
    }

    const reasoning = generateReasoning(context);

    return {
      success: true,

      generatedAt: new Date().toISOString(),

      reasoning,

      summary: {
        totalInsights: reasoning.length,

        criticalPriority: reasoning.filter(
          (item) => item.priority === "CRITICAL"
        ).length,

        highPriority: reasoning.filter(
          (item) => item.priority === "HIGH"
        ).length,

        mediumPriority: reasoning.filter(
          (item) => item.priority === "MEDIUM"
        ).length,

        lowPriority: reasoning.filter(
          (item) => item.priority === "LOW"
        ).length,
      },

      context,
    };
  } catch (error) {
    console.error("AI reasoning error:", error);

    return {
      success: false,

      generatedAt: new Date().toISOString(),

      reasoning: [],

      summary: {
        totalInsights: 0,
        criticalPriority: 0,
        highPriority: 0,
        mediumPriority: 0,
        lowPriority: 0,
      },

      context: null,

      error: {
        message:
          error?.message ||
          "Unknown AI reasoning error",

        name:
          error?.name ||
          "Error",

        code:
          error?.code ||
          null,

        details:
          error?.details ||
          null,

        hint:
          error?.hint ||
          null,
      },
    };
  }
}
