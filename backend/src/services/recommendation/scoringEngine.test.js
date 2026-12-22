// Run: node --test
import test from "node:test";
import assert from "node:assert/strict";
import { recommend } from "./scoringEngine.js";

const now = new Date("2026-12-18T12:00:00Z");
const T = (id, o = {}) => ({ id, title: id, project_id: "p1", priority: "Medium", completed: false,
  due_date: null, created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-18T00:00:00Z", ...o });
const dep = (task_id, depends_on_task_id) => ({ task_id, depends_on_task_id });
const P = [{ id: "p1", importance: 3 }];
const run = (tasks, dependencies = [], projects = P) => recommend({ tasks, dependencies, projects, now });

test("task blocking 2 others beats a deadline in 5 days", () => {
  const r = run([T("X"), T("D1"), T("D2"), T("Y", { due_date: "2026-12-23" })], [dep("D1", "X"), dep("D2", "X")]);
  assert.equal(r.recommendation.taskId, "X");
  assert.equal(r.recommendation.unblocks, 2);
});

test("blocked task is never recommended", () => {
  const r = run([T("A"), T("B", { priority: "High", due_date: "2026-12-01" })], [dep("B", "A")]);
  assert.equal(r.recommendation.taskId, "A");
  assert.ok(!r.ranked.some((x) => x.taskId === "B"));
  assert.equal(r.blockedCount, 1);
});

test("completed task is never recommended", () => {
  const r = run([T("done", { completed: true, priority: "High", due_date: "2026-12-01" }), T("plain")]);
  assert.equal(r.recommendation.taskId, "plain");
});

test("overdue outranks due today", () => {
  const r = run([T("today", { due_date: "2026-12-18" }), T("late", { due_date: "2026-12-10" })]);
  assert.equal(r.recommendation.taskId, "late");
  assert.equal(r.recommendation.deadlineDays, -8);
  assert.equal(r.runnersUp[0].deadlineDays, 0);
});

test("missing deadline does not crash and scores 0 for deadline", () => {
  const r = run([T("a")]);
  assert.equal(r.recommendation.deadlineDays, null);
  assert.equal(r.recommendation.breakdown.deadline, 0);
});

test("tie-break is deterministic: earlier created, then id", () => {
  const r1 = run([T("a", { created_at: "2026-12-02T00:00:00Z" }), T("b", { created_at: "2026-12-01T00:00:00Z" })]);
  assert.equal(r1.recommendation.taskId, "b");
  const r2 = run([T("b"), T("a")]);
  assert.equal(r2.recommendation.taskId, "a");
});

test("circular dependencies do not crash or loop; cycle tasks are blocked", () => {
  const r = run([T("A"), T("B"), T("C")], [dep("A", "B"), dep("B", "A")]);
  assert.equal(r.recommendation.taskId, "C");
  assert.equal(r.eligibleCount, 1);
  assert.equal(r.blockedCount, 2);
  assert.equal(run([T("A"), T("B")], [dep("A", "B"), dep("B", "A")]).recommendation, null);
});

test("empty task list returns null recommendation", () => {
  const r = run([]);
  assert.equal(r.recommendation, null);
  assert.deepEqual(r.ranked, []);
});

test("higher project importance ranks first", () => {
  const projects = [{ id: "p1", importance: 5 }, { id: "p2", importance: 1 }];
  const r = run([T("low", { project_id: "p2", created_at: "2026-11-01T00:00:00Z" }), T("high", { project_id: "p1" })], [], projects);
  assert.equal(r.recommendation.taskId, "high");
});

test("longer idle time ranks higher", () => {
  const r = run([T("fresh"), T("stale", { updated_at: "2026-12-08T00:00:00Z", created_at: "2026-12-05T00:00:00Z" })]);
  assert.equal(r.recommendation.taskId, "stale");
  assert.equal(r.recommendation.idleDays, 10);
});

test("completing a prerequisite unblocks the dependent", () => {
  const r = run([T("A", { completed: true }), T("B")], [dep("B", "A")]);
  assert.equal(r.recommendation.taskId, "B");
  assert.equal(r.blockedCount, 0);
});

test("dependency on unknown task is ignored", () => {
  const r = run([T("B")], [dep("B", "ghost")]);
  assert.equal(r.recommendation.taskId, "B");
});

test("unblock count is transitive (A <- B <- C)", () => {
  const r = run([T("A"), T("B"), T("C")], [dep("B", "A"), dep("C", "B")]);
  assert.equal(r.recommendation.taskId, "A");
  assert.equal(r.recommendation.unblocks, 2);
  assert.equal(r.blockedCount, 2);
});

test("unblock points are capped but the raw count is kept", () => {
  const deps = ["1", "2", "3", "4", "5", "6"].map((i) => dep("D" + i, "X"));
  const r = run([T("X"), ...["1", "2", "3", "4", "5", "6"].map((i) => T("D" + i))], deps);
  assert.equal(r.recommendation.unblocks, 6);
  assert.equal(r.recommendation.breakdown.unblocks, 60);
});

test("High priority beats Low priority, all else equal", () => {
  const r = run([T("low", { priority: "Low", created_at: "2026-11-01T00:00:00Z" }), T("high", { priority: "High" })]);
  assert.equal(r.recommendation.taskId, "high");
});