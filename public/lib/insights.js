// Insights — weekly & monthly summaries for Reviews (and Me / Bloom).
//
// Everything is rule-based and offline. Patterns are kind and specific.
// Deficits are never "failures": they are friction, each with an easy fix.
// Weeks are ISO weeks, Monday-first ("2026-W49"); months are "2026-12".

import { state } from "./store.js";
import {
  dateKey, parseKey, addDays, startOfWeek, startOfDay, diffDays, moodFor, MOODS, ENERGY, plural, fmtHours, fmtMl,
} from "./utils.js";
import { slotFor } from "./profile.js";
import { levelInfo, stageFor } from "./bloom.js";

const pad = (n) => String(n).padStart(2, "0");
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const wdOf = (key) => (parseKey(key).getDay() + 6) % 7; // 0 = Monday

/* ───────────── period keys ───────────── */

/** ISO week key, e.g. "2026-W49" (weeks start Monday; week 1 holds the year's first Thursday). */
export function weekKey(date = new Date()) {
  const d = startOfDay(date);
  const thu = addDays(d, 3 - ((d.getDay() + 6) % 7));
  const year = thu.getFullYear();
  const week = 1 + Math.floor(diffDays(thu, new Date(year, 0, 1)) / 7);
  return `${year}-W${pad(week)}`;
}
/** "2026-12" */
export function monthKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export const keyFor = (period, date = new Date()) => (period === "month" ? monthKey(date) : weekKey(date));

