
/*
=========================================
NEXDEV — AI RESPONSE CONTRACT
=========================================

Purpose:
- Define the structure expected from AI.
- Keep responses predictable.
- Reject malformed model output.
- Normalize valid responses.
- Preserve source references.
- Keep grounding metadata under backend control.

The AI should reason about the developer
workspace, not invent workspace facts.

Metadata such as generatedAt and grounded
is controlled by NEXDEV, not Gemini.
*/

/*
=========================================
ALLOWED PRIORITIES
=========================================
*/

export const AI_PRIORITIES = [
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
];

/*
=========================================
ALLOWED INSIGHT TYPES
=========================================
*/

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
=========================================
HELPER — OBJECT VALIDATION
=========================================
*/

function isObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

/*
=========================================
HELPER — REQUIRED STRING
=========================================
*/

function requireString(value, fieldName) {
  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    throw new Error(
      `${fieldName} must be a non-empty string.`
    );
  }

  return value.trim();
}

/*
=========================================
HELPER — PRIORITY VALIDATION
=========================================
*/

function requirePriority(priority) {
  if (!AI_PRIORITIES.includes(priority)) {
    throw new Error(
      `Invalid AI priority: ${priority}`
    );
  }

  return priority;
}

/*
=========================================
HELPER — SOURCE VALIDATION
=========================================
*/

function normalizeSource(source) {
  if (source === undefined || source === null) {
    return {};
  }

  if (!isObject(source)) {
    throw new Error(
      "AI source must be an object."
    );
  }

  return source;
}

/*
=========================================
CREATE EMPTY RESPONSE
=========================================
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
=========================================
CREATE INSIGHT
=========================================
*/

export function createAIInsight({
  priority,
  type,
  title,
  explanation,
  recommendation,
  source,
}) {
  if (!AI_INSIGHT_TYPES.includes(type)) {
    throw new Error(
      `Invalid AI insight type: ${type}`
    );
  }

  return {
    priority: requirePriority(priority),

    type,

    title: requireString(title, "Insight title"),

    explanation: requireString(
      explanation,
      "Insight explanation"
    ),

    recommendation: requireString(
      recommendation,
      "Insight recommendation"
    ),

    source: normalizeSource(source),
  };
}

/*
=========================================
CREATE NEXT ACTION
=========================================
*/

export function createAINextAction({
  priority,
  title,
  reason,
  action,
  source,
}) {
  return {
    priority: requirePriority(priority),

    title: requireString(
      title,
      "Next action title"
    ),

    reason: requireString(
      reason,
      "Next action reason"
    ),

    action: requireString(
      action,
      "Next action description"
    ),

    source: normalizeSource(source),
  };
}

/*
=========================================
NORMALIZE AI RESPONSE
=========================================

Gemini supplies:
- summary
- insights
- nextActions

NEXDEV supplies:
- success
- generatedAt
- grounded

The model cannot decide whether its
own output is grounded.
=========================================
*/

export function normalizeAIResponse(response) {
  if (!isObject(response)) {
    throw new Error(
      "AI response must be a valid object."
    );
  }

  if (!isObject(response.summary)) {
    throw new Error(
      "AI response must contain a valid summary object."
    );
  }

  if (!Array.isArray(response.insights)) {
    throw new Error(
      "AI response must contain an insights array."
    );
  }

  if (!Array.isArray(response.nextActions)) {
    throw new Error(
      "AI response must contain a nextActions array."
    );
  }

  const summary = {
    headline: requireString(
      response.summary.headline,
      "Summary headline"
    ),

    overview: requireString(
      response.summary.overview,
      "Summary overview"
    ),
  };

  const insights = response.insights.map(
    (insight, index) => {
      if (!isObject(insight)) {
        throw new Error(
          `Insight at index ${index} must be an object.`
        );
      }

      return createAIInsight(insight);
    }
  );

  const nextActions = response.nextActions.map(
    (action, index) => {
      if (!isObject(action)) {
        throw new Error(
          `Next action at index ${index} must be an object.`
        );
      }

      return createAINextAction(action);
    }
  );

  return {
    success: true,

    summary,

    insights,

    nextActions,

    metadata: {
      generatedAt: new Date().toISOString(),

      grounded: false,
    },
  };
}

/*
=========================================
VALIDATE AI RESPONSE
=========================================
*/

