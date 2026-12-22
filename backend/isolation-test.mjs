// isolation-test.mjs
// Run from the BACKEND folder:  node isolation-test.mjs
// Uses your backend/.env (SUPABASE_URL, SUPABASE_ANON_KEY) and asks for two TEST accounts.
// It only creates and deletes rows whose title/name starts with "ISOLATION-TEST".
import "dotenv/config";
import readline from "node:readline/promises";
import { createClient } from "@supabase/supabase-js";

const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("Missing SUPABASE_URL / SUPABASE_ANON_KEY. Run this from the backend folder (where .env is).");
  process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
console.log("Use two throwaway TEST accounts that already exist (not your main account).");
console.log("What you type is visible on screen.\n");
const A_EMAIL = (await rl.question("User A email: ")).trim();
const A_PASS = await rl.question("User A password: ");
const B_EMAIL = (await rl.question("User B email: ")).trim();
const B_PASS = await rl.question("User B password: ");
rl.close();

const newClient = () => createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
const login = async (email, password) => {
  const c = newClient();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) { console.error(`Login failed for ${email}: ${error.message}`); process.exit(1); }
  return { c, id: data.user.id };
};

const A = await login(A_EMAIL, A_PASS);
const B = await login(B_EMAIL, B_PASS);
if (A.id === B.id) { console.error("A and B must be two different accounts."); process.exit(1); }

const rows = [];
const check = (name, ok) => rows.push({ test: name, result: ok ? "PASS" : "FAIL" });
const must = ({ data, error }) => { if (error) throw new Error("Setup failed: " + error.message); return data; };
const P = "ISOLATION-TEST";

const mkProject = (u, name) => u.c.from("projects")
  .insert({ user_id: u.id, name, description: "isolation test", tech: "test", progress: 0, status: "In Progress" })
  .select().single();
const mkTask = (u, title, project_id = null) => u.c.from("tasks")
  .insert({ user_id: u.id, title, project_id, project: "test", priority: "Medium", completed: false })
  .select().single();

try {
  // ---- setup: each user owns a project and tasks
  const pA = must(await mkProject(A, `${P} A project`));
  const pB = must(await mkProject(B, `${P} B project`));
  const t1 = must(await mkTask(A, `${P} A task 1`, pA.id));
  const t2 = must(await mkTask(A, `${P} A task 2`, pA.id));
  const tB = must(await mkTask(B, `${P} B task`, pB.id));

  // ---- projects and tasks isolation
  check("A can read own project", (await A.c.from("projects").select("id").eq("id", pA.id)).data?.length === 1);
  check("B cannot read A's project", (await B.c.from("projects").select("id").eq("id", pA.id)).data?.length === 0);
  check("B cannot update A's project", !(await B.c.from("projects").update({ name: "HACKED" }).eq("id", pA.id).select()).data?.length);
  check("B cannot delete A's project", !(await B.c.from("projects").delete().eq("id", pA.id).select()).data?.length);
  const still = (await A.c.from("projects").select("name").eq("id", pA.id)).data?.[0];
  check("A's project is unchanged after B's attempts", still?.name === `${P} A project`);
  check("B cannot insert a project owned by A", !!(await mkProject({ c: B.c, id: A.id }, `${P} leak`)).error);
  check("B cannot reassign own project to A", !!(await B.c.from("projects").update({ user_id: A.id }).eq("id", pB.id).select()).error);
  check("B cannot read A's tasks", (await B.c.from("tasks").select("id").eq("id", t1.id)).data?.length === 0);
  check("B cannot attach a new task to A's project", !!(await mkTask(B, `${P} leak task`, pA.id)).error);
  check("B cannot move own task into A's project", !!(await B.c.from("tasks").update({ project_id: pA.id }).eq("id", tB.id).select()).error);

  // ---- dependencies
  const dep = (u, task_id, depends_on_task_id) =>
    u.c.from("task_dependencies").insert({ user_id: u.id, task_id, depends_on_task_id }).select();
  check("A can create a valid dependency (task 2 needs task 1)", !(await dep(A, t2.id, t1.id)).error);
  check("Self-dependency is rejected", !!(await dep(A, t1.id, t1.id)).error);
  check("Circular dependency is rejected", !!(await dep(A, t1.id, t2.id)).error);
  check("B cannot create a dependency on A's tasks", !!(await dep(B, t2.id, t1.id)).error);
  check("B cannot read A's dependencies", (await B.c.from("task_dependencies").select("id")).data?.length === 0);

  // ---- triggers
  const done = (await A.c.from("tasks").update({ completed: true }).eq("id", t1.id).select()).data?.[0];
  check("Completing a task sets completed_at and updated_at", !!done?.completed_at && !!done?.updated_at);

  // ---- not logged in
  const anon = newClient();
  check("Logged-out user cannot read projects", ((await anon.from("projects").select("id")).data?.length ?? 0) === 0);
  check("Logged-out user cannot read tasks", ((await anon.from("tasks").select("id")).data?.length ?? 0) === 0);
  check("Logged-out user cannot read dependencies", ((await anon.from("task_dependencies").select("id")).data?.length ?? 0) === 0);
} catch (e) {
  console.error("\nTest stopped early:", e.message);
  rows.push({ test: "Test run completed", result: "FAIL" });
} finally {
  // cleanup: only rows this script created (dependencies are removed with their tasks)
  for (const u of [A, B]) {
    await u.c.from("tasks").delete().like("title", `${P}%`);
    await u.c.from("projects").delete().like("name", `${P}%`);
  }
}

console.table(rows);
const failed = rows.filter((r) => r.result === "FAIL").length;
console.log(failed ? `\n${failed} FAILED. Send me this table.` : "\nAll checks passed. Save this output as your security evidence.");
process.exit(failed ? 1 : 0);