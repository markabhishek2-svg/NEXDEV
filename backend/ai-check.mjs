// ai-check.mjs  -  run from the backend folder:  node ai-check.mjs
// Shows which AI settings exist (never prints your keys) and tests one real call.
import "dotenv/config";

const env = process.env;
const has = (k) => (env[k] ? "set" : "MISSING");
console.log("AI_PROVIDER      :", env.AI_PROVIDER || "(not set, defaults to gemini)");
console.log("GEMINI_API_KEY   :", has("GEMINI_API_KEY"));
console.log("GEMINI_MODEL     :", env.GEMINI_MODEL ? `set (${env.GEMINI_MODEL})` : "MISSING");
console.log("OPENAI_API_KEY   :", has("OPENAI_API_KEY"));
console.log("OPENAI_MODEL     :", env.OPENAI_MODEL ? `set (${env.OPENAI_MODEL})` : "MISSING");
console.log("");

async function testGemini() {
  if (!env.GEMINI_API_KEY || !env.GEMINI_MODEL) { console.log("Gemini: skipped (key or model missing)"); return; }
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
      console.log(`Gemini: WORKS (HTTP ${r.status}). Model replied: "${text.slice(0, 60)}"`);
    } else {
      console.log(`Gemini: FAILED (HTTP ${r.status}) -> ${body.error?.message ?? "no message"}`);
    }
  } catch (e) { console.log("Gemini: FAILED ->", e.message); }
}

async function testOpenAI() {
  if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL) { console.log("OpenAI: skipped (key or model missing)"); return; }
  try {
    const r = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: env.OPENAI_MODEL, input: "Reply with the single word: ready" }),
      signal: AbortSignal.timeout(15000),
    });
    const body = await r.json().catch(() => ({}));
    console.log(r.ok ? `OpenAI: WORKS (HTTP ${r.status})` : `OpenAI: FAILED (HTTP ${r.status}) -> ${body.error?.message ?? "no message"}`);
  } catch (e) { console.log("OpenAI: FAILED ->", e.message); }
}

await testGemini();
await testOpenAI();
process.exitCode = 0;