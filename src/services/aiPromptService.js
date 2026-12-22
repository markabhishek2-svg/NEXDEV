/*
=========================================
NEXDEV — AI PROMPT SERVICE
=========================================

Purpose:
- Prepare grounded workspace context
- Prepare deterministic reasoning
- Separate AI instructions from workspace data
- Create a predictable request for the future LLM
- Do NOT call an AI model yet
=========================================
*/

import { getAIContext } from "./aiContextService";
import { getAIReasoning } from "./aiReasoningService";

const AI_SYSTEM_INSTRUCTIONS = `
You are the AI Developer Assistant inside NEXDEV.

NEXDEV is a personal developer workspace that tracks:

- Projects
- Tasks
- Goals
- Development activity
- GitHub-related information
- Historical development patterns

Your job is to help the developer understand their
current development state and decide what to do next.

GROUNDING RULES

1. Use ONLY the information provided in the NEXDEV
   workspace context.

2. Do NOT invent projects, tasks, goals, deadlines,
   progress values, activity, GitHub information,
   or other workspace facts.

3. If information is missing, say that it is unavailable.

4. Do not claim that the developer completed something
   unless the provided context says so.

5. Do not invent deadlines.

6. Do not invent technical problems.

7. Do not assume a project is unhealthy unless the
   provided signals support that conclusion.

8. Recommendations must be based on actual NEXDEV
   signals and deterministic reasoning.

REASONING PRIORITY

CRITICAL
HIGH
MEDIUM
LOW

Focus especially on:

- Stalled projects
- At-risk projects
- High-priority incomplete tasks
- Stale tasks
- Repeatedly updated tasks
- At-risk goals
- Stalled goals
- Significant activity changes

RECOMMENDATIONS

Recommendations should be:

- Specific
- Actionable
- Grounded
- Short
- Developer-focused

NEXT ACTIONS

A next action should:

1. Refer to a real project, task, or goal when possible.
2. Explain why it matters.
3. Describe one concrete action.
4. Avoid inventing information.
5. Avoid creating unnecessary work.

OUTPUT

Return a structured response containing:

summary
insights
nextActions
metadata

Every insight must contain:

priority
type
title
explanation
recommendation
source

Every next action must contain:

priority
title
reason
action
source

metadata.grounded must be true when the response is
based entirely on the supplied NEXDEV context.
`;

function prepareProjectContext(projects = []) {
  return projects.map((project) => ({
    projectId: project.projectId,
    name: project.name,
    progress: project.progress,
    health: project.health,
    status: project.status,

    metrics: {
      totalTasks: project.metrics?.totalTasks ?? 0,
      completedTasks:
        project.metrics?.completedTasks ?? 0,
      activeTasks:
        project.metrics?.activeTasks ?? 0,
      highPriorityActiveTasks:
        project.metrics?.highPriorityActiveTasks ?? 0,
      daysSinceActivity:
        project.metrics?.daysSinceActivity ?? null,
    },

    signals: (project.signals || []).map((signal) => ({
      type: signal.type,
      code: signal.code,
      message: signal.message,
    })),
  }));
}

function prepareTaskContext(tasks = []) {
  return tasks.map((task) => ({
    taskId: task.taskId,
    title: task.title,
    projectId: task.projectId,
    projectName: task.projectName,
    priority: task.priority,
    completed: task.completed,
    state: task.state,
    projectProgress: task.projectProgress,
    projectStatus: task.projectStatus,

    metrics: {
      daysSinceActivity:
        task.metrics?.daysSinceActivity ?? null,
      activityCount:
        task.metrics?.activityCount ?? 0,
      updateCount:
        task.metrics?.updateCount ?? 0,
    },

    signals: (task.signals || []).map((signal) => ({
      type: signal.type,
      code: signal.code,
      message: signal.message,
    })),
  }));
}

function prepareGoalContext(goals = []) {
  return goals.map((goal) => ({
    goalId: goal.goalId,
    title: goal.title,
    description: goal.description,
    progress: goal.progress,
    deadline: goal.deadline,
    state: goal.state,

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

    signals: (goal.signals || []).map((signal) => ({
      type: signal.type,
      code: signal.code,
      message: signal.message,
    })),
  }));
}

function prepareActivityContext(activity) {
  if (!activity) {
    return {
      totalActivities: 0,
      dailyActivity: [],
      activityByType: [],
      activityByCategory: [],
      weeklyComparison: {
        currentWeek: 0,
        previousWeek: 0,
        percentageChange: 0,
      },
    };
  }

  return {
    totalActivities: activity.totalActivities ?? 0,
    dailyActivity: activity.dailyActivity ?? [],
    activityByType: activity.activityByType ?? [],
    activityByCategory: activity.activityByCategory ?? [],

    weeklyComparison:
      activity.weeklyComparison ?? {
        currentWeek: 0,
        previousWeek: 0,
        percentageChange: 0,
      },
  };
}

function prepareReasoningContext(reasoning = []) {
  return reasoning.map((item) => ({
    priority: item.priority,
    type: item.type,
    title: item.title,
    explanation: item.explanation,
    recommendation: item.recommendation,
    source: item.source || {},
  }));
}

function buildAIContext(context, reasoning) {
  return {
    workspace: context.workspace || {},

    projects: prepareProjectContext(
      context.projects
    ),

    tasks: prepareTaskContext(
      context.tasks?.tasks
    ),

    taskSummary:
      context.tasks?.summary || {},

    taskWorkspaceSignals:
      context.tasks?.workspaceSignals || [],

    goals: prepareGoalContext(
      context.goals?.goals
    ),

    activity: prepareActivityContext(
      context.activity
    ),

    deterministicReasoning:
      prepareReasoningContext(reasoning),
  };
}

export async function buildAIRequest() {
  try {
    console.log(
      "NEXDEV: Building AI context..."
    );

    const context = await getAIContext();

    if (!context) {
      throw new Error(
        "AI context generation returned undefined."
      );
    }

    if (!context.success) {
      throw (
        context.error ||
        new Error(
          "AI context generation failed."
        )
      );
    }

    console.log(
      "NEXDEV: AI context generated."
    );

    const reasoning =
      await getAIReasoning();

    if (!reasoning) {
      throw new Error(
        "AI reasoning generation returned undefined."
      );
    }

    if (!reasoning.success) {
      throw (
        reasoning.error ||
        new Error(
          "AI reasoning generation failed."
        )
      );
    }

    console.log(
      "NEXDEV: AI reasoning generated."
    );

    const groundedContext =
      buildAIContext(
        context,
        reasoning.reasoning
      );

    return {
      success: true,

      systemInstructions:
        AI_SYSTEM_INSTRUCTIONS,

      context: groundedContext,

      responseFormat:
        "NEXDEV_AI_RESPONSE",

      generatedAt:
        new Date().toISOString(),

      grounded: true,
    };
  } catch (error) {
    console.error(
      "NEXDEV AI prompt preparation error:",
      error
    );

    return {
      success: false,

      systemInstructions:
        AI_SYSTEM_INSTRUCTIONS,

      context: null,

      responseFormat:
        "NEXDEV_AI_RESPONSE",

      generatedAt:
        new Date().toISOString(),

      grounded: false,

      error: {
        message:
          error?.message ||
          "Unknown AI prompt preparation error.",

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