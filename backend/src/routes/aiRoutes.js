
import express from "express";
import { generateAI } from "../controllers/aiController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

/*
=========================================
NEXDEV — AI ROUTES
=========================================

All AI endpoints require authentication.

POST /api/ai/generate
*/

router.post("/generate", requireAuth, generateAI);

export default router;
