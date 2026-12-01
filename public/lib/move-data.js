// Move — the hybrid fitness engine. Pure functions + data, no UI (safe to import
// from Home, Plan, Ask or node tests).
//
// Her rule (master prompt): "generate a workout based on energy, equipment and time.
//   Low energy = gentle movement or walking. Medium energy = 15 to 20 minutes.
//   High energy = 30 to 45 minutes."
// Plus: lazy-gym days, treadmill incline walks, Pilates, dumbbell strength,
// period / crash mode, 15-minute emergency workouts, and curly-hair logistics
// (sweaty sessions on or just before wash day).

import { WORKOUTS_A } from "./move-workouts.js";
import { WORKOUTS_B } from "./move-workouts-2.js";

/** Every workout. { id, name, emoji, mode, energy, minutes, equipment, where, sweat, focus, exercises:[{name,dose,cue}], why } */
export const WORKOUTS = [...WORKOUTS_A, ...WORKOUTS_B];
export const workoutById = (id) => WORKOUTS.find((w) => w.id === id) || null;

/** Training modes. tone = design-system tone (sage | blush | lavender | peach | sky | butter). */
export const MODES = {
  strength:   { id: "strength",  label: "Strength",       emoji: "🏋🏽‍♀️", tone: "sage",     blurb: "Dumbbells & machines. Progressive, posture-proud — the toning engine." },
  pilates:    { id: "pilates",   label: "Pilates",        emoji: "🧘🏽‍♀️", tone: "lavender", blurb: "Mat & wall. Core, glutes, posture, barely a sweat." },
  incline:    { id: "incline",   label: "Incline walk",   emoji: "⛰",   tone: "peach",    blurb: "Treadmill hills. 12% · 5 km/h, podcast on." },
  "lazy-gym": { id: "lazy-gym",  label: "Lazy gym",       emoji: "🛋",   tone: "butter",   blurb: "Go, walk, stretch, maybe sauna. Showing up is the workout." },
  walk:       { id: "walk",      label: "Walks",          emoji: "🚶🏽‍♀️", tone: "sky",      blurb: "Fresh air, daylight, a mood reset." },
  dance:      { id: "dance",     label: "Dance",          emoji: "💃🏽",  tone: "blush",    blurb: "Kitchen disco. Joy first, cardio by accident." },
  mobility:   { id: "mobility",  label: "Mobility",       emoji: "🌊",   tone: "sky",      blurb: "Unknot the desk body: hips, back, shoulders." },
  emergency:  { id: "emergency", label: "15-min emergency", emoji: "⏱", tone: "butter",   blurb: "No kit, anywhere, right now. Keeps the habit alive." },
  period:     { id: "period",    label: "Period / crash", emoji: "🌸",   tone: "blush",    blurb: "Warm, gentle, cramp-friendly. Moving at all is the win." },
};
export const MODE_ORDER = ["strength", "pilates", "incline", "lazy-gym", "walk", "dance", "mobility", "emergency", "period"];
export const modeFor = (id) => MODES[id] || { id, label: id || "Movement", emoji: "🌿", tone: "sage", blurb: "" };

/** Focus tag → tag colour class. */
export const FOCUS_TONE = { glutes: "blush", core: "lav", "full body": "sage", posture: "sky", arms: "peach", toning: "butter" };

export const SWEAT = { low: 1, medium: 2, high: 3 };
export const SWEAT_LABEL = { low: "Low sweat", medium: "Some sweat", high: "Sweaty" };

/* ───────────── energy rule ───────────── */

const LEVEL = { low: 1, medium: 2, high: 3 };
const LEVELS = ["low", "medium", "high"];

/** Duration band per energy level — straight from her master prompt. */
export const ENERGY_BANDS = {
  low:    { min: 5,  max: 20, line: "Low energy = gentle movement or a walk. Anything counts today." },
  medium: { min: 15, max: 20, line: "Steady energy = 15–20 minutes. Short and sweet." },
  high:   { min: 30, max: 45, line: "Glowing = 30–45 minutes. Make it count, then rest." },
};