/** Range for a period key: dates, day keys, elapsed keys (≤ today) and friendly labels. */
export function rangeFor(period, key) {
  let start, end;
  if (period === "month") {
    const [y, m] = key.split("-").map(Number);
    start = new Date(y, m - 1, 1);
    end = new Date(y, m, 0);
  } else {
    const [y, w] = key.split("-W").map(Number);
    start = addDays(startOfWeek(new Date(y, 0, 4)), 7 * (w - 1));
    end = addDays(start, 6);
  }
  const keys = [];
  for (let d = new Date(start); d <= end; d = addDays(d, 1)) keys.push(dateKey(d));
  const today = dateKey();
  const elapsed = keys.filter((k) => k <= today);
  const isCurrent = keys.includes(today);
  const nowKey = keyFor(period);
  const isPrevious = shiftKeyRaw(period, nowKey, -1) === key;
  const word = period === "month" ? "month" : "week";
  const dates = period === "month"
    ? start.toLocaleDateString("en-GB", { month: "long", year: "numeric" })
    : fmtSpan(start, end);
  const title = isCurrent ? `This ${word}` : isPrevious ? `Last ${word}` : dates;
  return {
    period, key, start, end, keys, elapsed, isCurrent, isPrevious, word,
    isFuture: keys[0] > today, startKey: keys[0], endKey: keys[keys.length - 1],
    label: dates, title,
  };
}
function fmtSpan(a, b) {
  const sameMonth = a.getMonth() === b.getMonth();
  const left = a.toLocaleDateString("en-GB", sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" });
  const right = b.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${left} – ${right}`;
}
function shiftKeyRaw(period, key, delta) {
  if (period === "month") {
    const [y, m] = key.split("-").map(Number);
    return monthKey(new Date(y, m - 1 + delta, 1));
  }
  const [y, w] = key.split("-W").map(Number);
  return weekKey(addDays(startOfWeek(new Date(y, 0, 4)), 7 * (w - 1 + delta)));
}
/** Neighbouring period key: shiftKey("week", "2026-W49", -1) → "2026-W48". */
export const shiftKey = (period, key, delta) => shiftKeyRaw(period, key, delta);

/* ───────────── helpers ───────────── */

/** Normalise any date-ish value ("YYYY-MM-DD", ISO string, Date) to a day key. */
export function toKey(v) {
  if (!v) return null;
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = new Date(v);
  return isNaN(d) ? null : dateKey(d);
}
const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
export function fmtMinutes(m) {
  m = Math.round(m || 0);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}
export const timesWord = (n) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
const HABIT_PER_WEEK = { daily: 7, weekdays: 5, weekends: 2, weekly: 1 };

/** Minutes-from-midnight a meal was eaten: its timestamp, else its slot's usual time. */
function mealMinute(m) {
  if (m.at) { const d = new Date(m.at); if (!isNaN(d)) return d.getHours() * 60 + d.getMinutes(); }
  const s = slotFor(m.slot);
  if (s) { const [h, mm] = s.time.split(":").map(Number); return h * 60 + mm; }
  return null;
}
const isCraving = (m) => !!(m.craving || (m.hungerBefore && m.hungerBefore >= 8) || /crav/i.test(m.note || ""));

/* ───────────── summarize ───────────── */

/**
 * Everything we can see about a week or month, from every collection.
 * Averages use only days that have the value logged (unlogged ≠ zero).
 */
export function summarize(period = "week", key = keyFor(period)) {
  const r = rangeFor(period, key);
  const inR = (k) => !!k && k >= r.startKey && k <= r.endKey;
  const prefs = state.prefs.value || {};
  const targets = prefs.targets || {};
  const S = state;

  const days = S.days.value.filter((d) => inR(d.id));
  const dayMap = Object.fromEntries(days.map((d) => [d.id, d]));
  const xp = S.xp.value.filter((e) => inR(e.date));
  const meals = S.mealLogs.value.filter((m) => inR(toKey(m.date)));
  const eaten = meals.filter((m) => (m.status || "eaten") === "eaten");
  const workouts = S.workouts.value.filter((w) => inR(toKey(w.date)) && w.done !== false);
  const joyLogs = S.hobbyLogs.value.filter((h) => inR(toKey(h.date)));
  const recs = S.recoveries.value.filter((x) => inR(toKey(x.completedAt || x.date)));
  const blocks = S.planBlocks.value.filter((b) => inR(toKey(b.date)));
  const tasksDone = S.tasks.value.filter((t) => t.completed && inR(toKey(t.completedAt)));
  const entries = S.entries.value.filter((e) => inR(toKey(e.date)));
  const hLogs = S.habitLogs.value.filter((l) => l.completed && inR(toKey(l.date)));
  const v1Moods = S.moods.value.filter((m) => inR(toKey(m.date)));

  const xpCount = (kind) => xp.filter((e) => e.kind === kind).length;
  const xpDays = (kind) => new Set(xp.filter((e) => !kind || e.kind === kind).map((e) => e.date));

  // ── check-ins & showing up
  const checkinDays = new Set([...days.filter((d) => d.checkinAt || d.mood || d.energy).map((d) => d.id), ...xpDays("checkin")]);
  const showUpDays = new Set([...xpDays(null), ...checkinDays]);

  // ── mood (day record first; legacy mood log as fallback)
  const moodByDay = {};
  for (const m of v1Moods) if (m.moodId) moodByDay[toKey(m.date)] = m.moodId;
  for (const d of days) if (d.mood) moodByDay[d.id] = d.mood;
  const moodCounts = Object.fromEntries(MOODS.map((m) => [m.id, 0]));
  Object.values(moodByDay).forEach((id) => { if (id in moodCounts) moodCounts[id] += 1; });
  const moodTotal = Object.values(moodCounts).reduce((s, n) => s + n, 0);
  const topMoodId = moodTotal ? Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0][0] : null;

  // ── energy, water, sleep, steps
  const energyLevels = days.filter((d) => d.energy).map((d) => (ENERGY.find((e) => e.id === d.energy) || {}).level).filter((n) => n != null);
  const energyAvg = avg(energyLevels);
  const energyLabel = energyAvg == null ? null : ENERGY[Math.round(energyAvg)];
  const waterDays = days.filter((d) => d.waterMl > 0);
  const waterTarget = targets.waterMl || 2000;
  const sleepDays = days.filter((d) => d.sleepH > 0);
  const sleepTarget = targets.sleepH || 8;
  const stepDays = days.filter((d) => d.steps > 0);

  // ── meals & regularity (gaps > 4h between eaten meals)
  const mealsByDay = {};
  for (const m of eaten) (mealsByDay[toKey(m.date)] ||= []).push(m);
  let longGaps = 0, regularDays = 0;
  const gapsByDay = {};
  for (const [k, list] of Object.entries(mealsByDay)) {
    const mins = list.map(mealMinute).filter((n) => n != null).sort((a, b) => a - b);
    let g = 0;
    for (let i = 1; i < mins.length; i++) if (mins[i] - mins[i - 1] > 240) g += 1;
    gapsByDay[k] = g; longGaps += g;
    if (mins.length >= 3 && g === 0) regularDays += 1;
  }
  const mealDayCount = Object.keys(mealsByDay).length;
  const mealsEaten = eaten.length || xpCount("meal");
  const snackFromLogs = eaten.filter((m) => m.slot === "snackbox").length;

  // ── habits: planned vs actual
  const elapsedN = r.elapsed.length;
  const habitsActive = S.habits.value.filter((h) => !h.archived && (!h.createdAt || toKey(h.createdAt) <= r.endKey));
  const habitPlanned = Math.round(habitsActive.reduce((s, h) => s + (h.targetPerWeek || HABIT_PER_WEEK[h.frequency] || 7), 0) * (elapsedN / 7));
  const habitDone = hLogs.length || xpCount("habit");

  // ── plan blocks
  const presets = blocks.filter((b) => (b.kind || "preset") === "preset");
  const plan = { total: presets.length, done: 0, moved: 0, skipped: 0, replaced: 0, planned: 0 };
  for (const b of presets) plan[b.status in plan ? b.status : "planned"] += 1;
  plan.actualDone = blocks.filter((b) => b.kind === "actual" && b.status === "done").length;
  plan.adjusted = plan.moved + plan.skipped + plan.replaced;
  plan.kept = plan.done + plan.actualDone;

  // ── XP
  const xpTotal = xp.reduce((s, e) => s + (e.xp || 0), 0);
  const xpByDay = r.keys.map((k) => ({ key: k, xp: xp.filter((e) => e.date === k).reduce((s, e) => s + (e.xp || 0), 0) }));
  const byKind = {};
  for (const e of xp) byKind[e.kind] = (byKind[e.kind] || 0) + (e.xp || 0);
  const xpBefore = S.xp.value.filter((e) => e.date < r.startKey).reduce((s, e) => s + (e.xp || 0), 0);
  const levelStart = levelInfo(xpBefore).level, levelEnd = levelInfo(xpBefore + xpTotal).level;

  // ── glow
  const glowDays = days.filter((d) => d.glow && Object.keys(d.glow).length);
  const glow = glowDays.length ? Object.fromEntries(["skin", "hair", "confidence", "energy"].map((f) =>
    [f, round1(avg(glowDays.map((d) => Number(d.glow[f])).filter(Boolean)))])) : null;

  // ── per-day rows (for patterns)
  const perDay = r.elapsed.map((k) => {
    const d = dayMap[k] || {};
    const mood = moodFor(moodByDay[k]);
    const dayMeals = mealsByDay[k] || [];
    return {
      key: k, wd: wdOf(k),
      moodScore: mood ? mood.score : null,
      energy: d.energy ? (ENERGY.find((e) => e.id === d.energy) || {}).level ?? null : null,
      sleepH: d.sleepH > 0 ? d.sleepH : null,
      waterHit: d.waterMl > 0 ? d.waterMl >= waterTarget : null,
      joyMin: joyLogs.filter((j) => toKey(j.date) === k).reduce((s, j) => s + (j.minutes || 0), 0),
      joy: joyLogs.some((j) => toKey(j.date) === k) || xp.some((e) => e.date === k && e.kind === "joy"),
      moved: workouts.some((w) => toKey(w.date) === k) || xp.some((e) => e.date === k && e.kind === "move"),
      meals: dayMeals.length,
      regular: dayMeals.length >= 3 ? (gapsByDay[k] || 0) === 0 : null,
      cravings: dayMeals.filter(isCraving).length + S.recoveries.value.filter((x) => toKey(x.date) === k && x.pathway === "binge").length,
      recovered: recs.some((x) => toKey(x.completedAt || x.date) === k) || xp.some((e) => e.date === k && e.kind === "recovery"),
      xp: xpByDay.find((x) => x.key === k).xp,
      showedUp: showUpDays.has(k),
    };
  });

  // ── strongest weekday over the 4 weeks ending with this period
  const wEnd = r.endKey < dateKey() ? r.end : new Date();
  const span = Array.from({ length: 28 }, (_, i) => dateKey(addDays(wEnd, -27 + i)));
  const wdTotals = Array(7).fill(0), wdCounts = Array(7).fill(0);
  let spanActive = 0;
  for (const k of span) {
    const t = S.xp.value.filter((e) => e.date === k).reduce((s, e) => s + (e.xp || 0), 0);
    wdTotals[wdOf(k)] += t; wdCounts[wdOf(k)] += 1; if (t) spanActive += 1;
  }
  const wdAvg = wdTotals.map((t, i) => (wdCounts[i] ? t / wdCounts[i] : 0));

  const winsLogged = xp.filter((e) => e.kind === "win").map((e) => e.label).filter(Boolean);

  const s = {
    period, key, range: r, label: r.label, title: r.title, word: r.word,
    daysInPeriod: r.keys.length, elapsed: elapsedN,
    checkins: checkinDays.size, showUp: showUpDays.size,
    mood: { counts: moodCounts, total: moodTotal, top: topMoodId ? moodFor(topMoodId) : null },
    energy: { avg: round1(energyAvg), label: energyLabel, days: energyLevels.length },
    water: { avg: waterDays.length ? Math.round(avg(waterDays.map((d) => d.waterMl))) : null, target: waterTarget,
      days: waterDays.length, hit: waterDays.filter((d) => d.waterMl >= waterTarget).length },
    sleep: { avg: round1(avg(sleepDays.map((d) => d.sleepH))), target: sleepTarget, days: sleepDays.length,
      short: sleepDays.filter((d) => d.sleepH < 6.5).length },
    steps: { avg: stepDays.length ? Math.round(avg(stepDays.map((d) => d.steps))) : null, target: targets.steps || 8000, days: stepDays.length },
    meals: { eaten: mealsEaten, days: mealDayCount, perDay: mealDayCount ? round1(eaten.length / mealDayCount) : null,
      regularDays, longGaps, skipped: meals.filter((m) => m.status === "skipped").length,
      planned: meals.filter((m) => m.status === "planned").length },
    snackbox: { uses: snackFromLogs || xpCount("snackbox") },
    workouts: { count: workouts.length || xpCount("move"), minutes: workouts.reduce((n, w) => n + (Number(w.minutes) || 0), 0),
      days: new Set(workouts.map((w) => toKey(w.date))).size },
    joy: { sessions: joyLogs.length || xpCount("joy"), minutes: joyLogs.reduce((n, j) => n + (Number(j.minutes) || 0), 0),
      days: new Set(joyLogs.map((j) => toKey(j.date))).size },
    habits: { planned: habitPlanned, done: habitDone, pct: habitPlanned ? Math.min(1, habitDone / habitPlanned) : null, count: habitsActive.length },
    plan,
    tasks: { done: tasksDone.length || xpCount("task") },
    recoveries: { started: S.recoveries.value.filter((x) => inR(toKey(x.date))).length, completed: Math.max(recs.filter((x) => x.completedAt).length, xpCount("recovery")) },
    journal: { entries: Math.max(entries.length, xpCount("journal")) },
    room: { resets: xpCount("room") },
    xp: { total: xpTotal, byKind, byDay: xpByDay, levelStart, levelEnd, stageEnd: stageFor(levelEnd) },
    glow, glowDays: glowDays.length,
    winsLogged,
    weekday: { avg: wdAvg, activeDays: spanActive },
    perDay,
  };
  s.empty = !s.showUp && !xpTotal && !days.length && !eaten.length && !workouts.length && !joyLogs.length;
  s.sparse = s.showUp < 3;
  return s;
}

/* ───────────── patterns ───────────── */

/** Mean of `val` on rows where `test` is true vs false (both need data). */
function split(rows, test, val) {
  const a = [], b = [];
  for (const r of rows) {
    const t = test(r), v = val(r);
    if (t == null || v == null) continue;
    (t ? a : b).push(v);
  }
  return { a: avg(a), b: avg(b), na: a.length, nb: b.length };
}

/**
 * Rule-based patterns: kind, specific, never comparative against anyone but
 * her past self — and only when the comparison is good news.
 * Returns [{emoji, text, tone}].
 */
export function patterns(s, prev = null) {
  const out = [];
  const add = (emoji, text, tone = "sage") => out.push({ emoji, text, tone });
  const rows = s.perDay;
  const w = s.word;

  const joy = split(rows, (r) => r.joy, (r) => r.moodScore);
  if (joy.na >= 2 && joy.nb >= 2 && joy.a - joy.b >= 0.8) add("🎨", "Your mood was brighter on days with joy time. Hobbies aren't extra — they're fuel.", "lavender");

  const move = split(rows, (r) => r.moved, (r) => r.moodScore);
  if (move.na >= 2 && move.nb >= 2 && move.a - move.b >= 0.8) add("🌿", "Movement days came with a lighter mood — even the short ones.", "sage");

  const sleepCrave = split(rows, (r) => (r.sleepH == null ? null : r.sleepH < 6.5), (r) => r.cravings);
  if (sleepCrave.na >= 2 && sleepCrave.nb >= 2 && sleepCrave.a > sleepCrave.b && sleepCrave.a >= 0.5)
    add("🌙", "Short-sleep days had more cravings. That's biology, not willpower — sleep is part of the food plan.", "sky");

  const sleepEnergy = split(rows, (r) => (r.sleepH == null ? null : r.sleepH >= 7), (r) => r.energy);
  if (sleepEnergy.na >= 2 && sleepEnergy.nb >= 2 && sleepEnergy.a - sleepEnergy.b >= 0.6)
    add("🛌", "Your energy follows your sleep closely: 7h+ nights gave you steadier days.", "sky");

  const reg = split(rows, (r) => r.regular, (r) => r.moodScore);
  if (reg.na >= 2 && reg.nb >= 2 && reg.a - reg.b >= 0.8) add("🍓", "On days you ate regularly, your mood was steadier.", "peach");

  const regCrave = split(rows, (r) => r.regular, (r) => r.cravings);
  if (regCrave.na >= 2 && regCrave.nb >= 2 && regCrave.b - regCrave.a >= 0.5) add("🫖", "Regular meals meant quieter cravings — the rhythm is working.", "peach");

  const water = split(rows, (r) => r.waterHit, (r) => r.energy);
  if (water.na >= 2 && water.nb >= 2 && water.a - water.b >= 0.6) add("💧", "Well-watered days had more energy in them.", "sky");

  // strongest weekday (needs a few weeks of rhythm)
  if (s.weekday.activeDays >= 6) {
    const a = s.weekday.avg;
    const best = a.indexOf(Math.max(...a));
    const mean = a.reduce((x, y) => x + y, 0) / 7;
    if (a[best] > 0 && a[best] >= mean * 1.25) add("⭐", `${WEEKDAYS[best]}s are your strongest day — a good home for the things that matter most.`, "butter");
  }

  const rec = s.recoveries.completed;
  if (rec >= 1) add("🤍", `You recovered ${timesWord(rec)} this ${w} — that's the skill.`, "blush");

  if (s.plan.adjusted >= 2) add("🗓", `You adjusted your plan ${timesWord(s.plan.adjusted)} instead of dropping it. Bending, not breaking.`, "lavender");

  if (prev && !prev.empty) {
    const more = s.showUp - prev.showUp;
    if (s.range.isCurrent ? more >= 1 && s.showUp >= 3 : more >= 2) add("🌱", `You showed up on ${plural(more, "more day")} than last ${w}.`, "sage");
    if (s.joy.minutes - prev.joy.minutes >= 30) add("🎨", `${fmtMinutes(s.joy.minutes - prev.joy.minutes)} more joy time than last ${w}.`, "lavender");
    if (s.sleep.avg && prev.sleep.avg && s.sleep.avg - prev.sleep.avg >= 0.4) add("🌙", `You slept about ${Math.round((s.sleep.avg - prev.sleep.avg) * 60)} minutes more a night than last ${w}.`, "sky");
    if (s.meals.regularDays - prev.meals.regularDays >= 2) add("🍓", `${plural(s.meals.regularDays - prev.meals.regularDays, "more day")} of regular eating than last ${w}.`, "peach");
  }

  if (!out.length) {
    add("🔍", s.sparse
      ? "Patterns appear after a few check-ins. Keep tapping your mood and sleep — they'll start to show."
      : "No strong patterns yet — which often means a steady, even rhythm.", "butter");
  }
  return out.slice(0, 6);
}

/* ───────────── wins ───────────── */

/** Everything worth celebrating. Returns [{emoji, text}] — recovery first. */
export function wins(s) {
  const out = [];
  const add = (emoji, text) => out.push({ emoji, text });
  const rec = s.recoveries.completed;
  if (rec) add("🤍", `${plural(rec, "recovery win")} — each one worth more than a perfect day`);
  if (s.xp.levelEnd > s.xp.levelStart) add("🌸", `Grew to level ${s.xp.levelEnd} · ${s.xp.stageEnd.name} ${s.xp.stageEnd.emoji}`);
  if (s.showUp) add("🌤", `Showed up on ${s.showUp} of ${s.elapsed} ${s.elapsed === 1 ? "day" : "days"}`);
  if (s.workouts.count) add("🌿", `Moved ${timesWord(s.workouts.count)}${s.workouts.minutes ? ` · ${fmtMinutes(s.workouts.minutes)}` : ""}`);
  if (s.joy.sessions) add("🎨", `${plural(s.joy.sessions, "joy session")}${s.joy.minutes ? ` · ${fmtMinutes(s.joy.minutes)}` : ""}`);
  if (s.meals.regularDays) add("🍓", `Ate regularly on ${plural(s.meals.regularDays, "day")}`);
  else if (s.meals.eaten >= 3) add("🍓", `${plural(s.meals.eaten, "meal")} nourished and logged`);
  if (s.water.hit) add("💧", `Hit your water on ${plural(s.water.hit, "day")}`);
  if (s.sleep.avg && s.sleep.avg >= s.sleep.target - 0.5) add("🌙", `Slept ${fmtHours(s.sleep.avg)} on average — beautifully rested`);
  if (s.plan.kept) add("🗓", `${plural(s.plan.kept, "plan block")} done`);
  if (s.tasks.done) add("☑️", `${plural(s.tasks.done, "task")} done`);
  if (s.habits.pct != null && s.habits.pct >= 0.6) add("✅", `Kept ${Math.round(s.habits.pct * 100)}% of your habit rhythm`);
  if (s.journal.entries) add("📓", `Journaled ${timesWord(s.journal.entries)}`);
  if (s.room.resets) add("🕯", `Reset your space ${timesWord(s.room.resets)}`);
  if (s.snackbox.uses) add("🍫", `Snack box enjoyed ${timesWord(s.snackbox.uses)}, portioned and planned`);
  s.winsLogged.slice(-3).reverse().forEach((t) => add("🏅", t));
  if (!out.length) add("🪞", "You opened this review. Noticing is where everything starts.");
  return out;
}

/* ───────────── friction ───────────── */

/**
 * Things that made the period harder — framed as friction with an easy fix.
 * Returns [{id, emoji, text, fix}], most useful first.
 */
export function friction(s) {
  const out = [];
  const add = (id, emoji, text, fix) => out.push({ id, emoji, text, fix });
  const w = s.word, enough = s.elapsed >= 3;
  if (s.meals.longGaps >= 2)
    add("gaps", "⏳", `A few long stretches between meals (over 4 hours) — ${s.meals.longGaps} this ${w}.`, "An afternoon snack around 16:30 keeps evenings calmer. Long gaps make things harder, not you.");
  if (s.sleep.days >= 2 && s.sleep.avg < s.sleep.target - 1)
    add("sleep", "🌙", `Sleep averaged ${fmtHours(s.sleep.avg)}, a little under what your body likes.`, "Start winding down 20 minutes earlier on two weeknights.");
  if (enough && !s.joy.sessions)
    add("joy", "🎨", `Joy time didn't find a slot this ${w}.`, "Book one 15-minute hobby moment — it counts as much as a workout.");
  if (enough && !s.workouts.count)
    add("move", "🌿", `Movement had a quiet ${w}.`, "A 10-minute walk after lunch counts. Really.");
  if (s.water.days >= 2 && s.water.avg < s.water.target * 0.7)
    add("water", "💧", `Water ran a bit low (about ${fmtMl(s.water.avg)} of ${fmtMl(s.water.target)}).`, "A glass with every meal gets you most of the way.");
  if (enough && s.checkins < s.elapsed / 2)
    add("checkin", "🌤", "Check-ins were patchy, so the picture is a bit fuzzy.", "One mood tap in the morning — five seconds — makes next review sharper.");
  if (s.plan.skipped >= 3 && s.plan.skipped > s.plan.kept)
    add("plan", "🗓", "Plans were bigger than the days they landed on.", "On busy days, switch to Soft Day before noon — same rhythm, lower bar.");
  if (s.habits.planned >= 4 && s.habits.pct != null && s.habits.pct < 0.4)
    add("habits", "✅", "Habits were stretched a bit thin.", "Keep your two favourites; let the rest be bonus points.");
  if (s.energy.days >= 3 && s.energy.avg < 1.2)
    add("energy", "🔋", "Energy ran low on most days.", "Protect one slow evening and one early night — rest is the work.");
  return out;
}

/* ───────────── one upgrade ───────────── */

const UPGRADES = {
  gaps:    { emoji: "🫖", title: "Add a 16:30 snack to work days", why: "Eating every ~3 hours keeps evenings calm and cravings quieter. Structure, not restriction.", action: { label: "Open Food", to: "food" } },
  sleep:   { emoji: "🌙", title: "A 22:15 wind-down on two weeknights", why: "Phone on charge, lamp on, one page of a book. Sleep feeds energy, mood and appetite.", action: { label: "Open Plan", to: "plan" } },
  joy:     { emoji: "🎨", title: "Book one 15-minute joy moment", why: "Pick the day and the hobby now, so future-you doesn't have to decide.", action: { label: "Open Joy", to: "joy" } },
  move:    { emoji: "🌿", title: "Two 10-minute walks after lunch", why: "Tiny and repeatable beats big and rare. Daylight is a bonus.", action: { label: "Open Move", to: "move" } },
  water:   { emoji: "💧", title: "A glass of water with every meal", why: "Tie it to something you already do — no extra decisions.", action: { label: "Back to today", to: "home" } },
  checkin: { emoji: "🌤", title: "Morning mood tap before your phone", why: "Five seconds a day turns next week's review into real insight.", action: { label: "Back to today", to: "home" } },
  plan:    { emoji: "🍵", title: "Use Soft Day on your busiest day", why: "A plan that fits the day gets done; one that doesn't gets skipped.", action: { label: "Open Plan", to: "plan" } },
  habits:  { emoji: "✅", title: "Keep two habits, make the rest bonus", why: "Fewer promises, more kept ones. Confidence comes from kept promises.", action: { label: "Open Habits", to: "me/habits" } },
  energy:  { emoji: "🔋", title: "Protect one slow evening", why: "No plans, warm food, early night. Rest is part of the system.", action: { label: "Open Reset", to: "reset" } },
};

/** A single small, concrete upgrade for next period. */
export function oneUpgrade(s) {
  const f = friction(s);
  if (f.length) return { ...UPGRADES[f[0].id], from: f[0].id };
  // No friction: build on what's working.
  const a = s.weekday.avg;
  if (s.weekday.activeDays >= 6) {
    const best = a.indexOf(Math.max(...a)), worst = a.indexOf(Math.min(...a));
    if (best !== worst) return { emoji: "⭐", title: `Borrow one piece of ${WEEKDAYS[best]} for ${WEEKDAYS[worst]}`,
      why: `${WEEKDAYS[best]}s work for you. Copy one small part — the walk, the meal time, the early night — into ${WEEKDAYS[worst]}.`,
      action: { label: "Open Plan", to: "plan" }, from: "strength" };
  }
  if (s.empty || s.sparse) return { emoji: "🌱", title: "Check in once a day", why: "Just mood and energy. That's enough for the next review to show you real patterns.",
    action: { label: "Back to today", to: "home" }, from: "start" };
  return { emoji: "🕯", title: "Add a 10-minute Sunday room reset", why: "A calm space on Sunday makes Monday softer. Your room is part of your nervous system.",
    action: { label: "Reset my space", to: "reset/room" }, from: "keep" };
}

/* ───────────── AI context ───────────── */

/** Compact, readable context for ChatGPT / Claude review prompts. */
export function aiContext(s) {
  const moods = Object.entries(s.mood.counts).filter(([, n]) => n).map(([id, n]) => `${moodFor(id).label} ×${n}`).join(", ");
  return {
    period: `${s.period === "month" ? "Month" : "Week"} ${s.label}`,
    "days showing up": `${s.showUp} of ${s.elapsed}`,
    "check-ins": s.checkins,
    moods: moods || "not logged",
    "average energy": s.energy.label ? s.energy.label.label : "not logged",
    sleep: s.sleep.avg ? `${fmtHours(s.sleep.avg)} avg (target ${s.sleep.target}h)` : "not logged",
    water: s.water.avg ? `${fmtMl(s.water.avg)} avg (target ${fmtMl(s.water.target)})` : "not logged",
    steps: s.steps.avg ? `${s.steps.avg} avg` : "not logged",
    meals: `${s.meals.eaten} logged, regular on ${s.meals.regularDays} days, ${s.meals.longGaps} gaps over 4h`,
    "snack box": `${s.snackbox.uses} (portioned, planned — neutral)`,
    movement: `${s.workouts.count} sessions, ${s.workouts.minutes} min`,
    "joy / hobbies": `${s.joy.sessions} sessions, ${s.joy.minutes} min`,
    habits: s.habits.planned ? `${s.habits.done} of ~${s.habits.planned} planned` : "none planned",
    plan: `${s.plan.kept} done, ${s.plan.moved} moved, ${s.plan.replaced} replaced, ${s.plan.skipped} skipped`,
    "tasks done": s.tasks.done,
    "recoveries completed": s.recoveries.completed,
    "journal entries": s.journal.entries,
    "XP earned": s.xp.total,
    "wins I noted": s.winsLogged,
    "patterns the app noticed": patterns(s).map((p) => p.text),
  };
}
