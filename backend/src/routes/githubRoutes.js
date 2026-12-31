import express from "express";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

const GITHUB_API = "https://api.github.com";

// Accepts "name", "@name" or a github.com profile link and returns the bare
// username, or "" if it cannot be a valid GitHub username.
function normalizeGithubUsername(value) {
  let name = String(value || "").trim();
  name = name
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/^@/, "")
    .split(/[/?#]/)[0];
  return /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(name) ? name : "";
}

// Every request to GitHub goes through here. If GITHUB_TOKEN is set in the
// backend environment it is sent along, raising the rate limit from 60 to
// 5,000 requests per hour. Without it, the app still works (lower limit).
function githubFetch(url) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "NEXDEV",
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  return fetch(url, { headers });
}

// =========================================
// GET SAVED GITHUB CONNECTION
// =========================================

router.get("/connection", requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;

    const { data, error } = await req.supabase
      .from("github_connections")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      return res.status(500).json({
        status: "ERROR",
        message: error.message,
      });
    }

    return res.json({
      status: "OK",
      data,
    });
  } catch (error) {
    console.error(
      "Get GitHub connection error:",
      error
    );

    return res.status(500).json({
      status: "ERROR",
      message: error.message,
    });
  }
});

// =========================================
// SAVE GITHUB CONNECTION
// =========================================

router.post("/connection", requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { github_username } = req.body;

    if (
      !github_username ||
      !github_username.trim()
    ) {
      return res.status(400).json({
        status: "ERROR",
        message: "GitHub username is required",
      });
    }

    const cleanUsername =
      normalizeGithubUsername(github_username);

    if (!cleanUsername) {
      return res.status(400).json({
        status: "ERROR",
        message:
          "Enter a valid GitHub username (letters, numbers and hyphens only).",
      });
    }

    // Make sure the user really exists before saving it
    const check = await githubFetch(
      `${GITHUB_API}/users/${encodeURIComponent(cleanUsername)}`
    );

    if (check.status === 404) {
      return res.status(404).json({
        status: "ERROR",
        message: `GitHub user "${cleanUsername}" was not found.`,
      });
    }

    if (!check.ok) {
      return res.status(502).json({
        status: "ERROR",
        message:
          "Could not verify that GitHub username right now. Please try again in a moment.",
      });
    }

    const { data, error } =
      await req.supabase
        .from("github_connections")
        .upsert(
          {
            user_id: userId,
            github_username: cleanUsername,
          },
          {
            onConflict: "user_id",
          }
        )
        .select()
        .single();

    if (error) {
      return res.status(500).json({
        status: "ERROR",
        message: error.message,
      });
    }

    return res.json({
      status: "OK",
      message: "GitHub connection saved",
      data,
    });
  } catch (error) {
    console.error(
      "Save GitHub connection error:",
      error
    );

    return res.status(500).json({
      status: "ERROR",
      message: error.message,
    });
  }
});

// =========================================
// DELETE GITHUB CONNECTION
// =========================================

router.delete(
  "/connection",
  requireAuth,
  async (req, res) => {
    try {
      const userId = req.user.id;

      const { error } = await req.supabase
        .from("github_connections")
        .delete()
        .eq("user_id", userId);

      if (error) {
        return res.status(500).json({
          status: "ERROR",
          message: error.message,
        });
      }

      return res.json({
        status: "OK",
        message: "GitHub connection removed",
      });
    } catch (error) {
      console.error(
        "Delete GitHub connection error:",
        error
      );

      return res.status(500).json({
        status: "ERROR",
        message: error.message,
      });
    }
  }
);

// =========================================
// GET GITHUB PROFILE
// =========================================

router.get(
  "/profile/:username",
  requireAuth,
  async (req, res) => {
    try {
      const { username } = req.params;

      if (!username) {
        return res.status(400).json({
          status: "ERROR",
          message: "GitHub username is required",
        });
      }

      const response = await githubFetch(
        `${GITHUB_API}/users/${encodeURIComponent(
          username
        )}`
      );

      if (!response.ok) {
        if (response.status === 404) {
          return res.status(404).json({
            status: "ERROR",
            message: "GitHub user not found",
          });
        }

        return res.status(response.status).json({
          status: "ERROR",
          message:
            "Failed to fetch GitHub profile",
        });
      }

      const userData =
        await response.json();

      return res.json({
        status: "OK",
        data: userData,
      });
    } catch (error) {
      console.error(
        "GitHub profile error:",
        error
      );

      return res.status(500).json({
        status: "ERROR",
        message: error.message,
      });
    }
  }
);

// =========================================
// GET GITHUB REPOSITORIES
// =========================================

