// Daily Flow — the "what version of today are we running?" engine and the
// "what should I do right now?" brain. Pure, rule-based and offline.
// Home owns the screen; Plan, Food, Reset… may import any of this.
//
//   import { currentMode, nextBestAction, todayActions, insightFor } from "../lib/flow.js";
//   const a = nextBestAction();   // { emoji, title, why, cta, route, kind, ref? }
//   go(a.route);

import { state, getDay } from "./store.js";
import {
  dateKey, parseKey, addDays, clamp, timePeriod, nowMinutes, hhmmToMinutes,
  pickDaily, fmtHours, moodFor,
} from "./utils.js";
import { MEAL_SLOTS } from "./profile.js";
import { streakOf, showUpStreak } from "./bloom.js";

/* ───────────── routines ───────────── */

export const MORNING_RESET = [
  { id: "water",    label: "Glass of water before your phone", sub: "Hydrate first, scroll later.", est: "1 min" },
  { id: "daylight", label: "Curtains open, daylight in",       sub: "Two minutes by the window wakes your body clock.", est: "2 min" },
  { id: "stretch",  label: "3-minute stretch",                 sub: "Reach, fold, roll the shoulders. That's it.", est: "3 min" },
  { id: "focus",    label: "Set ONE focus for today",          sub: "Just one. The rest is a bonus.", est: "1 min" },
  { id: "bed",      label: "Make the bed",                     sub: "A tidy bed is a calm room in one move.", est: "2 min" },
  { id: "glow",     label: "Skincare + curl refresh",          sub: "Water spritz, a little leave-in, SPF.", est: "5 min" },
];

export const EVENING_WINDDOWN = [
  { id: "lamps",    label: "Lamps on, big light off",          sub: "Warm light tells your body the day is closing.", est: "now" },
  { id: "prep",     label: "Tomorrow's outfit + bag ready",    sub: "Morning-you will be so grateful.", est: "5 min" },
  { id: "tidy",     label: "5-minute tidy",                    sub: "Clothes away, cups to the kitchen, one surface clear.", est: "5 min" },
  { id: "skincare", label: "Skincare",                         sub: "Cleanse, moisturise, bonnet or silk for the curls.", est: "5 min" },
  { id: "journal",  label: "One journal line",                 sub: "What felt like enough today?", est: "2 min" },
  { id: "phone",    label: "Phone across the room",            sub: "Alarm set, screen down, out of reach.", est: "1 min" },
];

/** Minimum Viable Day: exactly five tiny things. That's a full day. */
export const MVD_ITEMS = [
  { id: "water",   label: "3 glasses of water, spread out", sub: "Morning, midday, evening. That's it." },
  { id: "meal",    label: "One protein-led meal",          sub: "Chicken wrap, yoghurt bowl, beans on toast — all count." },
  { id: "move",    label: "10 minutes of any movement",    sub: "A walk to the shop counts. So does stretching in bed." },
  { id: "surface", label: "Clear one surface",             sub: "Bedside table, desk or sink. Just one." },
  { id: "feel",    label: "Note how you actually feel",    sub: "One word is enough. No judgment." },
];

/** Which routine steps show in each mode — lower capacity, fewer steps. */
const ROUTINE_BY_MODE = {
  morning: { flow: null, soft: ["water", "daylight", "stretch", "focus"], battery: ["water", "daylight", "focus"], mvd: [] },
  evening: { flow: null, soft: ["lamps", "prep", "skincare", "phone"], battery: ["lamps", "skincare", "phone"], mvd: ["lamps", "phone"] },
};
export function routineFor(which = "morning", mode = "flow") {
  const all = which === "evening" ? EVENING_WINDDOWN : MORNING_RESET;
  const ids = ROUTINE_BY_MODE[which]?.[mode];
  return ids ? all.filter((s) => ids.includes(s.id)) : all;
}

/* ───────────── small data helpers ───────────── */

