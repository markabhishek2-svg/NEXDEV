// recommendation-smoke-test.mjs
// 1) Start the backend (npm run dev from the project folder).
// 2) In a SECOND terminal, from the backend folder:  node recommendation-smoke-test.mjs
// Creates demo rows named "SMOKE-TEST ...", calls /api/recommendation, then deletes them.
import "dotenv/config";
import readline from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";

const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) { console.error("Run this from the backend folder (where .env is)."); process.exit(1); }
const API = `http://localhost:${process.env.PORT || 5000}`;

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
console.log("Use a throwaway TEST account. What you type is visible on screen.\n");
const email = (await rl.question("Test account email: ")).trim();
const password = await rl.question("Test account password: ");
rl.close();

const c = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const { data: login, error: loginErr } = await c.auth.signInWithPassword({ email, password });
if (loginErr) { console.error("Login failed:", loginErr.message); process.exit(1); }
const uid = login.user.id;
const token = login.session.access_token;
const P = "SMOKE-TEST";
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

try {
  const proj = must(await c.from("projects").insert({ user_id: uid, name: `${P} project`, description: "demo", tech: "demo", progress: 0, status: "In Progress", importance: 4 }).select().single());
  const mk = async (title, due_date = null) => must(await c.from("tasks").insert({ user_id: uid, title: `${P} ${title}`, project_id: proj.id, project: proj.name, priority: "Medium", completed: false, due_date }).select().single());
  const auth = await mk("Fix authentication", day(3));
  const login1 = await mk("Build login page");
  const prof = await mk("Build profile page");
  await mk("Write README", day(10));
  must(await c.from("task_dependencies").insert([
    { user_id: uid, task_id: login1.id, depends_on_task_id: auth.id },
    { user_id: uid, task_id: prof.id, depends_on_task_id: auth.id },
  ]).select());

  const res = await fetch(`${API}/api/recommendation`, { headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json();
  console.log("\nHTTP", res.status);
  console.log(JSON.stringify({ recommendation: body.recommendation, explanation: body.explanation, eligibleCount: body.eligibleCount, blockedCount: body.blockedCount }, null, 2));

  const checks = [
    { test: "Endpoint returns 200", result: res.status === 200 ? "PASS" : "FAIL" },
    { test: "Recommends the task that unblocks 2 others", result: body.recommendation?.title === `${P} Fix authentication` && body.recommendation?.unblocks === 2 ? "PASS" : "FAIL" },
    { test: "Blocked tasks are excluded (2 blocked)", result: body.blockedCount === 2 ? "PASS" : "FAIL" },
    { test: "Explanation text is present", result: body.explanation?.text?.length > 10 ? "PASS" : "FAIL" },
    { test: `Explanation source: ${body.explanation?.source}`, result: "INFO" },
    { test: "Request without a token is rejected", result: (await fetch(`${API}/api/recommendation`)).status === 401 ? "PASS" : "FAIL" },
  ];
  console.table(checks);
} catch (e) {
  console.error("\nTest stopped:", e.message);
} finally {
  await c.from("tasks").delete().like("title", `${P}%`);
  await c.from("projects").delete().like("name", `${P}%`);
}