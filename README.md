# NEXDEV

A developer workspace that tells you what to work on next, and why.

**Live app:** https://nexdev-omega.vercel.app (create an account, then click **Try with demo data**)
![NEXDEV dashboard]<img width="1901" height="920" alt="dashboard" src="https://github.com/user-attachments/assets/8bb7b762-dac7-4174-a5be-6ae811633c54" />


## What it does

- Manage projects and tasks, with due dates, priorities and "blocked by" dependencies.
- Recommends your next best action and shows how the score was built.
- Explains the choice in plain language using AI.
- Shows your public GitHub repositories and workspace analytics.

## How the recommendation works

Code decides which task comes first. The AI only words the explanation, using facts the code selects.

Completed and blocked tasks are never recommended. The rest are scored:

| Factor | Points |
| --- | --- |
| Each open task it unblocks, directly or indirectly | 15 (up to 4 tasks) |
| Deadline | up to 30, or 35 if overdue |
| Project importance (1 to 5) | 4 per level |
| Days since the task was updated | 1 per day (up to 14) |
| Priority: Low / Medium / High | 0 / 5 / 10 |

Explanations come from Google Gemini, with Groq as a backup. If both fail, the app writes a plain sentence itself.

## Architecture

```mermaid
flowchart LR
  B[React + Vite] -->|/api| E[Express]
  B -->|auth and data| S[(Supabase)]
  E --> S
  E --> AI[Gemini / Groq]
  E --> G[GitHub API]
```

The website and API deploy together on Vercel as two services (see `vercel.json`).

## Security and testing

- Row-level security limits each user to their own data.
- Circular dependencies are rejected by a database trigger.
- A two-user isolation script (`backend/isolation-test.mjs`) passed its 19 checks against the database.
- The scoring engine has 15 unit tests: `node --test backend/src/services/recommendation/scoringEngine.test.js`

## Run locally

1. `npm install`, then `npm --prefix backend install`
2. In `.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
3. In `backend/.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`
   Optional: `BACKUP_API_KEY`, `BACKUP_MODEL`, `BACKUP_BASE_URL`, `BACKUP_NAME`, `GITHUB_TOKEN`
4. `npm run dev`, then open http://localhost:5173

The app needs an existing Supabase database with its tables and policies; this repository does not include the full schema.

## Author

Mark Abhishek