/** True if a stored date (either "YYYY-MM-DD" or an ISO string) falls on `key`. */
export function onDay(value, key = dateKey()) {
  if (!value) return false;
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s === key;
  const d = new Date(s);
  return !isNaN(d) && dateKey(d) === key;
}

const targets = () => ({ waterMl: 2000, sleepH: 8, steps: 8000, glassMl: 250, ...(state.prefs.value.targets || {}) });

/** Water so far vs where a gentle pace would be by now (07:00 → 21:00). */
export function waterPace(now = new Date(), day = getDay(dateKey(now))) {
  const t = targets();
  const have = Number(day.waterMl) || 0;
  const frac = clamp((nowMinutes(now) - 7 * 60) / (14 * 60), 0, 1);
  const expected = Math.round(t.waterMl * frac);
  return {
    have, expected, target: t.waterMl, glassMl: t.glassMl,
    glasses: Math.floor(have / t.glassMl), goalGlasses: Math.max(1, Math.round(t.waterMl / t.glassMl)),
    behind: expected - have >= t.glassMl,
  };
}

/** Today's meal rhythm: which slot is open now, what's logged, what's next. */
export function mealMoment(now = new Date()) {
  const key = dateKey(now), m = nowMinutes(now);
  const logs = state.mealLogs.value.filter((l) => onDay(l.date, key));
  const slots = MEAL_SLOTS.map((s, i) => {
    const t = hhmmToMinutes(s.time);
    const nextT = i < MEAL_SLOTS.length - 1 ? hhmmToMinutes(MEAL_SLOTS[i + 1].time) : 22 * 60 + 30;
    const mine = logs.filter((l) => l.slot === s.id);
    const eaten = mine.find((l) => l.status === "eaten") || null;
    const skipped = mine.find((l) => l.status === "skipped") || null;
    const planned = mine.find((l) => l.status === "planned") || null;
    // A main meal stays open at least 2h, so a late dinner is never replaced by the snack box.
    const closesAt = s.kind === "meal" ? Math.max(nextT - 45, t + 120) : nextT - 45;
    return { ...s, t, opensAt: t - 45, closesAt, eaten, skipped, planned, settled: !!(eaten || skipped) };
  });
  const openNow = slots.filter((s) => m >= s.opensAt && m < s.closesAt);
  const current = openNow.find((s) => !s.settled) || openNow[openNow.length - 1] || null;
  const lastAte = logs.filter((l) => l.status === "eaten" && l.at).map((l) => new Date(l.at).getTime()).sort((a, b) => a - b).pop();
  const recentlyAte = !!lastAte && now.getTime() - lastAte < 75 * 60000;
  const due = current && !current.settled && !recentlyAte ? current : null;
  const upcoming = slots.find((s) => s.opensAt > m && !s.settled) || null;
  return {
    slots, current, due, upcoming, recentlyAte,
    overdue: !!due && m > due.t + 30,
    eatenCount: slots.filter((s) => s.eaten).length,
  };
}

/** Today's live plan: presets that weren't moved/replaced + actual blocks, by start time. */
export function todayBlocks(key = dateKey()) {
  return state.planBlocks.value
    .filter((b) => onDay(b.date, key) && (b.kind === "preset" || b.kind === "actual" || !b.kind))
    .filter((b) => !(b.kind === "preset" && (b.status === "moved" || b.status === "replaced")))
    .sort((a, b) => hhmmToMinutes(a.start || "00:00") - hhmmToMinutes(b.start || "00:00"));
}
/** The block happening now and the ones still to come (not done / skipped). */
export function blocksAround(now = new Date()) {
  const m = nowMinutes(now);
  const open = todayBlocks(dateKey(now)).filter((b) => b.status !== "done" && b.status !== "skipped");
  const endOf = (b) => (b.end ? hhmmToMinutes(b.end) : hhmmToMinutes(b.start) + 30);
  const current = open.find((b) => hhmmToMinutes(b.start) <= m && m < endOf(b)) || null;
  const upcoming = open.filter((b) => hhmmToMinutes(b.start) > m);
  return { current, next: upcoming[0] || null, upcoming, open };
}

