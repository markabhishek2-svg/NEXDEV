
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

/*
=========================================
NEXDEV — AUTHENTICATION MIDDLEWARE
=========================================

Responsibilities:
- Validate incoming access tokens.
- Verify users through Supabase Auth.
- Attach authenticated user to request.
- Create a user-scoped Supabase client.
- Preserve Row Level Security (RLS).

No service-role key is used.
*/

export async function requireAuth(req, res, next) {
  try {
    // 1. Validate backend configuration.
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      console.error(
        "Supabase authentication environment variables are missing."
      );

      return res.status(500).json({
        status: "ERROR",
        message: "Authentication service is not configured.",
      });
    }

    // 2. Read authorization header.
    const authHeader = req.headers.authorization;

    if (
      !authHeader ||
      !authHeader.startsWith("Bearer ")
    ) {
      return res.status(401).json({
        status: "ERROR",
        message: "Authorization token is required.",
      });
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        status: "ERROR",
        message: "Invalid authorization token.",
      });
    }

    // 3. Create a Supabase client scoped to this user.
    const userSupabase = createClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      }
    );

    // 4. Verify the access token with Supabase Auth.
    const {
      data: { user },
      error,
    } = await userSupabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({
        status: "ERROR",
        message: "Invalid or expired authentication token.",
      });
    }

    // 5. Attach verified identity and scoped client.
    req.user = user;
    req.supabase = userSupabase;

    // 6. Continue to the protected route.
    return next();

  } catch (error) {
    console.error(
      "NEXDEV authentication error:",
      error?.message || error
    );

    return res.status(500).json({
      status: "ERROR",
      message: "Authentication service encountered an error.",
    });
  }
}
