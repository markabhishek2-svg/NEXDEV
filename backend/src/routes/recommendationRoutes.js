// GET /api/recommendation  -> the user's next best action + explanation.
// Uses requireAuth, so req.supabase is scoped to the logged-in user and RLS applies.
import express from "express";
import { requireAuth } from "../middleware/authMiddleware.js";
import { recommend } from "../services/recommendation/scoringEngine.js";
import { explainRecommendation } from "../services/recommendation/askAI.js";

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  try {
    const sb = req.supabase;
    const [t, d, p] = await Promise.all([
      sb.from("tasks").select("*"),
      sb.from("task_dependencies").select("task_id, depends_on_task_id"),
      sb.from("projects").select("id, importance"),
    ]);

    if (t.error || d.error || p.error) {
      console.error("Recommendation data error:", t.error?.message || d.error?.message || p.error?.message);
      return res.status(500).json({ status: "ERROR", message: "Could not load workspace data." });
    }

    const result = recommend({ tasks: t.data, dependencies: d.data, projects: p.data });
    const explanation = await explainRecommendation(result);
    const { ranked, ...summary } = result; // the engine decides; the AI only explains

    return res.json({ status: "OK", ...summary, explanation });
  } catch (error) {
    console.error("Recommendation error:", error.message);
    return res.status(500).json({ status: "ERROR", message: "Could not build the recommendation." });
  }
});

export default router;