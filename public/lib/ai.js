// The intelligence layer, with zero setup.
//
//  1. Every feature works offline with built-in logic (no AI needed).
//  2. "Ask ChatGPT" / "Ask Claude" buttons open the user's own app with a
//     fully-written prompt that already knows her rules. No keys, no setup.
//  3. If ANTHROPIC_API_KEY is set on the Vercel project, /api/aura answers
//     in-app (Claude). The UI detects this automatically.

import { html, useState } from "./ui.js";
import { state } from "./store.js";
import { profileText } from "./profile.js";
import { toast } from "./toast.js";
import { icon } from "./icons.js";

/** The master-prompt task templates. */
export const AI_TASKS = {
  planner: { title: "Plan my day", ask: "Build my day based on the current time, my mood and energy. Keep my preset plan visible (don't delete it — suggest moves/skips/swaps instead) and tell me the single next best action." },
  food:    { title: "Build a meal", ask: "Build the closest possible meal from these ingredients using my food rules. Give exact portions, 1–4 short steps, and if something is missing, the closest swap." },
  workout: { title: "Pick my workout", ask: "Suggest the best workout for my energy, time and equipment. List exercises with sets/reps or minutes, and a gentler fallback." },
  hobby:   { title: "Suggest a hobby moment", ask: "Suggest a hobby for my mood, energy and available time. Include a 5-minute start, a practice version, and the next step on its progression path." },
  reset:   { title: "Reset the next 30 minutes", ask: "I feel off. Give me the easiest recovery path for the next 30 minutes. Very small steps, no shame, end with one tiny win." },
  review:  { title: "Review my week", ask: "Summarise my week with wins, problems, patterns, and one useful upgrade for next week. Be kind and specific." },
  builder: { title: "Turn this into a feature", ask: "Turn this into a clean app feature: screen map, data model and developer spec." },
  free:    { title: "Ask", ask: "" },
};

/** Build a full prompt: profile + today's context + task + extra details. */
export function buildPrompt(kind, context = {}, extra = "") {
  const t = AI_TASKS[kind] || AI_TASKS.free;
  const name = state.prefs.value.userName;
  const ctx = Object.entries(context)
    .filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => `- ${k}: ${Array.isArray(v) ? v.join(", ") : typeof v === "object" ? JSON.stringify(v) : v}`)
    .join("\n");
  return [
    "You're my calm, practical life coach inside my personal Life OS app.",
    "",
    "ABOUT ME",
    profileText(name),
    "",
    ctx && "RIGHT NOW",
    ctx,
    "",
    "TASK",
    [t.ask, extra].filter(Boolean).join("\n"),
    "",
    "Format: short, skimmable, warm. Use a few emoji as section markers. No long paragraphs.",
  ].filter((l) => l !== false && l !== undefined).join("\n").replace(/\n{3,}/g, "\n\n");
}

export function chatGPTUrl(prompt) { return "https://chatgpt.com/?q=" + encodeURIComponent(prompt); }
export function claudeUrl(prompt) { return "https://claude.ai/new?q=" + encodeURIComponent(prompt); }

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast("Copied ✨"); return true; }
  catch { toast("Couldn't copy — long-press to select instead"); return false; }
}

let aiStatus = null; // null = unknown, true/false after probe
/** Is the in-app AI (Claude via /api/aura) available? Cached probe. */
export async function aiAvailable() {
  if (aiStatus !== null) return aiStatus;
  if (!state.prefs.value.aiEnabled) return (aiStatus = false);
  // A plain static server (local dev, file preview) has no /api — don't probe and log a 404.
  if (/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname) && !state.prefs.value.aiProbeLocal) return (aiStatus = false);
  try {
    const r = await fetch(state.prefs.value.aiEndpoint || "/api/aura", { method: "GET" });
    const j = await r.json();
    aiStatus = !!j.ai;
  } catch { aiStatus = false; }
  return aiStatus;
}
export function resetAiProbe() { aiStatus = null; }

/** Ask the in-app coach. Throws {code:"no_ai"} if unavailable. */
export async function askAura(kind, context = {}, extra = "") {
  if (!(await aiAvailable())) { const e = new Error("AI not set up"); e.code = "no_ai"; throw e; }
  const prompt = buildPrompt(kind, context, extra);
  const r = await fetch(state.prefs.value.aiEndpoint || "/api/aura", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, prompt }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || `HTTP ${r.status}`); e.code = j.code || "error"; throw e; }
  return j.text || "";
}

/**
 * Drop-in AI actions: ${html`<${AiActions} kind="food" context=${{pantry: [...]}} />`}
 * Shows "Ask ChatGPT", "Ask Claude", "Copy prompt", and — when available —
 * an in-app answer.
 */
export function AiActions({ kind, context = {}, extra = "", compact = false, label }) {
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [canAsk, setCanAsk] = useState(aiStatus);
  if (canAsk === null) aiAvailable().then(setCanAsk);
  const prompt = () => buildPrompt(kind, context, extra);

  async function inApp() {
    setBusy(true);
    try { setAnswer(await askAura(kind, context, extra)); }
    catch (e) { toast(e.code === "no_ai" ? "In-app AI isn't switched on — use ChatGPT or Claude" : "Coach is resting — try ChatGPT or Claude"); }
    finally { setBusy(false); }
  }

  return html`<div class=${"ai-actions " + (compact ? "compact" : "")}>
    ${label && html`<p class="ai-label">${icon("spark", 16)} ${label}</p>`}
    <div class="ai-buttons">
      ${canAsk && html`<button class="btn sm" disabled=${busy} onClick=${inApp}>${busy ? "Thinking…" : "Ask coach"}</button>`}
      <a class="btn sm ghost" href=${chatGPTUrl(prompt())} target="_blank" rel="noopener">ChatGPT</a>
      <a class="btn sm ghost" href=${claudeUrl(prompt())} target="_blank" rel="noopener">Claude</a>
      <button class="btn sm ghost" onClick=${() => copyText(prompt())} aria-label="Copy prompt">Copy</button>
    </div>
    ${answer && html`<div class="ai-answer">${answer.split("\n").map((l, i) => html`<p key=${i}>${l}</p>`)}</div>`}
  </div>`;
}
