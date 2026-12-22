
import { GoogleGenAI } from "@google/genai";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: {
      type: "OBJECT",
      properties: {
        headline: { type: "STRING" },
        overview: { type: "STRING" },
      },
      required: ["headline", "overview"],
    },

    insights: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          priority: {
            type: "STRING",
            enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
          },
          type: { type: "STRING" },
          title: { type: "STRING" },
          explanation: { type: "STRING" },
          recommendation: { type: "STRING" },
          source: {
            type: "OBJECT",
            properties: {
              projectId: { type: "STRING", nullable: true },
              projectName: { type: "STRING", nullable: true },
              taskId: { type: "STRING", nullable: true },
              goalId: { type: "STRING", nullable: true },
              health: { type: "STRING", nullable: true },
              progress: { type: "NUMBER", nullable: true },
              priority: { type: "STRING", nullable: true },
              daysSinceActivity: { type: "NUMBER", nullable: true },
              updateCount: { type: "NUMBER", nullable: true },
              highPriorityPending: { type: "NUMBER", nullable: true },
              pendingTasks: { type: "NUMBER", nullable: true },
              staleTasks: { type: "NUMBER", nullable: true },
              repeatedUpdateTasks: { type: "NUMBER", nullable: true },
              completedTasks: { type: "NUMBER", nullable: true },
              totalTasks: { type: "NUMBER", nullable: true },
              deadline: { type: "STRING", nullable: true },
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
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          priority: {
            type: "STRING",
            enum: ["CRITICAL", "HIGH", "MEDIUM", "LOW"],
          },
          title: { type: "STRING" },
          reason: { type: "STRING" },
          action: { type: "STRING" },
          source: {
            type: "OBJECT",
            properties: {
              projectId: { type: "STRING", nullable: true },
              projectName: { type: "STRING", nullable: true },
              taskId: { type: "STRING", nullable: true },
              goalId: { type: "STRING", nullable: true },
              health: { type: "STRING", nullable: true },
              progress: { type: "NUMBER", nullable: true },
              priority: { type: "STRING", nullable: true },
              daysSinceActivity: { type: "NUMBER", nullable: true },
              updateCount: { type: "NUMBER", nullable: true },
              deadline: { type: "STRING", nullable: true },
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
      type: "OBJECT",
      properties: {
        generatedAt: { type: "STRING" },
        grounded: { type: "BOOLEAN" },
      },
      required: ["generatedAt", "grounded"],
    },
  },
  required: ["summary", "insights", "nextActions", "metadata"],
};

export async function generateWithGemini({
  systemInstructions,
  context,
}) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  if (!systemInstructions || !context) {
    throw new Error(
      "Gemini system instructions and workspace context are required."
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey });

    const result = await ai.models.generateContent({
      model: MODEL,
      contents: JSON.stringify(context, null, 2),
      config: {
        systemInstruction: systemInstructions,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        maxOutputTokens: 4096,
        temperature: 0.2,
      },
    });

    const output = result.text;

    if (!output) {
      throw new Error("Gemini returned an empty response.");
    }

    let parsedResponse;

    try {
      parsedResponse = JSON.parse(output);
    } catch {
      throw new Error("Gemini returned invalid JSON.");
    }

    return {
      success: true,
      provider: "gemini",
      model: MODEL,
      response: parsedResponse,
    };
  } catch (error) {
    console.error("Gemini provider error:", {
      message: error?.message,
      status: error?.status,
      code: error?.code,
    });

    return {
      success: false,
      provider: "gemini",
      model: MODEL,
      response: null,
      error: {
        message: error?.message || "Gemini request failed.",
        name: error?.name || "Error",
        code: error?.code || null,
        status: error?.status || null,
      },
    };
  }
}
