// Joy — the hobby engine. "Hobbies are a major pillar, equal in importance to
// food and workout." Catalogue + suggestion logic + small pure helpers.
//
// HOBBIES[i] = {
//   id, name, emoji, category: "creative"|"skill"|"restorative"|"social",
//   tone: "sage"|"blush"|"lavender"|"peach"|"sky"|"butter", tagline,
//   moods: [MOODS ids it suits], minEnergy: ENERGY id,
//   start5: "a concrete 5-minute version",
//   practice: { minutes: 20–30, plan: [steps] },
//   deep: { minutes: 60+, idea },
//   path: [{ level: 1..6, title, goal, ideas: [2–3] }],
//   supplies: [..], social: "a social version", why: "what it gives her",
// }
// Records written by views/joy.js:
//   hobbies   { id, refId, name, emoji, category, level, startedAt, minutesTotal,
//               levelBase (minutesTotal when this level began), levelAt, pathDone, resting }
//   hobbyLogs { id, hobbyId, refId, date, minutes, kind: "5min"|"practice"|"deep", note }

import { CREATIVE } from "./joy-hobbies-make.js";
import { SKILL } from "./joy-hobbies-skill.js";
import { RESTORATIVE } from "./joy-hobbies-calm.js";
import { SOCIAL } from "./joy-hobbies-social.js";
import { dateKey, startOfWeek, addDays, seeded } from "./utils.js";

export const HOBBIES = [...CREATIVE, ...SKILL, ...RESTORATIVE, ...SOCIAL];
export const hobbyRef = (id) => HOBBIES.find((h) => h.id === id) || null;

export const CATEGORY_META = {
  creative:    { id: "creative",    label: "Creative",    emoji: "🎨", tone: "blush",  blurb: "Make something that didn't exist this morning." },
  skill:       { id: "skill",       label: "Skill-based", emoji: "🎯", tone: "butter", blurb: "Get a little better, on purpose." },
  restorative: { id: "restorative", label: "Restorative", emoji: "🌿", tone: "sage",   blurb: "Fill the cup back up." },
  social:      { id: "social",      label: "Social",      emoji: "💌", tone: "peach",  blurb: "Joy that's better shared." },
};
export const CATEGORIES = Object.values(CATEGORY_META);

/** The three ways into any hobby. */
export const KIND_META = {
  "5min":   { id: "5min",     label: "5-minute start", short: "5 min",    emoji: "🌱", tone: "sage",     line: "Tiny on purpose. Starting is the whole skill." },
  practice: { id: "practice", label: "Practice",       short: "Practice", emoji: "🌿", tone: "lavender", line: "A proper little session with a shape." },
  deep:     { id: "deep",     label: "Deep session",   short: "Deep",     emoji: "🌸", tone: "peach",    line: "For slow evenings and free afternoons." },
};

/** Progression levels (each hobby has its own 6-step path). */
export const LEVEL_NAMES = ["", "Curious", "Beginner", "Practising", "Growing", "Confident", "Flourishing"];
export const MAX_LEVEL = 6;
/** Gentle practice-minute guide per level (for the progress bar; the goal is what levels you up). */
export const LEVEL_MINUTES = [0, 60, 150, 300, 480, 720, 1000];
export const WEEKLY_TARGET = 90;

export const TIME_OPTIONS = [
  { id: 5,  label: "5 min" },
  { id: 15, label: "15 min" },
  { id: 30, label: "30 min" },
  { id: 60, label: "1 hour" },
];

/** Gentle nudges. Never pressure, never guilt. */
export const JOY_PROMPTS = [
  "Joy isn't a reward for finishing everything. It's part of the plan.",
  "Five minutes counts. Five minutes is how every hobby starts.",
  "You don't have to be good at it. You only have to enjoy it.",
  "A hobby is rest with a shape.",
  "Soft day? Pick the softest one. Joy still counts on soft days.",
  "Hands busy, mind soft.",
  "Missed a week? The yarn doesn't mind. Pick it back up.",
  "Your hobbies matter as much as your meals and your workouts.",
  "Make something tiny today. Tiny is allowed.",
  "Progress in a hobby is quiet proof you can grow at anything.",
  "Scrolling is resting your thumbs. A hobby is resting you.",
  "Curiosity first, consistency later. It comes on its own.",
];

const E = { depleted: 0, low: 1, medium: 2, high: 3 };

const MOOD_REASON = {
  radiant: "rides your glow",
  calm: "keeps the calm going",
  okay: "a gentle lift for an okay day",
  low: "soft enough for a low day",
  foggy: "easy focus for a foggy head",
  anxious: "soothing for an anxious mind",
};

