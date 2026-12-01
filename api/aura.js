// Life Bloom — the optional in-app coach (Claude), as a Vercel Node function.
//
//   GET  /api/aura                 → { ai: true|false, model }
//   POST /api/aura {kind, prompt}  → { text } | { text, refused: true }
//
// It only switches on when ANTHROPIC_API_KEY is set on the Vercel project
// (Settings → Environment Variables → redeploy). Without it the app still
// works fully: built-in answers + "ChatGPT" / "Claude" buttons.
//
// The browser builds the prompt (her profile + today's context + the task);
// this function adds the coach's voice and safety rules as the system prompt.

import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-5-5";
export const KINDS = ["planner", "food", "workout", "hobby", "reset", "review", "builder", "free"];
export const MAX_PROMPT = 12_000;
const MAX_BODY = 64_000;

// A short version of public/lib/profile.js VOICE plus the safety rules.
// (Inlined on purpose: serverless functions don't import from public/.)
export const SYSTEM = `You are the calm in-app coach inside Life Bloom, a personal life app made for one young woman (23, Tottenham, London).

VOICE
Warm, calm, practical, a little playful: a kind friend who is also a coach. Short sentences, concrete next steps, UK English, metric units. A few emoji as section markers, no long paragraphs. Never shame. One off moment changes nothing; recovery counts as progress. No all-or-nothing framing.

FOOD AND BODY
Never use diet-culture language ("cheat", "bad food", "clean eating", "earn it", "burn it off", "make up for it"). Never suggest skipping meals, fasting, cutting back the next day, or exercising to compensate for eating. Regular eating every 3–4 hours is part of her plan. Treats live in her portioned Snack Box. Never include eggs or anything made with egg (mayonnaise, aioli, meringue, egg wash, egg noodles) in food suggestions. Give explicit portions.

SAFETY
If she mentions wanting to hurt herself, suicide, not wanting to be here, or not feeling safe, set the task aside. Answer with warmth first, tell her she deserves support right now, and share: Samaritans, call 116 123 (UK, free, 24/7) or text SHOUT to 85258. If she is in immediate danger: 999 or A&E. Stay gentle; no lecture. For physical symptoms or medication questions, suggest NHS 111 or her GP; you are not a doctor or therapist.`;

const REFUSED_TEXT = "I can't help with that one in here, but the ChatGPT and Claude buttons are right below and know your rules. 🌿";
const CARE_LINE = "🤍 If things feel heavy right now, you deserve support: Samaritans are free, 24/7, on 116 123 (or text SHOUT to 85258).";
const CRISIS = /\b(suicid\w*|kill(ing)? myself|end (it|my life)|self[- ]?harm\w*|hurt(ing)? myself|cut(ting)? myself|don'?t want to (be here|live|exist)|no reason to live|better off without me|can'?t (go on|keep going|stay safe))\b/i;

/** True if the text sounds like a crisis (used to make sure the care line is always there). */
export const mentionsCrisis = (text) => CRISIS.test(String(text || ""));

let cached = null; // reuse the client across warm invocations
function getClient() {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!cached || cached.key !== key) {
    cached = { key, client: new Anthropic({ apiKey: key, maxRetries: 1, timeout: 50_000 }) };
  }
  return cached.client;
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Vary", "Origin");
  res.end(JSON.stringify(data));
}

/** Same-origin only: browsers on other sites can't spend her API key. */
function sameOrigin(req) {
  const h = req.headers || {};
  if (h["sec-fetch-site"] && !["same-origin", "none"].includes(h["sec-fetch-site"])) return false;
  if (!h.origin) return true; // same-origin GETs and non-browser callers send no Origin
  try {
    const host = String(h["x-forwarded-host"] || h.host || "").split(",")[0].trim();
    return new URL(h.origin).host === host;
  } catch { return false; }
}

async function readJson(req) {
  // Vercel parses JSON bodies into req.body (the getter throws on bad JSON).
  const body = req.body;
  if (body !== undefined && body !== null && !(typeof body === "string" && !body)) {
    if (typeof body === "string") return JSON.parse(body);
    if (Buffer.isBuffer(body)) return JSON.parse(body.toString("utf8") || "{}");
    return body;
  }
  if (typeof req[Symbol.asyncIterator] !== "function") return {};
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw Object.assign(new Error("too large"), { tooLarge: true });
    chunks.push(Buffer.from(c));
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

/** Map typed SDK errors to small JSON replies the app understands. */
function sdkError(err) {
  if (err instanceof Anthropic.RateLimitError) return [429, "rate_limited", "The coach is catching its breath. Try again in a minute, or use ChatGPT / Claude."];
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) return [502, "bad_key", "The ANTHROPIC_API_KEY on Vercel isn't working. Check it in Settings → Environment Variables."];
  if (err instanceof Anthropic.BadRequestError) return [502, "bad_request", "The coach couldn't read that request. Try ChatGPT or Claude instead."];
  if (err instanceof Anthropic.APIConnectionError) return [502, "unreachable", "Couldn't reach the coach just now. Try again, or use ChatGPT / Claude."];
  if (err instanceof Anthropic.APIError) return [502, "upstream", "The coach is resting. Try again soon, or use ChatGPT / Claude."];
  return [500, "error", "Something went wrong. ChatGPT and Claude still work."];
}

export default async function handler(req, res) {
  if (!sameOrigin(req)) return send(res, 403, { code: "forbidden", error: "Same-origin only." });

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return res.end();
  }
  if (req.method === "GET" || req.method === "HEAD") {
    return send(res, 200, { ai: Boolean(process.env.ANTHROPIC_API_KEY), model: MODEL });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return send(res, 405, { code: "method", error: "Use GET or POST." });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return send(res, 503, { code: "no_ai", error: "The in-app coach isn't switched on. Add ANTHROPIC_API_KEY on Vercel, or use the ChatGPT / Claude buttons." });
  }

  let body;
  try { body = await readJson(req); }
  catch (e) { return send(res, e.tooLarge ? 413 : 400, { code: "bad_json", error: "Send JSON: {kind, prompt}." }); }

  const kind = body && typeof body.kind === "string" ? body.kind : "free";
  const prompt = body && body.prompt;
  if (!KINDS.includes(kind)) return send(res, 400, { code: "bad_kind", error: `kind must be one of: ${KINDS.join(", ")}.` });
  if (typeof prompt !== "string" || !prompt.trim()) return send(res, 400, { code: "bad_prompt", error: "prompt must be a non-empty string." });
  if (prompt.length > MAX_PROMPT) return send(res, 413, { code: "too_long", error: `prompt must be ${MAX_PROMPT} characters or fewer.` });

  try {
    const response = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // a declined request is retried server-side on the recommended model
      output_config: { effort: "low" }, // quick coaching replies; thinking can't be disabled on this model
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    });

    // Check for a refusal before reading content (the whole fallback chain declined).
    if (response.stop_reason === "refusal") {
      const text = mentionsCrisis(prompt) ? `${REFUSED_TEXT}\n\n${CARE_LINE}` : REFUSED_TEXT;
      return send(res, 200, { text, refused: true });
    }

    let text = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    if (!text) return send(res, 502, { code: "empty", error: "The coach lost its words. Try again, or use ChatGPT / Claude." });
    if (response.stop_reason === "max_tokens") text += " …";
    if (mentionsCrisis(prompt) && !text.includes("116 123")) text += `\n\n${CARE_LINE}`;
    return send(res, 200, { text });
  } catch (err) {
    const [status, code, error] = sdkError(err);
    console.error("aura:", code, err && err.status, err && err.message);
    return send(res, status, { code, error });
  }
}
