// setup-backup.mjs  -  run from the backend folder:  node setup-backup.mjs
// Fixes the BACKUP_* lines in .env, finds a Groq model that works with your key,
// tests it, and saves it as BACKUP_MODEL. Never prints your key.
import fs from "node:fs";

const FILE = ".env";
const GROQ_BASE = "https://api.groq.com/openai/v1";
const NOT_TEXT = /(whisper|tts|speech|guard|embed|image|audio|orpheus|vision-preview|moderation)/i;
const SMALL = /(instant|8b|mini|small|flash|lite|oss-20b|gemma)/i;
const PREFER = ["llama-3.1-8b-instant", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"];

if (!fs.existsSync(FILE)) {
  console.log("No .env file here. Run this from the backend folder:");
  console.log('  cd "C:\\Users\\Mark Abhishek\\Desktop\\dev\\devos\\backend"');
  process.exit(1);
}

const raw = fs.readFileSync(FILE, "utf8").replace(/^\uFEFF/, "");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
fs.copyFileSync(FILE, ".env.bak");

// 1) normalise the BACKUP lines (wrong name, spaces around =, quotes, duplicates)
let lines = raw.split(/\r?\n/).map((line) => {
  if (/^\s*BACKUP_BASE\s*=/.test(line)) return `BACKUP_BASE_URL=${GROQ_BASE}`;
  const m = line.match(/^\s*(BACKUP_[A-Z_]+)\s*=\s*(.*?)\s*$/);
  return m ? `${m[1]}=${m[2].replace(/^["']|["']$/g, "")}` : line;
});
const lastIndex = new Map();
lines.forEach((l, i) => { const m = l.match(/^(BACKUP_[A-Z_]+)=/); if (m) lastIndex.set(m[1], i); });
lines = lines.filter((l, i) => { const m = l.match(/^(BACKUP_[A-Z_]+)=/); return !m || lastIndex.get(m[1]) === i; });

const get = (k) => { const l = lines.find((x) => x.startsWith(k + "=")); return l ? l.slice(k.length + 1).trim() : ""; };
const set = (k, v) => { const i = lines.findIndex((x) => x.startsWith(k + "=")); if (i >= 0) lines[i] = `${k}=${v}`; else lines.push(`${k}=${v}`); };
const save = () => fs.writeFileSync(FILE, lines.join(eol).replace(/(\r?\n)*$/, eol), "utf8");

if (!get("BACKUP_BASE_URL")) set("BACKUP_BASE_URL", GROQ_BASE);
if (!get("BACKUP_NAME")) set("BACKUP_NAME", "groq");
save();

const key = get("BACKUP_API_KEY");
const base = get("BACKUP_BASE_URL").replace(/\/+$/, "");
console.log("BACKUP_API_KEY  :", key ? "has a value" : "EMPTY");
console.log("BACKUP_BASE_URL :", base);
if (!key) {
  console.log("\nThe key is empty. Create one at https://console.groq.com (API Keys), put it after BACKUP_API_KEY= in .env, and run this again.");
  process.exit(1);
}
if (!key.startsWith("gsk_")) console.log("WARNING: a Groq key normally starts with gsk_");

const headers = { "Content-Type": "application/json", Authorization: `Bearer ${key}` };
const errText = (b) => (typeof b?.error === "string" ? b.error : b?.error?.message) ?? "no message";

// 2) which models can this key use?
let ids = [];
try {
  const r = await fetch(`${base}/models`, { headers, signal: AbortSignal.timeout(15000) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.log(`\nGroq refused the request (HTTP ${r.status}): ${errText(body)}`);
    if (r.status === 401) console.log("The key is not accepted. Create a NEW key at https://console.groq.com, paste it after BACKUP_API_KEY=, and run this again.");
    process.exit(1);
  }
  ids = (body.data ?? []).map((m) => m.id).filter((id) => !NOT_TEXT.test(id));
} catch (e) {
  console.log("\nCould not reach Groq:", e.message, "(check your internet connection)");
  process.exit(1);
}
console.log(`Models your key can use: ${ids.length}`);

// 3) try candidates until one really answers
const current = get("BACKUP_MODEL");
const candidates = [...new Set([current, ...PREFER, ...ids.filter((i) => SMALL.test(i)), ...ids])]
  .filter((id) => id && ids.includes(id))
  .slice(0, 6);

let working = "";
for (const model of candidates) {
  try {
    const r = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ model, messages: [{ role: "user", content: "Reply with the single word: ready" }] }),
      signal: AbortSignal.timeout(20000),
    });
    const body = await r.json().catch(() => ({}));
    if (r.ok) {
      console.log(`  ${model} : WORKS ("${String(body.choices?.[0]?.message?.content ?? "").trim().slice(0, 40)}")`);
      working = model;
      break;
    }
    console.log(`  ${model} : failed (HTTP ${r.status}) ${errText(body)}`);
  } catch (e) {
    console.log(`  ${model} : failed (${e.message})`);
  }
}

if (!working) {
  console.log("\nNo model answered. Send me the lines above (they contain no key).");
  process.exit(1);
}

set("BACKUP_MODEL", working);
save();
console.log(`\nSaved BACKUP_MODEL=${working} in .env (a copy of the old file is in .env.bak).`);
console.log("Last step: restart the backend (Ctrl + C, then npm run dev), then run: node ai-check.mjs");