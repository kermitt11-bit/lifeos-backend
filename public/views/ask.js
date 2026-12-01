// Ask — "what do you need?"
// A calm coach screen. Every question gets a built-in answer first (offline,
// from the app's own engines), then ChatGPT / Claude / the in-app coach with a
// fully-written prompt that already knows her rules and today's context.
// The other engines are optional imports: if one is missing, a gentle built-in
// fallback answers instead.

import { html, useState, useRef } from "../lib/ui.js";
import { state, getDay } from "../lib/store.js";
import { Hero, Chip } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { go } from "../lib/router.js";
import { AI_TASKS, AiActions } from "../lib/ai.js";
import {
  dateKey, fmtTime, timePeriod, greeting, moodFor, energyFor, dayModeFor, fmtMl, fmtHours, fmtSteps,
  hhmmToMinutes, nowMinutes, pickDaily, DAY_TYPES, HEALTH_MODES,
} from "../lib/utils.js";
import { MEAL_SLOTS, EQUIPMENT } from "../lib/profile.js";

const QUICK = [
  ["planner", "🗓", "Plan my day"], ["food", "🍲", "Build a meal"], ["workout", "🌿", "Pick my workout"],
  ["hobby", "🎨", "Hobby moment"], ["reset", "🤍", "Reset 30 min"], ["review", "🪞", "Review my week"],
  ["builder", "🛠", "Turn into a feature"],
];

/* ───────────── optional engines (other modules) ───────────── */