export const hobbyLogsOn = (key = dateKey()) => state.hobbyLogs.value.filter((l) => onDay(l.date, key));
export const workoutsOn = (key = dateKey()) => state.workouts.value.filter((w) => onDay(w.date, key) && w.done !== false);
const checkedIn = (day) => !!(day.checkinAt || day.mood);

/** MVD ticks, plus the ones your logs already prove (water, meal, movement, check-in). */
export function mvdDone(day = getDay()) {
  const key = day.id || dateKey();
  const t = targets();
  const auto = {
    water: (Number(day.waterMl) || 0) >= 3 * t.glassMl,
    meal: state.mealLogs.value.some((l) => onDay(l.date, key) && l.status === "eaten" && l.slot !== "snackbox"),
    move: workoutsOn(key).length > 0,
    feel: !!day.mood,
  };
  const done = {};
  for (const it of MVD_ITEMS) done[it.id] = !!(day.mvd?.[it.id] || auto[it.id]);
  return { done, auto };
}

/* ───────────── what version of today? ───────────── */

/** "flow" | "soft" | "battery" | "mvd" from health, energy, mood and day type. */
export function suggestMode(day = getDay()) {
  if (day.health === "sick" || day.health === "lowmood" || day.energy === "depleted") return "mvd";
  if (day.energy === "low") return "battery";
  if (day.health === "tired" || day.health === "period" || ["anxious", "low", "foggy"].includes(day.mood)) return "soft";
  if (day.dayType === "rest") return "soft";
  return "flow";
}
/** The mode in effect: her own choice if she locked one, otherwise the suggestion. */
export function currentMode(day = getDay()) {
  return day.modeLocked && day.mode ? day.mode : suggestMode(day);
}

/* ───────────── what should I do right now? ───────────── */

function routineAction(which, step) {
  const morning = which === "morning";
  return {
    kind: which, ref: step.id, emoji: morning ? "🌤" : "🕯",
    title: step.label, why: step.sub || (morning ? "Next step of your morning reset." : "Next step of your wind-down."),
    cta: "Done", route: "home",
  };
}

const JOY_IDEAS = [
  "Sketch one small thing on your desk", "One crochet row, slowly", "Five minutes of guitar or piano",
  "Read five pages of your book", "Photograph something pretty nearby", "Play one song you love, properly",
];