/** ENERGY id (depleted | low | medium | high) + health → "low" | "medium" | "high". Tired = one notch gentler. */
export function energyLevel(energy = "medium", health = "ok") {
  let lv = energy === "depleted" || energy === "low" ? 1 : energy === "high" ? 3 : 2;
  if (health === "tired") lv = Math.max(1, lv - 1);
  return LEVELS[lv - 1];
}

/** The time chip to pre-select for an energy level (she can always change it). */
export function defaultMinutes(energy, health) {
  return { low: 20, medium: 20, high: 45 }[energyLevel(energy, health)];
}

/* ───────────── kit + place ───────────── */

/** Equipment actually usable: "none" always; a full gym implies dumbbells, mats, bands and treadmills. */
export function kitFor(where = "home", equipment = []) {
  const kit = new Set(["none", ...(equipment || [])]);
  if (where !== "gym") kit.delete("gym");
  if (where === "gym" && kit.has("gym")) ["dumbbells", "mat", "band", "treadmill"].forEach((k) => kit.add(k));
  return kit;
}
/** Default equipment chips for a place, from her prefs.equipment. */
export function defaultKit(where, prefsEquipment = []) {
  const have = (prefsEquipment && prefsEquipment.length ? prefsEquipment : ["mat", "dumbbells"]).filter((e) => e !== "none");
  if (where === "gym") return [...new Set([...have, "gym", "treadmill"])];
  return have.filter((e) => e !== "gym" && e !== "treadmill");
}
export const fitsKit = (w, kit) => w.equipment.every((e) => e === "none" || kit.has(e));
export const fitsWhere = (w, where) => (where === "gym" ? true : w.where !== "gym");

/* ───────────── curly hair ───────────── */

export const WEEKDAYS = [
  { id: "mon", label: "Monday", short: "M" }, { id: "tue", label: "Tuesday", short: "T" },
  { id: "wed", label: "Wednesday", short: "W" }, { id: "thu", label: "Thursday", short: "T" },
  { id: "fri", label: "Friday", short: "F" }, { id: "sat", label: "Saturday", short: "S" },
  { id: "sun", label: "Sunday", short: "S" },
];
/** Monday-first index (0 = Monday) of a Date. */
export const weekdayIndex = (d = new Date()) => (new Date(d).getDay() + 6) % 7;

/**
 * Wash-day planning. Sweaty sessions are best ON wash day or the day BEFORE it
 * (you wash the sweat out); other days lean Pilates, walks and low-sweat strength.
 */
export function hairPlan(washDay = "sun", date = new Date()) {
  let wi = WEEKDAYS.findIndex((d) => d.id === washDay);
  if (wi < 0) wi = 6;
  const before = (wi + 6) % 7;
  const ti = weekdayIndex(date);
  const today = ti === wi ? "wash" : ti === before ? "eve" : "other";
  const wash = WEEKDAYS[wi], eve = WEEKDAYS[before];
  const lines = {
    wash: `It's wash day — the perfect day for your sweatiest session. Move first, wash after.`,
    eve: `Tomorrow's wash day, so today's great for a sweaty one. Pineapple your curls and go for it.`,
    other: `Low-sweat day for your curls: Pilates, walks, or strength with longer rests. Satin scrunchie on standby.`,
  };
  return {
    washDay: wash.id, washLabel: wash.label, eveLabel: eve.label,
    today, sweatOk: today !== "other", line: lines[today],
    week: WEEKDAYS.map((d, i) => ({ ...d, sweaty: i === wi || i === before, wash: i === wi, today: i === ti })),
  };
}

/* ───────────── doses ───────────── */

