
/*
=======================================
NEXDEV — AI RESPONSE CONTRACT
=======================================

Responsibilities:
- Enforce allowed priorities and insight types.
- Normalize provider responses.
- Validate insight and action structures.
- Restrict source fields to known workspace fields.
- Keep metadata controlled by the backend.

Grounding verification will be handled separately.
*/

export const AI_PRIORITIES = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
];

export const AI_INSIGHT_TYPES = [
  "PROJECT_STALLED",
  "PROJECT_AT_RISK",
  "PROJECT_NO_TASKS",
  "HIGH_PRIORITY_TASK",
  "STALE_TASK",
  "TASK_REPEATEDLY_UPDATED",
  "HIGH_PRIORITY_BACKLOG",
  "ACTIVE_TASK_BACKLOG",
  "STALE_TASK_BACKLOG",
  "REPEATED_TASK_UPDATES",
  "GOAL_STALLED",
  "GOAL_AT_RISK",
  "TASK_PROGRESS",
  "NEXT_ACTION",
  "WORKSPACE_SUMMARY",
];

/*
=======================================
ALLOWED SOURCE FIELDS
=======================================
*/

const SOURCE_STRING_FIELDS = [
  "projectId",
  "projectName",
  "taskId",
  "goalId",
  "health",
  "priority",
  "deadline",
];

const SOURCE_NUMBER_FIELDS = [
  "progress",
  "daysSinceActivity",
  "updateCount",
  "highPriorityPending",
  "pendingTasks",
  "staleTasks",
  "repeatedUpdateTasks",
  "completedTasks",
  "totalTasks",
];

const ALLOWED_SOURCE_FIELDS = [
  ...SOURCE_STRING_FIELDS,
  ...SOURCE_NUMBER_FIELDS,
];

/*
=======================================
HELPERS
=======================================
*/

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function requireString(value, fieldName) {
  if (
    typeof value !== "string" ||
    value.trim().length === 0
  ) {
    throw new Error(
      `Invalid AI response: ${fieldName} must be a non-empty string.`
    );
  }

  return value.trim();
}

function requirePriority(value) {
  const priority = String(value || "").toUpperCase();

  if (!AI_PRIORITIES.includes(priority)) {
    throw new Error(
      `Invalid AI response priority: ${value}`
    );
  }

  return priority;
}

function requireInsightType(value) {
  const type = String(value || "").toUpperCase();

  if (!AI_INSIGHT_TYPES.includes(type)) {
    throw new Error(
      `Invalid AI insight type: ${value}`
    );
  }

  return type;
}

/*
=======================================
NORMALIZE SOURCE
=======================================
*/

function normalizeSource(source) {
  if (source === undefined || source === null) {
    return {};
  }

  if (!isObject(source)) {
    throw new Error(
      "Invalid AI response: source must be an object."
    );
  }

  const normalizedSource = {};

  for (const [key, value] of Object.entries(source)) {
    if (!ALLOWED_SOURCE_FIELDS.includes(key)) {
      throw new Error(
        `Invalid AI response: unsupported source field "${key}".`
      );
    }

    if (value === null) {
      normalizedSource[key] = null;
      continue;
    }

    if (
      SOURCE_STRING_FIELDS.includes(key) &&
      typeof value !== "string"
    ) {
      throw new Error(
        `Invalid AI response: source.${key} must be a string or null.`
      );
    }

    if (
      SOURCE_NUMBER_FIELDS.includes(key) &&
      (typeof value !== "number" || !Number.isFinite(value))
    ) {
      throw new Error(
        `Invalid AI response: source.${key} must be a finite number or null.`
      );
    }

    normalizedSource[key] = value;
  }

  return normalizedSource;
}

/*
=======================================
EMPTY RESPONSE
=======================================
*/

export function createEmptyAIResponse() {
  return {
    success: true,

    summary: {
      headline: "",
      overview: "",
    },

    insights: [],

    nextActions: [],

    metadata: {
      generatedAt: new Date().toISOString(),
      grounded: false,
    },
  };
}

/*
=======================================
CREATE AI INSIGHT
=======================================
*/

export function createAIInsight(insight) {
  if (!isObject(insight)) {
    throw new Error(
      "Invalid AI insight: expected an object."
    );
  }

  return {
    priority: requirePriority(insight.priority),

    type: requireInsightType(insight.type),

    title: requireString(
      insight.title,
      "insight.title"
    ),

    explanation: requireString(
      insight.explanation,
      "insight.explanation"
    ),

    recommendation: requireString(
      insight.recommendation,
      "insight.recommendation"
    ),

    source: normalizeSource(insight.source),
  };
}