/** The right-sized way in for the time available: ≤7 → 5-min, ≤35 → practice, else deep. */
export function entryFor(h, minutes = 5) {
  if (minutes <= 7) return { kind: "5min", minutes: 5, text: h.start5 };
  if (minutes <= 35) {
    const m = Math.min(h.practice.minutes, Math.max(10, minutes));
    return { kind: "practice", minutes: m, text: h.practice.plan[0], plan: h.practice.plan };
  }
  return { kind: "deep", minutes: Math.min(h.deep.minutes, Math.max(45, minutes)), text: h.deep.idea };
}

/** The entry for a specific kind (hobby page). */
export function entryOfKind(h, kind) {
  if (kind === "practice") return { kind, minutes: h.practice.minutes, text: h.practice.plan[0], plan: h.practice.plan };
  if (kind === "deep") return { kind, minutes: h.deep.minutes, text: h.deep.idea };
  return { kind: "5min", minutes: 5, text: h.start5 };
}

/**
 * Rank hobbies for right now.
 * @param {{mood?:string, energy?:string, minutes?:number, category?:string, adopted?:Array<{refId,level}>}} o
 * @returns {Array<{hobby, score, entry, reason, adopted}>}
 */
export function suggestHobbies({ mood, energy = "medium", minutes = 15, category, adopted = [], seed = dateKey() } = {}) {
  const have = E[energy] ?? 2;
  const mine = new Map(adopted.filter((a) => !a.resting).map((a) => [a.refId, a]));
  return HOBBIES
    .filter((h) => !category || category === "all" || h.category === category)
    .map((h) => {
      let score = 0;
      const why = [];
      if (mood && h.moods.includes(mood)) { score += 3; why.push(MOOD_REASON[mood]); }
      // a 5-minute start asks for one level less energy than the hobby normally needs
      const need = Math.max(0, E[h.minEnergy] - (minutes <= 7 ? 1 : 0));
      if (have < need) score -= 3.5 * (need - have);
      else {
        score += 1;
        if (have <= 1 && h.category === "restorative") { score += 1.5; why.push(have === 0 ? "asks almost nothing of you" : "low-effort and kind"); }
        if (have >= 2 && (h.category === "skill" || h.category === "social")) score += 0.6;
        if (have === 3 && h.minEnergy === "medium") score += 0.6;
      }
      if (minutes >= 45 && h.category === "social") score += 0.5;
      const a = mine.get(h.id);
      if (a) { score += 1.6; why.unshift(`one of yours · level ${a.level || 1}`); }
      score += seeded(seed + h.id + (mood || "") + energy + minutes) * 1.3;
      return { hobby: h, score, entry: entryFor(h, minutes), reason: why.slice(0, 2).join(" · ") || "something new to try", adopted: !!a };
    })
    .sort((x, y) => y.score - x.score);
}

/** Top n picks with variety: at most `perCategory` from any one category. */
export function topPicks(ranked, n = 3, perCategory = 2) {
  const out = [], per = {};
  for (const r of ranked) {
    const c = r.hobby.category;
    if ((per[c] || 0) >= perCategory) continue;
    out.push(r); per[c] = (per[c] || 0) + 1;
    if (out.length >= n) break;
  }
  return out;
}

/* ───────────── small pure helpers (records in, numbers out) ───────────── */

export const weekStartKey = (d = new Date()) => dateKey(startOfWeek(d));
export const weekKeys = (d = new Date()) => Array.from({ length: 7 }, (_, i) => dateKey(addDays(startOfWeek(d), i)));

export function minutesThisWeek(logs, d = new Date()) {
  const from = weekStartKey(d);
  const to = dateKey(addDays(startOfWeek(d), 6));
  return logs.reduce((s, l) => (l.date >= from && l.date <= to ? s + (Number(l.minutes) || 0) : s), 0);
}
/** Minutes per day Mon..Sun for the current week. */
export function weekByDay(logs, d = new Date()) {
  const keys = weekKeys(d);
  return keys.map((k) => logs.filter((l) => l.date === k).reduce((s, l) => s + (Number(l.minutes) || 0), 0));
}

/** Progress inside the current level, as a gentle guide. */
export function levelProgress(rec) {
  const level = Math.min(MAX_LEVEL, rec?.level || 1);
  const need = LEVEL_MINUTES[level] || 60;
  const into = Math.max(0, (rec?.minutesTotal || 0) - (rec?.levelBase || 0));
  return { level, into, need, pct: Math.min(1, into / need), ready: into >= need };
}

export function fmtMinutes(m) {
  const n = Math.round(Number(m) || 0);
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60), r = n % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}