/** Seconds for a timed dose ("40s on / 20s off", "10 min @ 12% · 5 km/h", "30s per side", "1 min"), else null. */
export function doseSeconds(dose = "") {
  const s = String(dose).toLowerCase();
  if (/^\s*\d+\s*[×x]\s*\d+\s*(per|$|\s)/.test(s) && !/[×x]\s*\d+\s*s\b/.test(s)) return null; // "3 × 12" = reps
  const sec = s.match(/(\d+)\s*(?:s|sec|secs|seconds)\b/);
  const min = s.match(/(\d+(?:\.\d+)?)\s*(?:–\s*\d+\s*)?(?:min|mins|minutes)\b/);
  if (min && (!sec || s.indexOf(min[0]) < s.indexOf(sec[0]))) return Math.round(parseFloat(min[1]) * 60);
  if (sec) return Number(sec[1]);
  return null;
}

/* ───────────── the suggestion engine ───────────── */

/** How much each mode suits each energy level (0–3). */
const MODE_PREF = {
  low:    { walk: 3, mobility: 2.6, "lazy-gym": 2.6, pilates: 2.2, incline: 2, dance: 1.6, period: 0.4, strength: 0, emergency: 0 },
  medium: { strength: 2.6, pilates: 2.6, incline: 2.2, emergency: 2, "lazy-gym": 1.8, dance: 1.6, walk: 1.6, mobility: 0.6, period: 0 },
  high:   { strength: 3, incline: 2.6, pilates: 2, "lazy-gym": 2.2, dance: 1.6, walk: 1.4, emergency: 0, mobility: 0, period: 0 },
};
const PERIOD_PREF = { period: 4, walk: 2, mobility: 2, pilates: 1.2, dance: 0.5 };

