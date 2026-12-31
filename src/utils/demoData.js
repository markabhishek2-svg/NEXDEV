// src/utils/demoData.js
// Loads (and removes) a ready-made demo workspace for the logged-in user.
// Runs through the normal Supabase client, so row-level security applies.
import { supabase } from "../auth/supabase";

const PREFIX = "Demo: ";
const day = (n) => new Date(Date.now() + n * 86400000).toLocaleDateString("en-CA"); // YYYY-MM-DD
const ago = (n) => new Date(Date.now() - n * 86400000).toISOString();

const PROJECTS = [
  { key: "launch", name: `${PREFIX}NEXDEV Launch`, description: "Ship the first public version of NEXDEV.", tech: "React, Express, Supabase", importance: 5 },
  { key: "site", name: `${PREFIX}Portfolio Website`, description: "Personal portfolio with project case studies.", tech: "React, Vite", importance: 3 },
  { key: "learn", name: `${PREFIX}Learn System Design`, description: "Weekly study plan.", tech: "Reading", importance: 2 },
];

// due = days from today (negative = overdue), idle = days since last activity, needs = prerequisites
const TASKS = [
  { key: "repo", project: "launch", title: "Create the GitHub repository", priority: "Low", done: true },
  { key: "db", project: "launch", title: "Set up the Supabase database", priority: "Medium", done: true },
  { key: "auth", project: "launch", title: "Fix authentication bug", priority: "High", due: 3 },
  { key: "login", project: "launch", title: "Build login page", priority: "Medium", needs: ["auth"] },
  { key: "profile", project: "launch", title: "Build profile page", priority: "Medium", needs: ["auth"] },
  { key: "tests", project: "launch", title: "Write API tests", priority: "Medium", needs: ["login"] },
  { key: "deploy", project: "launch", title: "Deploy to production", priority: "High", due: 10, needs: ["login", "profile", "tests"] },
  { key: "design", project: "site", title: "Choose a design", priority: "Low", idle: 9 },
  { key: "home", project: "site", title: "Build home page", priority: "Medium", due: 7, needs: ["design"] },
  { key: "cases", project: "site", title: "Add project case studies", priority: "Medium", needs: ["home"] },
  { key: "links", project: "site", title: "Fix broken README links", priority: "Low", due: -2 },
  { key: "cache", project: "learn", title: "Read the caching chapter", priority: "Low", due: 1 },
  { key: "shard", project: "learn", title: "Review database sharding notes", priority: "Low", idle: 6 },
];

async function currentUserId() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) throw new Error("Please log in again.");
  return data.user.id;
}

export async function resetDemoData() {
  const { data: projects, error } = await supabase.from("projects").select("id").like("name", `${PREFIX}%`);
  if (error) throw error;
  const ids = (projects || []).map((p) => p.id);
  if (ids.length === 0) return { removed: 0 };

  // dependencies are removed automatically together with their tasks
  const { error: taskError } = await supabase.from("tasks").delete().in("project_id", ids);
  if (taskError) throw taskError;
  const { error: projectError } = await supabase.from("projects").delete().in("id", ids);
  if (projectError) throw projectError;
  return { removed: ids.length };
}

export async function loadDemoData() {
  const userId = await currentUserId();

  const { data: existing, error: existingError } = await supabase
    .from("projects").select("id").like("name", `${PREFIX}%`).limit(1);
  if (existingError) throw existingError;
  if (existing?.length) return { alreadyLoaded: true };

  try {
    const { data: projectRows, error: projectError } = await supabase
      .from("projects")
      .insert(PROJECTS.map(({ key, ...p }) => ({ user_id: userId, progress: 0, status: "In Progress", ...p })))
      .select("id, name");
    if (projectError) throw projectError;

    const projectId = {};
    const projectName = {};
    for (const p of PROJECTS) {
      projectId[p.key] = projectRows.find((r) => r.name === p.name).id;
      projectName[p.key] = p.name;
    }

    const { data: taskRows, error: taskError } = await supabase
      .from("tasks")
      .insert(
        TASKS.map((t) => ({
          user_id: userId,
          title: t.title,
          project_id: projectId[t.project],
          project: projectName[t.project],
          priority: t.priority,
          completed: !!t.done,
          due_date: t.due === undefined ? null : day(t.due),
          // every row sends the same fields: bulk inserts turn missing fields into NULL
          updated_at: t.done ? ago(5) : ago(t.idle || 0),
          completed_at: t.done ? ago(5) : null,
        }))
      )
      .select("id, title");
    if (taskError) throw taskError;

    const taskId = {};
    for (const t of TASKS) taskId[t.key] = taskRows.find((r) => r.title === t.title).id;

    const dependencies = [];
    for (const t of TASKS) {
      for (const need of t.needs || []) {
        dependencies.push({ user_id: userId, task_id: taskId[t.key], depends_on_task_id: taskId[need] });
      }
    }
    if (dependencies.length) {
      const { error: depError } = await supabase.from("task_dependencies").insert(dependencies);
      if (depError) throw depError;
    }

    return { alreadyLoaded: false, projects: PROJECTS.length, tasks: TASKS.length, dependencies: dependencies.length };
  } catch (error) {
    await resetDemoData().catch(() => {}); // never leave half a demo behind
    throw error;
  }
}