router.get(
  "/repositories/:username",
  requireAuth,
  async (req, res) => {
    try {
      const { username } = req.params;

      if (!username) {
        return res.status(400).json({
          status: "ERROR",
          message: "GitHub username is required",
        });
      }

      const response = await githubFetch(
        `${GITHUB_API}/users/${encodeURIComponent(
          username
        )}/repos?sort=updated&per_page=100`
      );

      if (!response.ok) {
        if (response.status === 404) {
          return res.status(404).json({
            status: "ERROR",
            message: "GitHub user not found",
          });
        }

        return res.status(response.status).json({
          status: "ERROR",
          message:
            "Failed to fetch GitHub repositories",
        });
      }

      const repositories =
        await response.json();

      return res.json({
        status: "OK",
        data: repositories,
      });
    } catch (error) {
      console.error(
        "GitHub repositories error:",
        error
      );

      return res.status(500).json({
        status: "ERROR",
        message: error.message,
      });
    }
  }
);

// =========================================
// GET AUTHENTICATED USER'S GITHUB DATA
// =========================================

router.get(
  "/data",
  requireAuth,
  async (req, res) => {
    try {
      const userId = req.user.id;

      // -----------------------------------------
      // GET SAVED GITHUB CONNECTION
      // -----------------------------------------

      const {
        data: connection,
        error: connectionError,
      } = await req.supabase
        .from("github_connections")
        .select("github_username")
        .eq("user_id", userId)
        .maybeSingle();

      if (connectionError) {
        return res.status(500).json({
          status: "ERROR",
          message: connectionError.message,
        });
      }

      if (!connection?.github_username) {
        return res.status(404).json({
          status: "ERROR",
          message:
            "GitHub account is not connected.",
        });
      }

      const username =
        connection.github_username;

      // -----------------------------------------
      // FETCH GITHUB PROFILE
      // -----------------------------------------

      const profileResponse = await githubFetch(
        `${GITHUB_API}/users/${encodeURIComponent(
          username
        )}`
      );

      if (!profileResponse.ok) {
        if (profileResponse.status === 404) {
          return res.status(404).json({
            status: "ERROR",
            message:
              "Connected GitHub user was not found.",
          });
        }

        return res.status(
          profileResponse.status
        ).json({
          status: "ERROR",
          message:
            "Failed to fetch GitHub profile.",
        });
      }

      // -----------------------------------------
      // FETCH GITHUB REPOSITORIES
      // -----------------------------------------

      const repositoriesResponse =
        await githubFetch(
          `${GITHUB_API}/users/${encodeURIComponent(
            username
          )}/repos?sort=updated&per_page=100`
        );

      if (!repositoriesResponse.ok) {
        return res.status(
          repositoriesResponse.status
        ).json({
          status: "ERROR",
          message:
            "Failed to fetch GitHub repositories.",
        });
      }

      const userData =
        await profileResponse.json();

      const repositories =
        await repositoriesResponse.json();

      // -----------------------------------------
      // TOTAL STARS
      // -----------------------------------------

      const totalStars =
        repositories.reduce(
          (total, repo) =>
            total +
            (repo.stargazers_count || 0),
          0
        );

      // -----------------------------------------
      // TOTAL FORKS
      // -----------------------------------------

      const totalForks =
        repositories.reduce(
          (total, repo) =>
            total +
            (repo.forks_count || 0),
          0
        );

      // -----------------------------------------
      // TOP LANGUAGE
      // -----------------------------------------

      const languageCount = {};

      repositories.forEach((repo) => {
        if (repo.language) {
          languageCount[repo.language] =
            (languageCount[repo.language] || 0) +
            1;
        }
      });

      let topLanguage =
        "Not available";

      const languages =
        Object.keys(languageCount);

      if (languages.length > 0) {
        topLanguage = languages.sort(
          (a, b) =>
            languageCount[b] -
            languageCount[a]
        )[0];
      }

      // -----------------------------------------
      // RESPONSE
      // -----------------------------------------

      return res.json({
        status: "OK",

        data: {
          profile: {
            login: userData.login,
            name:
              userData.name ||
              userData.login,
            avatar: userData.avatar_url,
            bio:
              userData.bio ||
              "No bio available.",
            followers: userData.followers,
            following: userData.following,
            publicRepos:
              userData.public_repos,
            profileUrl:
              userData.html_url,
          },

          stats: {
            totalStars,
            totalForks,
            topLanguage,
          },

          repositories,
        },
      });
    } catch (error) {
      console.error(
        "GitHub API error:",
        error
      );

      return res.status(500).json({
        status: "ERROR",
        message:
          "Unable to load GitHub data.",
      });
    }
  }
);

export default router;