const mods = new Map();
function need(path) {
  if (!mods.has(path)) mods.set(path, import(path).catch((e) => { console.warn("Ask: optional module unavailable", path, e && e.message); return null; }));
  return mods.get(path);
}
const onToday = (v, key = dateKey()) => !!v && (String(v).slice(0, 10) === key || (String(v).length > 10 && dateKey(new Date(v)) === key));
const CRISIS = /\b(suicid\w*|kill(ing)? myself|end (it all|my life)|self[- ]?harm\w*|hurt(ing)? myself|cut(ting)? myself|don'?t want to (be here|live|exist)|no reason to live|better off without me|can'?t (go on|stay safe))\b/i;
const TOPICS = [
  ["reset", /overwhelm|spiral|binge|binged|anxious|panic|stress|off day|bad day|ugly|exhausted|can'?t cope|messed up|ruined|guilt|reset|low|sad|cry|tired/i],
  ["food", /\beat|food|hungry|meal|snack|lunch|dinner|breakfast|cook|recipe|fridge|pantry|craving|ingredient/i],
  ["workout", /workout|gym|exercise|\bmove|walk|pilates|train|stretch|\brun\b|yoga|dumbbell|treadmill/i],
  ["hobby", /bored|hobby|creative|draw|crochet|knit|guitar|piano|\bread|paint|\bfun\b|joy/i],
  ["review", /\bweek|review|progress|how am i doing|pattern/i],
  ["planner", /plan|today|schedule|\bnext\b|what should i do|to-?do|focus|productive|procrastinat/i],
];
export const topicOf = (text) => (TOPICS.find(([, re]) => re.test(text)) || [null])[0];

/* ───────────── context ───────────── */

function snapshot(now = new Date()) {
  const p = state.prefs.value;
  const day = getDay();
  const t = { waterMl: 2000, sleepH: 8, steps: 8000, glassMl: 250, ...(p.targets || {}) };
  const eaten = state.mealLogs.value.filter((l) => onToday(l.date) && l.status === "eaten").map((l) => l.slot);
  const m = nowMinutes(now);
  const next = MEAL_SLOTS.find((s) => !eaten.includes(s.id) && hhmmToMinutes(s.time) >= m - 45) || null;
  return {
    now, p, day, t, eaten, next,
    mood: moodFor(day.mood), energy: day.energy ? energyFor(day.energy) : null,
    mode: day.mode ? dayModeFor(day.mode) : null, water: Number(day.waterMl) || 0,
  };
}

/** Context lines every prompt gets (buildPrompt drops empty values). */
function baseContext(s) {
  const dt = DAY_TYPES.find((d) => d.id === (s.day.dayType || s.p.defaultDayType));
  const health = HEALTH_MODES.find((h) => h.id === s.day.health);
  return {
    time: `${fmtTime(s.now)} (${s.now.toLocaleDateString("en-GB", { weekday: "long" })} ${timePeriod(s.now)})`,
    "day type": dt && dt.label,
    mood: s.mood && s.mood.label,
    energy: s.energy && s.energy.label,
    "version of today": s.mode && s.mode.label,
    health: health && health.id !== "ok" ? health.label : undefined,
    "today's focus": s.day.focus,
    "next meal": s.next && `${s.next.label} around ${s.next.time}`,
    "eaten so far": s.eaten.length ? s.eaten.map((id) => MEAL_SLOTS.find((x) => x.id === id)?.label).filter(Boolean) : undefined,
    water: `${fmtMl(s.water)} of ${fmtMl(s.t.waterMl)}`,
    sleep: s.day.sleepH ? fmtHours(s.day.sleepH) : undefined,
    steps: s.day.steps || undefined,
  };
}

async function contextFor(kind, s) {
  const ctx = baseContext(s);
  if (kind === "food") ctx.pantry = state.pantry.value.map((x) => x.name).slice(0, 50);
  if (kind === "workout") {
    ctx.equipment = (s.p.equipment || []).map((id) => EQUIPMENT.find((e) => e.id === id)?.label).filter(Boolean);
    const mv = await need("../lib/move-data.js");
    if (mv && mv.hairPlan) ctx["curly hair"] = mv.hairPlan(s.p.washDay).line;
    ctx["moved today"] = state.workouts.value.filter((w) => onToday(w.date)).map((w) => `${w.name} ${w.minutes || ""} min`.trim());
  }
  if (kind === "hobby") ctx["my hobbies"] = state.hobbies.value.map((h) => `${h.name}${h.level ? ` (level ${h.level})` : ""}`);
  if (kind === "planner") ctx["today's plan"] = state.planBlocks.value
    .filter((b) => onToday(b.date) && !["moved", "replaced"].includes(b.status))
    .sort((a, b) => String(a.start).localeCompare(String(b.start))).map((b) => `${b.start} ${b.title}${b.status === "done" ? " ✓" : ""}`);
  if (kind === "review") {
    const ins = await need("../lib/insights.js");
    if (ins && ins.summarize && ins.aiContext) try { Object.assign(ctx, ins.aiContext(ins.summarize("week"))); } catch (e) { console.warn(e); }
  }
  return ctx;
}

/* ───────────── built-in answers ───────────── */

const L = (emoji, text, sub) => ({ emoji, text, sub });

async function answerPlanner(s) {
  const flow = await need("../lib/flow.js");
  if (flow && flow.todayActions) {
    const acts = flow.todayActions(s.now, 3);
    const a = acts[0];
    return { emoji: a.emoji, title: a.title, lines: acts.map((x, i) => L(x.emoji, i ? x.title : "Do this first", x.why)),
      links: [{ label: a.cta || "Go", to: a.route }, { label: "Open Plan", to: "plan" }] };
  }
  const lines = [];
  if (!s.mood) lines.push(L("🌤", "Check in first", "Ten seconds: how are you, really? The day shapes itself around it."));
  if (s.next) lines.push(L(s.next.emoji, `${s.next.label} around ${s.next.time}`, "Eating every ~3 hours keeps the day steady."));
  if (s.water < s.t.waterMl / 2) lines.push(L("💧", "A glass of water", `${fmtMl(s.water)} so far.`));
  lines.push(L("🎯", "Pick one focus", "One thing that would make today feel good. Everything else is a bonus."));
  return { emoji: "🗓", title: "Your next few steps", lines, links: [{ label: "Open Plan", to: "plan" }] };
}

async function answerFood(s) {
  const pantry = state.pantry.value.map((x) => x.name);
  const slot = s.next || MEAL_SLOTS[0];
  const eng = await need("../lib/meal-engine.js");
  const note = pantry.length ? null : "Add what's in your kitchen to the Pantry and these get much more personal.";
  if (eng && slot.kind === "treat" && eng.suggestTreats) {
    const t = eng.suggestTreats(pantry).slice(0, 3);
    if (t.length) return { emoji: "🍫", title: `Snack Box: ${t[0].treat.name}`, note,
      lines: t.map((x, i) => L(x.treat.emoji || "🍫", x.treat.name, [x.treat.portion, i === 0 && "Portioned, planned, enjoyed — part of the plan."].filter(Boolean).join(" · "))),
      links: [{ label: "Open Food", to: "food" }] };
  }
  if (eng && eng.suggestForSlot) {
    const picks = eng.suggestForSlot(slot.id, pantry, { energy: s.day.energy || "medium", limit: 3 });
    const top = picks[0];
    if (top) {
      const r = top.recipe;
      const lines = [L("⚖️", r.portion || "A plate with protein, carbs and colour"), ...(r.steps || []).slice(0, 4).map((st, i) => L(`${i + 1}.`, st))];
      if (top.missing && top.missing.length) lines.push(L("🧺", `Missing: ${top.missing.join(", ")}`, "Swap it for the closest thing you have, or leave it out."));
      if (picks.length > 1) lines.push(L("↔️", `Or: ${picks.slice(1).map((p) => p.recipe.name).join(" · ")}`));
      return { emoji: r.emoji || slot.emoji, title: `${slot.label}: ${r.name}`, sub: r.minutes ? `${r.minutes} min` : "", lines, note,
        links: [{ label: "Open Food", to: "food" }, { label: "Pantry", to: "food/pantry" }] };
    }
  }
  return { emoji: slot.emoji, title: `${slot.label} idea`, note,
    lines: [L("🍗", "A palm of protein", "Chicken, tuna, turkey mince, Greek yoghurt or beans."), L("🍚", "A fist of carbs", "Rice, wrap, potatoes, toast or oats."), L("🥒", "A handful of colour", "Any veg or fruit you have."), L("🫒", "A thumb of something tasty", "Olive oil, cheese, pesto or a sauce.")],
    links: [{ label: "Open Food", to: "food" }] };
}

async function answerWorkout(s) {
  const mv = await need("../lib/move-data.js");
  if (mv && mv.suggestWorkout) {
    const hair = mv.hairPlan ? mv.hairPlan(s.p.washDay) : null;
    const r = mv.suggestWorkout({ energy: s.day.energy || "medium", equipment: s.p.equipment, health: s.day.health || "ok",
      washDayToday: !!(hair && hair.sweatOk), seed: dateKey() });
    const w = r.primary;
    if (w) {
      const lines = (w.exercises || []).slice(0, 5).map((e) => L("·", e.name, e.dose));
      if (r.gentler) lines.push(L("🍃", `Too much? ${r.gentler.name}`, `${r.gentler.minutes} min, gentler.`));
      if (hair) lines.push(L("💆🏽‍♀️", hair.line));
      return { emoji: w.emoji || "🌿", title: w.name, sub: `${w.minutes} min · ${r.note || ""}`, lines,
        links: [{ label: "Start it", to: `move/${w.id}` }, { label: "Open Move", to: "move" }] };
    }
  }
  const e = s.day.energy || "medium";
  const pick = e === "high" ? ["💪", "30–45 min strength", "Dumbbells or the gym: squats, rows, hip thrusts, presses. Long rests are fine."]
    : e === "medium" ? ["🧘🏽‍♀️", "15–20 min Pilates or strength", "Glute bridges, dead bugs, bird dogs, a plank. Slow and controlled."]
    : ["🍃", "A 10-minute walk", "Fresh air and gentle steps. It counts, fully."];
  return { emoji: pick[0], title: pick[1], lines: [L("·", pick[2]), L("🌙", "Running on empty?", "Rest is training too. A stretch on the bed counts.")], links: [{ label: "Open Move", to: "move" }] };
}

async function answerHobby(s) {
  const joy = await need("../lib/joy-data.js");
  if (joy && joy.suggestHobbies) {
    const ranked = joy.suggestHobbies({ mood: s.day.mood, energy: s.day.energy || "medium", minutes: 15, adopted: state.hobbies.value });
    const top = (joy.topPicks ? joy.topPicks(ranked, 3) : ranked.slice(0, 3));
    const h = top[0] && top[0].hobby;
    if (h) {
      const mine = state.hobbies.value.find((x) => x.refId === h.id);
      const step = h.path && h.path[Math.max(0, ((mine && mine.level) || 1) - 1)];
      const lines = [L("⏱", "5-minute start", h.start5)];
      if (h.practice) lines.push(L("🎯", `Practice · ${h.practice.minutes} min`, h.practice.plan.join(" → ")));
      if (step) lines.push(L("🪜", `Next on your path: ${step.title}`, step.goal));
      if (top.length > 1) lines.push(L("↔️", `Or: ${top.slice(1).map((x) => `${x.hobby.emoji} ${x.hobby.name}`).join(" · ")}`));
      return { emoji: h.emoji, title: h.name, sub: top[0].reason, lines, links: [{ label: "Start 5 minutes", to: `joy/${h.id}` }, { label: "Open Joy", to: "joy" }] };
    }
  }
  const idea = pickDaily(["Sketch one thing on your desk", "One row of crochet, slowly", "Five minutes of guitar or piano", "Read five pages", "Photograph something pretty nearby"], "ask-joy");
  return { emoji: "🎨", title: idea, lines: [L("⏱", "Just five minutes", "Set a timer. Stopping after five still counts.")], links: [{ label: "Open Joy", to: "joy" }] };
}

async function answerReset(s) {
  const rd = await need("../lib/reset-data.js");
  if (rd && rd.next30) {
    const ateRecently = state.mealLogs.value.some((l) => onToday(l.date) && l.status === "eaten" && l.at && s.now - new Date(l.at) < 75 * 60000);
    const steps = rd.next30(s.day, { now: s.now, ateRecently });
    const first = rd.easiestNextStep ? rd.easiestNextStep({ hour: s.now.getHours(), energy: s.day.energy, mood: s.day.mood, waterMl: s.water, waterTarget: s.t.waterMl, ateRecently, now: s.now }) : null;
    return { emoji: "🤍", title: "Your next 30 minutes", sub: "Tiny steps. No shame. One off moment changes nothing.",
      lines: steps.map((x) => L(x.emoji, `${x.when}: ${x.label}`, x.sub)),
      note: first ? `Even easier: ${first.title}` : null,
      links: [{ label: "Open Reset", to: "reset" }, { label: "Breathe with me", to: "reset/breathe" }] };
  }
  return { emoji: "🤍", title: "Your next 30 minutes", sub: "Tiny steps. No shame.",
    lines: [L("💧", "Now: a glass of water + three slow breaths"), L("🍽", "Next: eat something normal if it's been 3 hours"), L("🕯", "Then: clear one surface — just one"), L("✨", "Tiny win: tick it off. That's recovery, and it counts the most.")],
    links: [{ label: "Open Reset", to: "reset" }] };
}

async function answerReview() {
  const ins = await need("../lib/insights.js");
  if (ins && ins.summarize && ins.wins) {
    const s = ins.summarize("week");
    const w = ins.wins(s).slice(0, 4), f = ins.friction ? ins.friction(s)[0] : null, up = ins.oneUpgrade ? ins.oneUpgrade(s) : null;
    const lines = w.map((x) => L(x.emoji, x.text));
    if (f) lines.push(L(f.emoji, f.text, f.fix));
    if (up) lines.push(L(up.emoji || "✨", `One upgrade: ${up.title}`, up.why));
    return { emoji: "🪞", title: `Your week${s.label ? ` · ${s.label}` : ""}`, lines, links: [{ label: "Open reviews", to: "me/reviews" }] };
  }
  const since = dateKey(new Date(Date.now() - 6 * 864e5));
  const xp = state.xp.value.filter((e) => e.date >= since);
  const n = (k) => xp.filter((e) => e.kind === k).length;
  return { emoji: "🪞", title: "Your week so far", lines: [L("🌸", `${xp.reduce((a, e) => a + (e.xp || 0), 0)} XP of showing up`), L("🌿", `Moved ${n("move")} times`), L("🎨", `${n("joy")} joy sessions`), L("🤍", `${n("recovery")} recovery wins`)],
    links: [{ label: "Open reviews", to: "me/reviews" }] };
}

const answerBuilder = (text) => ({ emoji: "🛠", title: text ? "Feature idea, ready to hand over" : "Describe the feature",
  lines: [L("✍️", text ? `“${text.slice(0, 160)}${text.length > 160 ? "…" : ""}”` : "Write your idea in the box above, e.g. “a skincare tracker with a weekly glow check”."),
    L("📐", "ChatGPT or Claude will turn it into a screen map, data model and developer spec, using your app's rules.")] });

const CARE = { emoji: "🤍", title: "You deserve support right now", care: true,
  lines: [L("📞", "Samaritans · 116 123", "Free, any time, day or night. You don't have to be suicidal to call."), L("💬", "Text SHOUT to 85258", "Free, 24/7, if talking feels like too much."), L("🚑", "In danger right now?", "Call 999 or go to A&E.")] };

async function answerFor(kind, s, text = "") {
  if (text && CRISIS.test(text)) return CARE;
  const run = { planner: answerPlanner, food: answerFood, workout: answerWorkout, hobby: answerHobby, reset: answerReset, review: answerReview }[kind];
  if (kind === "builder") return answerBuilder(text);
  if (run) return run(s);
  const t = topicOf(text);
  if (t) { const a = await answerFor(t, s); return { ...a, kicker: "A built-in idea while you ask" }; }
  const a = await answerPlanner(s);
  return { ...a, kicker: "Meanwhile, the next kind thing" };
}
