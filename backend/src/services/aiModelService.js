
import OpenAI from "openai";

const MODEL = process.env.OPENAI_MODEL || "gpt-5.6";

const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: {
      type: "object",
      additionalProperties: false,
      properties: {
        headline: { type: "string" },
        overview: { type: "string" },
      },
      required: ["headline", "overview"],
    },

    insights: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          priority: {
            type: "string",
            enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
          },
          type: {
            type: "string",
            enum: [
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
            ],
          },
          title: { type: "string" },
          explanation: { type: "string" },
          recommendation: { type: "string" },
          source: {
            type: "object",
            additionalProperties: false,
            properties: {
              projectId: { type: ["string", "null"] },
              projectName: { type: ["string", "null"] },
              taskId: { type: ["string", "null"] },
              goalId: { type: ["string", "null"] },
              health: { type: ["string", "null"] },
              progress: { type: ["number", "null"] },
              priority: { type: ["string", "null"] },
              daysSinceActivity: { type: ["number", "null"] },
              updateCount: { type: ["number", "null"] },
              highPriorityPending: { type: ["number", "null"] },
              pendingTasks: { type: ["number", "null"] },
              staleTasks: { type: ["number", "null"] },
              repeatedUpdateTasks: { type: ["number", "null"] },
              completedTasks: { type: ["number", "null"] },
              totalTasks: { type: ["number", "null"] },
              deadline: { type: ["string", "null"] },
            },
            required: [
              "projectId",
              "projectName",
              "taskId",
              "goalId",
              "health",
              "progress",
              "priority",
              "daysSinceActivity",
              "updateCount",
              "highPriorityPending",
              "pendingTasks",
              "staleTasks",
              "repeatedUpdateTasks",
              "completedTasks",
              "totalTasks",
              "deadline",
            ],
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
        additionalProperties: false,
        properties: {
          priority: {
            type: "string",
            enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
          },
          title: { type: "string" },
          reason: { type: "string" },
          action: { type: "string" },
          source: {
            type: "object",
            additionalProperties: false,
            properties: {
              projectId: { type: ["string", "null"] },
              projectName: { type: ["string", "null"] },
              taskId: { type: ["string", "null"] },
              goalId: { type: ["string", "null"] },
              health: { type: ["string", "null"] },
              progress: { type: ["number", "null"] },
              priority: { type: ["string", "null"] },
              daysSinceActivity: { type: ["number", "null"] },
              updateCount: { type: ["number", "null"] },
              deadline: { type: ["string", "null"] },
            },
            required: [
              "projectId",
              "projectName",
              "taskId",
              "goalId",
              "health",
              "progress",
              "priority",
              "daysSinceActivity",
              "updateCount",
              "deadline",
            ],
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

    metadata: {
      type: "object",
      additionalProperties: false,
      properties: {
        generatedAt: { type: "string" },
        grounded: { type: "boolean" },
      },
      required: ["generatedAt", "grounded"],
    },
  },
  required: ["summary", "insights", "nextActions", "metadata"],
};

export async function generateWithOpenAI({
  systemInstructions,
  context,
  responseSchema = RESPONSE_SCHEMA,
}) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured.");
  }

  if (!systemInstructions || !context) {
    throw new Error(
      "OpenAI system instructions and workspace context are required."
    );
  }

  try {
    const openai = new OpenAI({ apiKey });

    const response = await openai.responses.create({
      model: MODEL,
      instructions: systemInstructions,
      input: JSON.stringify(context, null, 2),
      text: {
        format: {
          type: "json_schema",
          name: "nexdev_ai_response",
          strict: true,
          schema: responseSchema,
        },
      },
    });

    if (!response.output_text) {
      throw new Error("OpenAI returned an empty response.");
    }

    let parsedResponse;

    try {
      parsedResponse = JSON.parse(response.output_text);
    } catch {
      throw new Error("OpenAI returned invalid JSON.");
    }

    return {
      success: true,
      provider: "openai",
      model: MODEL,
      response: parsedResponse,
      usage: response.usage || null,
    };
  } catch (error) {
    console.error("OpenAI provider error:", {
      message: error?.message,
      status: error?.status,
      code: error?.code,
    });

    return {
      success: false,
      provider: "openai",
      model: MODEL,
      response: null,
      error: {
        message: error?.message || "OpenAI request failed.",
        name: error?.name || "Error",
        code: error?.code || null,
        status: error?.status || null,
      },
    };
  }
}