function seeded(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * suggestWorkout({ energy, minutes, equipment, where, health, washDayToday, recentIds, favIds, seed })
 *   → { primary, gentler, alternatives:[w, w], level, band, minutes, note, short, rest, sweatOk }
 * energy: ENERGY id; minutes: time she has; equipment: EQUIPMENT ids; where: "home" | "gym";
 * health: HEALTH_MODES id; washDayToday: true on wash day or the day before (sweaty is fine).
 */
export function suggestWorkout({
  energy = "medium", minutes, equipment = ["none"], where = "home", health = "ok",
  washDayToday = false, recentIds = [], favIds = [], seed = "",
} = {}) {
  const level = energyLevel(energy, health);
  const band = ENERGY_BANDS[level];
  const time = Number(minutes) || defaultMinutes(energy, health);
  const kit = kitFor(where, equipment);
  const sweatOk = !!washDayToday;
  const pool = WORKOUTS.filter((w) => !w.rest && fitsKit(w, kit) && fitsWhere(w, where));

  if (health === "sick") {
    const rest = workoutById("rest-restore");
    const alts = ["period-bed-10", "walk-reset-10"].map(workoutById).filter(Boolean);
    return { primary: rest, gentler: null, alternatives: alts, level: "low", band: ENERGY_BANDS.low, minutes: time,
      note: "Rest is training too. If you're on the mend, these are the gentlest options.", short: false, rest: true, sweatOk };
  }

  const isPeriod = health === "period";
  const prefs = isPeriod ? PERIOD_PREF : MODE_PREF[level];
  let base = isPeriod
    ? pool.filter((w) => w.mode === "period" || (w.sweat === "low" && w.energy === "low" && ["walk", "mobility", "pilates", "dance"].includes(w.mode)))
    : pool;
  if (!base.length) base = pool;

  // 1) in-band: the right energy AND a duration inside her rule, within the time she has.
  const lvl = isPeriod ? (LEVEL[level] >= 2 ? "medium" : "low") : level;
  const bnd = ENERGY_BANDS[lvl];
  let cands = base.filter((w) => w.energy === lvl && w.minutes >= bnd.min && w.minutes <= Math.min(bnd.max, time));
  if (isPeriod && lvl === "medium") cands = cands.concat(base.filter((w) => w.energy === "low" && w.minutes <= time && w.mode === "period"));
  let short = false;
  // 2) short on time: the best of this level (or one gentler) that fits.
  if (!cands.length) {
    short = time < bnd.min;
    cands = base.filter((w) => LEVEL[w.energy] <= LEVEL[lvl] && LEVEL[w.energy] >= LEVEL[lvl] - 1 && w.minutes <= time);
  }
  // 3) anything that fits the time, then anything at all.
  if (!cands.length) cands = base.filter((w) => w.minutes <= time);
  if (!cands.length) cands = [...base].sort((a, b) => a.minutes - b.minutes).slice(0, 3);

  const target = short ? time : Math.min(bnd.max, time);
  const day = seed || new Date().toISOString().slice(0, 10);
  const score = (w) => {
    let s = prefs[w.mode] ?? 0.5;
    s += w.where === where ? 1.4 : w.where === "either" ? 0.9 : where === "gym" ? -1.2 : 0;
    if (where === "gym" && w.mode === "walk") s -= 1.5; // at the gym, the treadmill is the walk
    if (!sweatOk) s += w.sweat === "high" ? -3 : w.sweat === "medium" ? -0.8 : 0.3;
    else s += w.sweat === "high" ? 1.4 : w.sweat === "medium" ? 0.5 : 0;
    s -= Math.abs(w.minutes - target) / (short ? 4 : 10);
    if (health === "lowmood" && (w.mode === "walk" || w.mode === "dance")) s += 2;
    if (recentIds.includes(w.id)) s -= 1.5;
    if (favIds.includes(w.id)) s += 0.5;
    return s + seeded(day + w.id) * 1.5;
  };
  const ranked = cands.map((w) => [score(w), w]).sort((a, b) => b[0] - a[0]).map((p) => p[1]);
  const primary = ranked[0];

  // "Too much? Try this": a notch down in energy, shorter, lower sweat. Chosen first — it matters most.
  const gentlePool = base.filter((w) => w.id !== primary.id && w.minutes <= primary.minutes && (isPeriod || w.mode !== "period")
    && (LEVEL[w.energy] < LEVEL[primary.energy] || w.minutes < primary.minutes) && SWEAT[w.sweat] <= SWEAT[primary.sweat]);
  const gentleScore = (w) => (LEVEL[primary.energy] - LEVEL[w.energy]) * 1.5 + (w.sweat === "low" ? 1 : 0)
    + (w.mode === "walk" || w.mode === "mobility" || w.mode === "period" ? 0.8 : 0)
    + (w.where === where ? 1.2 : w.where === "either" ? 0.6 : 0) - (where === "gym" && w.mode === "walk" ? 1 : 0)
    - Math.abs(w.minutes - Math.max(5, primary.minutes / 2)) / 10 + seeded(day + "g" + w.id) * 0.6;
  const gentler = gentlePool.map((w) => [gentleScore(w), w]).sort((a, b) => b[0] - a[0]).map((p) => p[1])[0] || null;

  // Alternatives: different modes from the primary (and each other) where possible.
  const rest = ranked.slice(1).filter((w) => w !== gentler);
  const alternatives = [];
  for (const w of rest) {
    if (alternatives.length >= 2) break;
    if (w.mode !== primary.mode && !alternatives.some((a) => a.mode === w.mode)) alternatives.push(w);
  }
  for (const w of rest) if (alternatives.length < 2 && !alternatives.includes(w)) alternatives.push(w);

  const note = isPeriod ? "Period mode: warm, gentle, cramp-friendly."
    : short ? `Only ${time} minutes? Here's the best fit — short still counts.`
    : health === "tired" ? "You're tired, so we've gone one notch gentler."
    : bnd.line;
  return { primary, gentler, alternatives, level: lvl, band: bnd, minutes: time, note, short, rest: false, sweatOk };
}

/** Workouts for a mode tile. "period" also includes every gentle, low-sweat, low-energy option (crash mode). */
export function workoutsForMode(mode) {
  const list = mode === "period"
    ? WORKOUTS.filter((w) => w.mode === "period" || (w.energy === "low" && w.sweat === "low"))
    : WORKOUTS.filter((w) => w.mode === mode && !w.rest);
  return list.sort((a, b) => (a.mode === mode ? 0 : 1) - (b.mode === mode ? 0 : 1) || a.minutes - b.minutes);
}

/* ───────────── JustFit import ───────────── */

/**
 * Best-effort parse of a pasted JustFit session summary.
 * → { name, minutes, kcal, exercises:[{name, reps}] }
 */
export function parseJustFit(text = "") {
  const raw = String(text || "").replace(/\r/g, "");
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  let minutes = null, kcal = null;

  const m1 = raw.match(/(\d+(?:\.\d+)?)[ \t]*(?:min|mins|minutes)\b/i);
  const clock = raw.match(/(?:duration|time|total|length)[^\d\n]{0,14}(\d{1,2}):(\d{2})(?::(\d{2}))?/i)
    || raw.match(/\b(\d{1,2}):(\d{2})(?::(\d{2}))?\b/);
  if (m1) minutes = Math.round(parseFloat(m1[1]));
  else if (clock) {
    const [a, b, c] = [clock[1], clock[2], clock[3]].map((x) => (x === undefined ? undefined : Number(x)));
    minutes = c !== undefined ? a * 60 + b + (c >= 30 ? 1 : 0) : a + (b >= 30 ? 1 : 0);
  }
  const k1 = raw.match(/(\d{1,4}(?:\.\d+)?)[ \t]*(?:kcal|cals?|calories)\b/i)
    || raw.match(/(?:calories|kcal|energy|active)[^\d\n]{0,14}(\d{1,4}(?:\.\d+)?)/i);
  if (k1) kcal = Math.round(parseFloat(k1[1]));

  const statLine = /(\d+\s*(?:min|mins|minutes|kcal|cals?|calories)\b)|(^\d{1,2}:\d{2})|(\b(?:duration|calories|kcal|time|heart rate|bpm|steps|exercises?|moves|completed?|total)\b\s*[:\-]?\s*\d)/i;
  const chrome = /^(just\s?fit|justfit app|workout (?:completed?|done|summary|finished)|great (?:job|work)|well done|congrat|you did it|nice work|summary|share|today|done|keep it up|day \d+$|\d+\s*\/\s*\d+$)/i;
  const bullet = /^(?:[-•·*▪︎◦]|\d+[.)])\s*/;
  const doseRe = /^(.*?[a-z].*?)\s*(?:[-–—:|·,]\s*|\s+)((?:[×x]\s*\d+)|(?:\d+\s*(?:[×x]\s*\d+|reps?|s|sec|secs|seconds|min|mins)\b)|(?:\d{1,2}:\d{2}))(.*)$/i;

  let name = "";
  const exercises = [];
  for (const line of lines) {
    const clean = line.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "").trim();
    if (!clean) continue;
    const isBullet = bullet.test(clean);
    const body = clean.replace(bullet, "").trim();
    if (!name && !isBullet && !statLine.test(clean) && !chrome.test(clean) && /[a-z]/i.test(clean) && clean.length <= 70) {
      name = clean.replace(/^(?:workout|session|class|course|plan)\s*[:\-]\s*/i, "").trim();
      continue;
    }
    if (chrome.test(body) || (!isBullet && statLine.test(clean) && !doseRe.test(body))) continue;
    const d = body.match(doseRe);
    if (d && !/^(duration|calories|kcal|time|total)/i.test(d[1])) exercises.push({ name: d[1].trim(), reps: (d[2] + (d[3] || "")).trim() });
    else if (isBullet && /[a-z]/i.test(body)) exercises.push({ name: body, reps: "" });
  }
  return { name: name || "JustFit workout", minutes, kcal, exercises: exercises.slice(0, 40) };
}