export function validateAIResponse(response) {
  const errors = [];

  if (!isObject(response)) {
    return {
      valid: false,
      errors: [
        "AI response must be an object.",
      ],
    };
  }

  /*
  ---------------------------------------
  SUMMARY VALIDATION
  ---------------------------------------
  */

  if (!isObject(response.summary)) {
    errors.push(
      "AI response must contain a summary object."
    );
  } else {
    if (
      typeof response.summary.headline !== "string" ||
      !response.summary.headline.trim()
    ) {
      errors.push(
        "Summary headline must be a non-empty string."
      );
    }

    if (
      typeof response.summary.overview !== "string" ||
      !response.summary.overview.trim()
    ) {
      errors.push(
        "Summary overview must be a non-empty string."
      );
    }
  }

  /*
  ---------------------------------------
  INSIGHTS VALIDATION
  ---------------------------------------
  */

  if (!Array.isArray(response.insights)) {
    errors.push(
      "AI response must contain an insights array."
    );
  } else {
    response.insights.forEach((insight, index) => {
      if (!isObject(insight)) {
        errors.push(
          `Insight ${index} must be an object.`
        );
        return;
      }

      if (!AI_PRIORITIES.includes(insight.priority)) {
        errors.push(
          `Insight ${index} has an invalid priority.`
        );
      }

      if (!AI_INSIGHT_TYPES.includes(insight.type)) {
        errors.push(
          `Insight ${index} has an invalid type.`
        );
      }

      if (
        typeof insight.title !== "string" ||
        !insight.title.trim()
      ) {
        errors.push(
          `Insight ${index} has an invalid title.`
        );
      }

      if (
        typeof insight.explanation !== "string" ||
        !insight.explanation.trim()
      ) {
        errors.push(
          `Insight ${index} has an invalid explanation.`
        );
      }

      if (
        typeof insight.recommendation !== "string" ||
        !insight.recommendation.trim()
      ) {
        errors.push(
          `Insight ${index} has an invalid recommendation.`
        );
      }

      if (
        insight.source !== undefined &&
        !isObject(insight.source)
      ) {
        errors.push(
          `Insight ${index} has an invalid source.`
        );
      }
    });
  }

  /*
  ---------------------------------------
  NEXT ACTION VALIDATION
  ---------------------------------------
  */

  if (!Array.isArray(response.nextActions)) {
    errors.push(
      "AI response must contain a nextActions array."
    );
  } else {
    response.nextActions.forEach((action, index) => {
      if (!isObject(action)) {
        errors.push(
          `Next action ${index} must be an object.`
        );
        return;
      }

      if (!AI_PRIORITIES.includes(action.priority)) {
        errors.push(
          `Next action ${index} has an invalid priority.`
        );
      }

      if (
        typeof action.title !== "string" ||
        !action.title.trim()
      ) {
        errors.push(
          `Next action ${index} has an invalid title.`
        );
      }

      if (
        typeof action.reason !== "string" ||
        !action.reason.trim()
      ) {
        errors.push(
          `Next action ${index} has an invalid reason.`
        );
      }

      if (
        typeof action.action !== "string" ||
        !action.action.trim()
      ) {
        errors.push(
          `Next action ${index} has an invalid action description.`
        );
      }

      if (
        action.source !== undefined &&
        !isObject(action.source)
      ) {
        errors.push(
          `Next action ${index} has an invalid source.`
        );
      }
    });
  }

  /*
  ---------------------------------------
  METADATA VALIDATION
  ---------------------------------------
  */

  if (
    response.metadata !== undefined &&
    !isObject(response.metadata)
  ) {
    errors.push(
      "AI response metadata must be an object."
    );
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/*
=========================================
GEMINI STRUCTURED OUTPUT SCHEMA
=========================================

Only model-generated fields are included.

Backend metadata is added after generation.
=========================================
*/

export const AI_RESPONSE_SCHEMA = {
  type: "object",

  properties: {
    summary: {
      type: "object",

      properties: {
        headline: {
          type: "string",
        },

        overview: {
          type: "string",
        },
      },

      required: [
        "headline",
        "overview",
      ],
    },

    insights: {
      type: "array",

      items: {
        type: "object",

        properties: {
          priority: {
            type: "string",
            enum: AI_PRIORITIES,
          },

          type: {
            type: "string",
            enum: AI_INSIGHT_TYPES,
          },

          title: {
            type: "string",
          },

          explanation: {
            type: "string",
          },

          recommendation: {
            type: "string",
          },

          source: {
            type: "object",
          },
        },

        required: [
          "priority",
          "type",
          "title",
          "explanation",
          "recommendation",
          "source",
        ],
      },
    },

    nextActions: {
      type: "array",

      items: {
        type: "object",

        properties: {
          priority: {
            type: "string",
            enum: AI_PRIORITIES,
          },

          title: {
            type: "string",
          },

          reason: {
            type: "string",
          },

          action: {
            type: "string",
          },

          source: {
            type: "object",
          },
        },

        required: [
          "priority",
          "title",
          "reason",
          "action",
          "source",
        ],
      },
    },
  },

  required: [
    "summary",
    "insights",
    "nextActions",
  ],
};
