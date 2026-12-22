// scoringEngine.js - pure functions, no I/O. Node 18+ (ESM).
// Code decides the task and score; the LLM only explains it later.

export const WEIGHTS = {
  unblockEach: 15, unblockCap: 4,           // per task freed (max 4 counted)
  deadlineMax: 30, deadlineDecay: 2, overdue: 35,
  importanceEach: 4,                        // project importance 1-5
  idlePerDay: 1, idleCap: 14,
  priority: { Low: 0, Medium: 5, High: 10 },
};

const DAY = 86400000;
const utcDay = (d) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
const push = (map, k, v) => map.has(k) ? map.get(k).push(v) : map.set(k, [v]);

export function recommend({ tasks = [], dependencies = [], projects = [], now = new Date(), weights = WEIGHTS } = {}) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const importance = new Map(projects.map((p) => [p.id, p.importance]));
  const prereqs = new Map();    // task -> its prerequisites
  const dependents = new Map(); // task -> tasks waiting on it

  for (const d of dependencies) {
    // invalid rows (unknown task, self-link) are ignored, never crash
    if (!byId.has(d.task_id) || !byId.has(d.depends_on_task_id) || d.task_id === d.depends_on_task_id) continue;
    push(prereqs, d.task_id, d.depends_on_task_id);
    push(dependents, d.depends_on_task_id, d.task_id);
  }

  const isBlocked = (t) => (prereqs.get(t.id) ?? []).some((id) => !byId.get(id).completed);

  // incomplete tasks reachable downstream (direct + indirect); visited set makes cycles safe
  const downstream = (id) => {
    const seen = new Set([id]);
    const stack = [id];
    let n = 0;
    while (stack.length) {
      for (const nx of dependents.get(stack.pop()) ?? []) {
        if (seen.has(nx)) continue;
        seen.add(nx);
        stack.push(nx);
        if (!byId.get(nx).completed) n++;
      }
    }
    return n;
  };

  const today = utcDay(now);
  const open = tasks.filter((t) => !t.completed);
  const blockedCount = open.filter(isBlocked).length;

  const ranked = open.filter((t) => !isBlocked(t)).map((t) => {
    let deadlineDays = null;
    if (t.due_date) {
      const d = new Date(t.due_date);
      if (!isNaN(d)) deadlineDays = Math.round((utcDay(d) - today) / DAY);
    }
    const last = Date.parse(t.updated_at ?? t.created_at ?? "");
    const idleDays = isNaN(last) ? 0 : Math.max(0, Math.floor((now.getTime() - last) / DAY));
    const unblocks = downstream(t.id);
    const projectImportance = Math.min(5, Math.max(1, importance.get(t.project_id) ?? 3));

    const breakdown = {
      unblocks: Math.min(unblocks, weights.unblockCap) * weights.unblockEach,
      deadline: deadlineDays === null ? 0
        : deadlineDays < 0 ? weights.overdue
        : Math.max(0, weights.deadlineMax - deadlineDays * weights.deadlineDecay),
      importance: projectImportance * weights.importanceEach,
      idle: Math.min(idleDays, weights.idleCap) * weights.idlePerDay,
      priority: weights.priority[t.priority] ?? weights.priority.Medium,
    };
    const score = Object.values(breakdown).reduce((a, b) => a + b, 0);
    return { taskId: t.id, title: t.title, score, unblocks, deadlineDays, idleDays,
             projectImportance, priority: t.priority ?? "Medium", breakdown,
             _created: String(t.created_at ?? "") };
  });

  // deterministic: score desc, then earlier created, then id
  ranked.sort((a, b) => b.score - a.score || cmp(a._created, b._created) || cmp(String(a.taskId), String(b.taskId)));
  ranked.forEach((r) => delete r._created);

  return { recommendation: ranked[0] ?? null, runnersUp: ranked.slice(1, 4),
           eligibleCount: ranked.length, blockedCount, ranked };
}