/** Every sensible action for this moment, with a priority (lower = sooner). */
function candidates(now = new Date()) {
  const key = dateKey(now);
  const day = getDay(key);
  const mode = currentMode(day);
  const h = now.getHours(), m = nowMinutes(now);
  const period = timePeriod(now);
  const late = h >= 23 || h < 5;
  const energy = day.energy || "medium";
  const out = [];
  const add = (p, a) => out.push({ ...a, p });

  if (late) add(0, {
    kind: "sleep", emoji: "🌙", title: "Time to let today go",
    why: "Phone across the room, lamps low. Whatever today was, it's done — and that's enough.",
    cta: "Breathe to sleep", route: "reset/breathe",
  });

  if (!checkedIn(day) && !late) add(10, {
    kind: "checkin", emoji: "🌤", title: "Check in with yourself",
    why: "Ten seconds: how are you, really? Today shapes itself around the answer.",
    cta: "Check in", route: "home",
  });

  const rec = state.recoveries.value.find((r) => onDay(r.date || r.startedAt, key) && !r.completedAt);
  if (rec) add(15, {
    kind: "recovery", emoji: "🤍", title: "Pick your reset back up",
    why: "You started a recovery path today. Coming back to it is the whole skill.",
    cta: "Continue", route: `reset/${rec.pathway}`,
  });

  const meal = mealMoment(now);
  const water = waterPace(now, day);

  if (mode === "mvd") {
    const { done } = mvdDone(day);
    const rank = (id) => (id === "meal" && meal.due ? 0 : id === "water" && water.behind ? 1 : 2);
    MVD_ITEMS.filter((it) => !done[it.id])
      .map((it, i) => ({ it, r: rank(it.id) * 10 + i }))
      .sort((a, b) => a.r - b.r)
      .forEach(({ it }, i) => add(20 + i, {
        kind: "mvd", ref: it.id, emoji: "🤍", title: it.label, why: it.sub,
        cta: it.id === "meal" ? "Find a meal" : "Done", route: it.id === "meal" ? "food" : "home",
      }));
  } else {
    if (meal.due) {
      const s = meal.due;
      const treat = s.kind === "treat";
      add(meal.overdue ? 20 : 30, {
        kind: "meal", ref: s.id, emoji: s.emoji,
        title: s.planned?.name ? `${s.label}: ${s.planned.name}` : treat ? "Your Snack Box" : s.kind === "snack" ? `${s.label} snack` : `${s.label} time`,
        why: treat ? "Portioned, planned, enjoyed — this is part of the plan, not a slip."
          : meal.overdue ? "Regular eating keeps the day steady. Something simple counts."
          : `Around ${s.time}. Eating every ~3 hours keeps cravings calm.`,
        cta: s.planned?.name ? "Open it" : treat ? "Snack box" : s.kind === "snack" ? "Choose a snack" : "Choose a meal", route: "food",
      });
    }
    if (period === "morning" && !late) {
      const step = routineFor("morning", mode).find((s) => !day.morning?.[s.id]);
      if (step) add(25, routineAction("morning", step));
    }
    if (water.behind && h < 20) add(40, {
      kind: "water", emoji: "💧", title: "Drink a glass of water",
      why: `${water.glasses} of ${water.goalGlasses} so far — one glass puts you back on a gentle pace.`,
      cta: "Add a glass", route: "home",
    });
    const blocks = blocksAround(now);
    if (blocks.current) add(45, {
      kind: "plan", ref: blocks.current.id, emoji: blocks.current.emoji || "🗓", title: blocks.current.title,
      why: `On your plan until ${blocks.current.end || "soon"}. Move it or skip it if today needs that — the original stays.`,
      cta: "Open plan", route: "plan",
    });
    else if (blocks.next && hhmmToMinutes(blocks.next.start) - m <= 45) add(50, {
      kind: "plan", ref: blocks.next.id, emoji: blocks.next.emoji || "🗓", title: `Up next: ${blocks.next.title}`,
      why: `Starts at ${blocks.next.start}. A minute to get ready makes it easier.`,
      cta: "Open plan", route: "plan",
    });
    if (!day.focus && h >= 6 && h < 17 && checkedIn(day)) add(55, {
      kind: "focus", emoji: "🎯", title: "Choose one focus",
      why: "One thing that would make today feel good. Everything else is a bonus.",
      cta: "Set my focus", route: "home",
    });
    if (h >= 10 && h < 20 && energy !== "depleted" && !workoutsOn(key).length) add(mode === "battery" ? 75 : energy === "high" ? 58 : 65, {
      kind: "move", emoji: "🌿",
      title: energy === "low" || mode !== "flow" ? "A 10-minute walk" : energy === "high" ? "A proper session" : "15 minutes of movement",
      why: energy === "low" || mode !== "flow" ? "Fresh air and gentle steps. It counts fully." : "Your energy's there — use a little of it on your body.",
      cta: "Find a movement", route: "move",
    });
    if ((period === "afternoon" || period === "evening") && !hobbyLogsOn(key).length) add(60, {
      kind: "joy", emoji: "🎨", title: "Five minutes of joy",
      why: `${pickDaily(JOY_IDEAS, "joy", now)}. Hobbies are part of the plan, not a reward for it.`,
      cta: "Start 5 minutes", route: "joy",
    });
    if (period === "afternoon" && mode !== "battery") add(70, {
      kind: "room", emoji: "🕯", title: "10-minute room reset",
      why: "Your room is part of your nervous system. One surface at a time.",
      cta: "Reset my room", route: "reset/room/reset-10",
    });
  }

  if (m >= 20 * 60 + 30 && !late) {
    const step = routineFor("evening", mode).find((s) => !day.evening?.[s.id]);
    if (step) add(35, routineAction("evening", step));
  }

  add(99, {
    kind: "rest", emoji: "🍵", title: "You're on track",
    why: "Water, breath, one thing. Nothing else is required of you right now.",
    cta: "Breathe for a minute", route: "reset/breathe",
  });

  return out.sort((a, b) => a.p - b.p);
}

