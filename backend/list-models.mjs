// list-models.mjs  -  run from the backend folder:  node list-models.mjs
// Asks your free AI providers which models your key can use, so you can copy an exact ID.
// Never prints your keys.
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";

const env = process.env;
function setupCheck() {
  const envFile = path.resolve(process.cwd(), ".env");
  const names = Object.keys(env).filter((k) => k.startsWith("BACKUP"));
  console.log("=== SETUP CHECK (no keys are shown) ===");
  console.log("Folder you ran this from :", process.cwd());
  console.log(".env file in that folder :", fs.existsSync(envFile) ? "yes" : "NO -> run this from the backend folder");
  console.log("BACKUP settings found    :", names.length ? names.join(", ") : "none");
  for (const k of ["BACKUP_API_KEY", "BACKUP_BASE_URL"]) {
    console.log(`${k.padEnd(25)}:`, env[k] ? "has a value" : "MISSING");
  }
  const key = (env.BACKUP_API_KEY || "").trim();
  if (key && !/^gsk_/.test(key)) console.log("WARNING: a Groq key starts with gsk_ . Check BACKUP_API_KEY.");
  const base = (env.BACKUP_BASE_URL || "").trim();
  if (base && !/^https:\/\//.test(base)) console.log("WARNING: BACKUP_BASE_URL must start with https://");
  for (const n of names) {
    if (/["']/.test(env[n] || "")) console.log(`WARNING: ${n} contains a quote mark. Remove the quotes.`);
    if (/BACKUP_/.test(env[n] || "")) console.log(`WARNING: the value of ${n} contains the text BACKUP_ . A setting name was pasted inside a value.`);
  }
  if (!env.BACKUP_BASE_URL && names.some((n) => /^BACKUP_BASE/.test(n))) {
    console.log("HINT: you have a BACKUP_BASE... setting, but the name must be exactly BACKUP_BASE_URL");
  }
  console.log("");
}

setupCheck();

const SMALL = /(instant|8b|mini|small|flash|lite|oss-20b|gemma)/i;
const NOT_TEXT = /(whisper|tts|speech|guard|embed|image|audio|orpheus|vision-preview|moderation)/i;

function show(title, ids) {
  const sorted = [...new Set(ids)].sort();
  const text = sorted.filter((id) => !NOT_TEXT.test(id));
  const suggested = text.filter((id) => SMALL.test(id));
  console.log(`\n=== ${title}: ${text.length} text models available to your key ===`);
  for (const id of text) console.log("  " + id);
  console.log(
    suggested.length
      ? `\nGood small, fast choices (copy one exactly):\n  ${suggested.join("\n  ")}`
      : "\n(no obvious small model, pick any text model from the list above)"
  );
}

async function backup() {
  const { BACKUP_API_KEY: key, BACKUP_BASE_URL: base } = env;
  if (!key || !base) {
    console.log("\nBackup provider: skipped. Add BACKUP_API_KEY and BACKUP_BASE_URL to backend\\.env first.");
    return;
  }
  try {
    const r = await fetch(`${base.replace(/\/+$/, "")}/models`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15000),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = typeof body.error === "string" ? body.error : body.error?.message;
      console.log(`\nBackup provider: FAILED (HTTP ${r.status}) -> ${msg ?? "no message"}`);
      if (r.status === 401) console.log("  The key was rejected. Create a new key and check BACKUP_API_KEY has no spaces or quotes.");
      return;
    }
    show(`${env.BACKUP_NAME || "Backup provider"}`, (body.data ?? []).map((m) => m.id));
  } catch (e) {
    console.log("\nBackup provider: FAILED ->", e.message);
  }
}

async function gemini() {
  if (!env.GEMINI_API_KEY) return;
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
      headers: { "x-goog-api-key": env.GEMINI_API_KEY },
      signal: AbortSignal.timeout(15000),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.log(`\nGemini: FAILED (HTTP ${r.status}) -> ${body.error?.message ?? "no message"}`);
      return;
    }
    const ids = (body.models ?? [])
      .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
      .map((m) => String(m.name).replace(/^models\//, ""));
    show("Gemini", ids);
  } catch (e) {
    console.log("\nGemini: FAILED ->", e.message);
  }
}

await backup();
await gemini();
console.log("\nCopy one ID into backend\\.env as BACKUP_MODEL=<id> (or GEMINI_MODEL=<id>), then restart the backend.");