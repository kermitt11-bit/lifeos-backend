// Bloom — the progression engine. "A calm RPG instead of a guilt simulator."
//
// Everything good feeds XP: checking in, eating regularly, moving, hobbies,
// habits, journaling, resetting your room — and above all, RECOVERING after
// an off moment, which is worth the most. XP never goes down.

import { state, upsert } from "./store.js";
import { dateKey, parseKey, lastNDays, softStreak, addDays, diffDays } from "./utils.js";
import { toast } from "./toast.js";

/** XP kinds and their default values. */
export const XP = {
  checkin:  { xp: 5,  label: "Checked in",        emoji: "🌤" },
  water:    { xp: 2,  label: "Water",             emoji: "💧" },
  meal:     { xp: 8,  label: "Nourished",         emoji: "🍓" },
  snackbox: { xp: 4,  label: "Snack box, portioned", emoji: "🍫" },
  move:     { xp: 15, label: "Moved",             emoji: "🌿" },
  joy:      { xp: 12, label: "Joy time",          emoji: "🎨" },
  habit:    { xp: 6,  label: "Habit",             emoji: "✅" },
  task:     { xp: 5,  label: "Task done",         emoji: "☑️" },
  plan:     { xp: 4,  label: "Plan adjusted",     emoji: "🗓" },  // moving/skipping is a skill, not a failure
  journal:  { xp: 10, label: "Journaled",         emoji: "📓" },
  room:     { xp: 10, label: "Room reset",        emoji: "🕯" },
  sleep:    { xp: 6,  label: "Sleep logged",      emoji: "🌙" },
  recovery: { xp: 25, label: "Recovery win",      emoji: "🤍" },   // the most valuable thing you can do
  review:   { xp: 15, label: "Reflected",         emoji: "🪞" },
  glow:     { xp: 6,  label: "Glow check-in",     emoji: "✨" },
  win:      { xp: 8,  label: "Win noted",         emoji: "🏅" },
};

/**
 * Award XP. `dedupeKey` makes it idempotent (e.g. "water:2026-12-01:3").
 * Returns the event, or null if already awarded.
 */
export async function award(kind, { xp, label, dedupeKey, meta, silent } = {}) {
  const def = XP[kind] || { xp: 5, label: kind, emoji: "✨" };
  const id = dedupeKey ? `xp:${dedupeKey}` : undefined;
  if (id && state.xp.value.some((e) => e.id === id)) return null;
  const before = levelInfo().level;
  const ev = await upsert("xp", {
    id, kind, xp: xp ?? def.xp, label: label || def.label, date: dateKey(), at: new Date().toISOString(), meta: meta || null,
  });
  if (!silent) {
    const after = levelInfo().level;
    if (after > before) toast(`Level ${after} · ${stageFor(after).name} ${stageFor(after).emoji}`, { tone: "bloom", ms: 4200 });
    else toast(`+${ev.xp} XP · ${ev.label}`, { tone: "bloom", icon: def.emoji });
  }
  return ev;
}

export function totalXP() { return state.xp.value.reduce((s, e) => s + (e.xp || 0), 0); }

/** XP needed to go from level n to n+1: gentle curve, first levels come quickly. */
export const xpForLevel = (n) => Math.round(60 + 40 * Math.pow(n - 1, 1.35));

export function levelInfo(xp = totalXP()) {
  let level = 1, floor = 0;
  while (xp >= floor + xpForLevel(level)) { floor += xpForLevel(level); level += 1; }
  const need = xpForLevel(level);
  return { level, xp, into: xp - floor, need, pct: (xp - floor) / need, stage: stageFor(level) };
}

/** Identity stages — who you're becoming, not a score. */
export const STAGES = [
  { from: 1,  name: "Seedling",  emoji: "🌱", line: "Something is starting. That's the hardest part." },
  { from: 3,  name: "Sprout",    emoji: "🌿", line: "You keep coming back. That's the whole secret." },
  { from: 6,  name: "Bud",       emoji: "🌷", line: "Routines are taking root. Bad days don't knock you over now." },
  { from: 10, name: "Bloom",     emoji: "🌸", line: "This is who you are now: someone who shows up gently." },
  { from: 15, name: "Garden",    emoji: "🌼", line: "Your systems hold you. You tend them; they tend you." },
  { from: 22, name: "Sanctuary", emoji: "🕊", line: "Calm is your default. Recovery is second nature." },
];
export function stageFor(level) {
  let s = STAGES[0];
  for (const st of STAGES) if (level >= st.from) s = st;
  return s;
}
export function nextStage(level) { return STAGES.find((s) => s.from > level) || null; }

/** Dates (YYYY-MM-DD) on which an XP event of `kind` happened. */
export function daysWith(kind) {
  const set = new Set();
  for (const e of state.xp.value) if (!kind || e.kind === kind || (Array.isArray(kind) && kind.includes(e.kind))) set.add(e.date);
  return [...set];
}
/** Soft streak for a kind (one grace day per week). */
export const streakOf = (kind) => softStreak(daysWith(kind));
/** "Showing up" streak: any XP at all on a day. */
export const showUpStreak = () => softStreak(daysWith(null));

export function xpOn(key = dateKey()) {
  return state.xp.value.filter((e) => e.date === key).reduce((s, e) => s + e.xp, 0);
}
export function xpByDay(n = 14) {
  return lastNDays(n).map((k) => ({ key: k, xp: xpOn(k) }));
}
export function countKind(kind, sinceDays = 7) {
  const since = dateKey(addDays(new Date(), -(sinceDays - 1)));
  return state.xp.value.filter((e) => e.kind === kind && e.date >= since).length;
}
export function recoveryWins() { return state.xp.value.filter((e) => e.kind === "recovery").length; }
export function daysSinceStart() {
  const first = state.xp.value.reduce((m, e) => (!m || e.date < m ? e.date : m), null);
  return first ? diffDays(new Date(), parseKey(first)) + 1 : 0;
}
