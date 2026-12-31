// ai-check.mjs  -  run from the backend folder:  node ai-check.mjs
// Shows which AI settings exist (never prints your keys) and tests one real call
// to each configured provider: Gemini, and the free backup provider (Groq, OpenRouter...).
import "dotenv/config";

const env = process.env;
const has = (k) => (env[k] ? "set" : "MISSING");
console.log("AI_PROVIDER      :", env.AI_PROVIDER || "(not set, defaults to gemini)");
console.log("GEMINI_API_KEY   :", has("GEMINI_API_KEY"));
console.log("GEMINI_MODEL     :", env.GEMINI_MODEL ? `set (${env.GEMINI_MODEL})` : "MISSING");
console.log("BACKUP_API_KEY   :", has("BACKUP_API_KEY"));
console.log("BACKUP_MODEL     :", env.BACKUP_MODEL ? `set (${env.BACKUP_MODEL})` : "MISSING");
console.log("BACKUP_BASE_URL  :", env.BACKUP_BASE_URL ? `set (${env.BACKUP_BASE_URL})` : "MISSING");
console.log("BACKUP_NAME      :", env.BACKUP_NAME || "(optional, not set)");
console.log("");

async function testGemini() {
  if (!env.GEMINI_API_KEY || !env.GEMINI_MODEL) { console.log("Gemini : skipped (key or model missing)"); return; }
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with the single word: ready" }] }] }),
      signal: AbortSignal.timeout(15000),
    });
    const body = await r.json().catch(() => ({}));
    if (r.ok) {
      const text = (body.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
      console.log(`Gemini : WORKS (HTTP ${r.status}). Model replied: "${text.slice(0, 60)}"`);
    } else {
      console.log(`Gemini : FAILED (HTTP ${r.status}) -> ${body.error?.message ?? "no message"}`);
    }
  } catch (e) { console.log("Gemini : FAILED ->", e.message); }
}

async function testBackup() {
  const name = env.BACKUP_NAME || "Backup";
  if (!env.BACKUP_API_KEY || !env.BACKUP_MODEL || !env.BACKUP_BASE_URL) {
    console.log(`${name} : skipped (key, model or base URL missing)`);
    return;
  }
  try {
    const r = await fetch(`${env.BACKUP_BASE_URL.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.BACKUP_API_KEY}` },
      body: JSON.stringify({ model: env.BACKUP_MODEL, messages: [{ role: "user", content: "Reply with the single word: ready" }] }),
      signal: AbortSignal.timeout(15000),
    });
    const body = await r.json().catch(() => ({}));
    if (r.ok) {
      const text = String(body.choices?.[0]?.message?.content ?? "").trim();
      console.log(`${name} : WORKS (HTTP ${r.status}). Model replied: "${text.slice(0, 60)}"`);
    } else {
      const msg = typeof body.error === "string" ? body.error : body.error?.message;
      console.log(`${name} : FAILED (HTTP ${r.status}) -> ${msg ?? "no message"}`);
    }
  } catch (e) { console.log(`${name} : FAILED ->`, e.message); }
}

await testGemini();
await testBackup();
process.exitCode = 0;