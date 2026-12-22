
import { generateAIResponse } from "../services/ai/aiService.js";

/**
 * NEXDEV — AI Controller
 *
 * Handles authenticated AI requests and returns
 * structured, validated AI recommendations.
 */

export async function generateAI(req, res) {
  try {
    const result = await generateAIResponse({
      supabase: req.supabase,
      userId: req.user.id,
    });

    if (!result || !result.success) {
      return res.status(500).json({
        success: false,
        message: result?.error?.message || "Failed to generate AI insights.",
      });
    }

    return res.status(200).json({
      success: true,
      data: result.response,
      metadata: result.metadata || {},
    });
  } catch (error) {
    console.error("NEXDEV AI Controller Error:", error?.message || error);

    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred while generating AI insights.",
    });
  }
}