/*
=======================================
CREATE NEXT ACTION
=======================================
*/

export function createAINextAction(action) {
  if (!isObject(action)) {
    throw new Error(
      "Invalid AI next action: expected an object."
    );
  }

  return {
    priority: requirePriority(action.priority),

    title: requireString(
      action.title,
      "nextAction.title"
    ),

    reason: requireString(
      action.reason,
      "nextAction.reason"
    ),

    action: requireString(
      action.action,
      "nextAction.action"
    ),

    source: normalizeSource(action.source),
  };
}

/*
=======================================
NORMALIZE AI RESPONSE
=======================================
*/

export function normalizeAIResponse(response) {
  if (!isObject(response)) {
    throw new Error(
      "Invalid AI response: expected an object."
    );
  }

  if (!isObject(response.summary)) {
    throw new Error(
      "Invalid AI response: summary must be an object."
    );
  }

  if (!Array.isArray(response.insights)) {
    throw new Error(
      "Invalid AI response: insights must be an array."
    );
  }

  if (!Array.isArray(response.nextActions)) {
    throw new Error(
      "Invalid AI response: nextActions must be an array."
    );
  }

  return {
    success: true,

    summary: {
      headline: requireString(
        response.summary.headline,
        "summary.headline"
      ),

      overview: requireString(
        response.summary.overview,
        "summary.overview"
      ),
    },

    insights: response.insights.map(createAIInsight),

    nextActions: response.nextActions.map(
      createAINextAction
    ),

    metadata: {
      generatedAt: new Date().toISOString(),

      // Only the backend may establish grounding.
      grounded: false,
    },
  };
}

/*
=======================================
VALIDATE AI RESPONSE
=======================================
*/

export function validateAIResponse(response) {
  const errors = [];

  if (!isObject(response)) {
    return {
      valid: false,
      errors: ["Response must be an object."],
    };
  }

  if (!isObject(response.summary)) {
    errors.push("summary must be an object.");
  } else {
    for (const field of ["headline", "overview"]) {
      if (
        typeof response.summary[field] !== "string" ||
        !response.summary[field].trim()
      ) {
        errors.push(
          `summary.${field} must be a non-empty string.`
        );
      }
    }
  }

  if (!Array.isArray(response.insights)) {
    errors.push("insights must be an array.");
  } else {
    response.insights.forEach((insight, index) => {
      if (!isObject(insight)) {
        errors.push(
          `insights[${index}] must be an object.`
        );
        return;
      }

      if (
        !AI_PRIORITIES.includes(
          String(insight.priority || "").toUpperCase()
        )
      ) {
        errors.push(
          `insights[${index}] has an invalid priority.`
        );
      }

      if (
        !AI_INSIGHT_TYPES.includes(
          String(insight.type || "").toUpperCase()
        )
      ) {
        errors.push(
          `insights[${index}] has an invalid type.`
        );
      }

      for (const field of [
        "title",
        "explanation",
        "recommendation",
      ]) {
        if (
          typeof insight[field] !== "string" ||
          !insight[field].trim()
        ) {
          errors.push(
            `insights[${index}].${field} must be a non-empty string.`
          );
        }
      }

      if (
        insight.source !== undefined &&
        insight.source !== null &&
        !isObject(insight.source)
      ) {
        errors.push(
          `insights[${index}].source must be an object.`
        );
      }
    });
  }

  if (!Array.isArray(response.nextActions)) {
    errors.push("nextActions must be an array.");
  } else {
    response.nextActions.forEach((action, index) => {
      if (!isObject(action)) {
        errors.push(
          `nextActions[${index}] must be an object.`
        );
        return;
      }

      if (
        !AI_PRIORITIES.includes(
          String(action.priority || "").toUpperCase()
        )
      ) {
        errors.push(
          `nextActions[${index}] has an invalid priority.`
        );
      }

      for (const field of ["title", "reason", "action"]) {
        if (
          typeof action[field] !== "string" ||
          !action[field].trim()
        ) {
          errors.push(
            `nextActions[${index}].${field} must be a non-empty string.`
          );
        }
      }

      if (
        action.source !== undefined &&
        action.source !== null &&
        !isObject(action.source)
      ) {
        errors.push(
          `nextActions[${index}].source must be an object.`
        );
      }
    });
  }

  if (!isObject(response.metadata)) {
    errors.push("metadata must be an object.");
  } else {
    if (
      typeof response.metadata.generatedAt !== "string" ||
      !response.metadata.generatedAt.trim()
    ) {
      errors.push("metadata.generatedAt must be a string.");
    }

    if (typeof response.metadata.grounded !== "boolean") {
      errors.push("metadata.grounded must be a boolean.");
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