/** The single best next step: { emoji, title, why, cta, route, kind, ref? } */
export function nextBestAction(now = new Date()) {
  const { p, ...a } = candidates(now)[0];
  return a;
}

/** Top 3 distinct actions for right now (one per kind; MVD items count separately). */
export function todayActions(now = new Date(), n = 3) {
  const seen = new Set(), out = [];
  for (const { p, ...a } of candidates(now)) {
    const k = a.kind === "mvd" ? `mvd:${a.ref}` : a.kind;
    if (seen.has(k)) continue;
    seen.add(k); out.push(a);
    if (out.length >= n) break;
  }
  return out;
}

/* ───────────── one kind, specific line ───────────── */

const GENTLE = [
  "You don't need a perfect day — just a structured one.",
  "Small and steady beats big and brittle.",
  "One off moment changes nothing. Keep going gently.",
  "Your plan bends today. It doesn't break.",
  "The next soft thing is always enough.",
];

/** One short, kind, data-specific line for today. Never shaming. */
export function insightFor(day = getDay()) {
  const key = day.id || dateKey();
  const yKey = dateKey(addDays(parseKey(key), -1));
  const y = getDay(yKey);
  const t = targets();
  const mood = moodFor(day.mood);
  const checkins = state.days.value.filter((d) => d.checkinAt).length;

  if (day.health === "sick") return "Unwell days are for resting. Tiny things only — that's still a full day.";
  if (day.health === "period") return "Period day — warmth, iron-rich food, gentle movement. Softer is smarter.";
  if (day.health === "lowmood" || day.energy === "depleted") return "Heavy days happen. Five tiny things is a whole day — nothing to prove.";
  const recovered = state.recoveries.value.some((r) => r.completedAt && onDay(r.completedAt, yKey))
    || state.xp.value.some((e) => e.kind === "recovery" && e.date === yKey);
  if (recovered) return "You recovered yesterday — that's the skill. Carry it gently into today.";
  if (day.sleepH && day.sleepH < 6.5) return `Only ${fmtHours(day.sleepH)} of sleep — protect a soft morning and keep the bar low.`;
  if (mood && (mood.id === "anxious" || mood.id === "low")) return "Low tide today. Smallest kind step only — water, breath, one thing.";
  if (checkins === 1 && day.checkinAt) return "Your first check-in. Knowing how you really are is where it all starts.";
  if (!checkins) return "Welcome in. Today we're just noticing — no targets to chase.";
  const joy = streakOf("joy");
  if (joy >= 3) return `Your joy streak is glowing — ${joy} days of time just for you.`;
  if (y.checkinAt && (Number(y.waterMl) || 0) < t.waterMl * 0.5) return "Water was light yesterday — a glass now gives today a head start.";
  if (day.sleepH && day.sleepH >= t.sleepH - 0.25) return "Your sleep was deep — protect deep work before noon.";
  const shown = showUpStreak();
  if (shown >= 3) return `Day ${shown} of showing up gently. That's who you are now.`;
  if (currentMode(day) === "mvd") return "Five tiny things is a full day. Truly.";
  return pickDaily(GENTLE, "insight");
}
