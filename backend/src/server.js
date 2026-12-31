
import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import supabase from "./config/supabase.js";
import githubRoutes from "./routes/githubRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import recommendationRoutes from "./routes/recommendationRoutes.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

/*
=========================================
NEXDEV — EXPRESS SERVER
=========================================
*/

// Middleware
app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(",").map((item) => item.trim())
      : true,
  })
);
app.use(express.json({ limit: "1mb" }));

/*
=========================================
ROOT TEST
=========================================
*/

app.get("/", (req, res) => {
  res.json({
    status: "OK",
    message: "NEXDEV Backend is running.",
  });
});

/*
=========================================
API HEALTH CHECK
=========================================
*/

app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    message: "NEXDEV API is working.",
  });
});

/*
=========================================
SAFE SUPABASE CONNECTION TEST
=========================================
*/

app.get("/api/supabase-test", async (req, res) => {
  try {
    const { error } = await supabase
      .from("profiles")
      .select("id")
      .limit(0);

    if (error) {
      console.error(
        "Supabase connection error:",
        error.message
      );

      return res.status(500).json({
        status: "ERROR",
        message: "Supabase connection test failed.",
      });
    }

    return res.status(200).json({
      status: "OK",
      message: "Supabase connection successful.",
    });

  } catch (error) {
    console.error(
      "Supabase test error:",
      error.message
    );

    return res.status(500).json({
      status: "ERROR",
      message: "Supabase connection test failed.",
    });
  }
});

/*
=========================================
GITHUB ROUTES
=========================================
*/

app.use("/api/github", githubRoutes);

/*
=========================================
AI ROUTES
=========================================
*/

app.use("/api/ai", aiRoutes);
app.use("/api/recommendation", recommendationRoutes);

/*
=========================================
404 HANDLER
=========================================
*/

app.use((req, res) => {
  res.status(404).json({
    status: "ERROR",
    message: "API endpoint not found.",
  });
});

/*
=========================================
GLOBAL ERROR HANDLER
=========================================
*/

app.use((error, req, res, next) => {
  console.error(
    "NEXDEV server error:",
    error.message
  );

  if (res.headersSent) {
    return next(error);
  }

  return res.status(500).json({
    status: "ERROR",
    message: "Internal server error.",
  });
});

/*
=========================================
START SERVER
=========================================
*/

app.listen(PORT, () => {
  console.log(
    `NEXDEV Backend running on http://localhost:${PORT}`
  );
});
