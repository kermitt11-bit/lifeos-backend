// Shared helpers + vocabulary. UK English throughout.

export function uuid() { return crypto.randomUUID(); }
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/* ───────────── dates (all local time) ───────────── */

const pad = (n) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" for a local date. The id of a `days` record. */
export function dateKey(d = new Date()) {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}
/** Parse "YYYY-MM-DD" to a local Date at midnight. */
export function parseKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}
export function startOfDay(date = new Date()) { const d = new Date(date); d.setHours(0, 0, 0, 0); return d; }
export function todayKey(date = new Date()) { return startOfDay(date).toISOString(); } // legacy (v1 views)
export function isSameDay(a, b) { return startOfDay(a).getTime() === startOfDay(b).getTime(); }
export function addDays(date, n) { const d = new Date(date); d.setDate(d.getDate() + n); return d; }
export function diffDays(a, b) { return Math.round((startOfDay(a) - startOfDay(b)) / 86_400_000); }
/** Week starts Monday (UK). */
export function startOfWeek(date = new Date()) {
  const d = startOfDay(date);
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  d.setDate(d.getDate() - day);
  return d;
}
export function startOfMonth(date = new Date()) { const d = startOfDay(date); d.setDate(1); return d; }
export function lastNDays(n, end = new Date()) {
  return Array.from({ length: n }, (_, i) => dateKey(addDays(end, -(n - 1 - i))));
}

export function fmtDate(d, opts = { weekday: "short", day: "numeric", month: "short" }) {
  return new Date(d).toLocaleDateString("en-GB", opts);
}
export function fmtTime(d) {
  return new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}
/** Minutes since midnight <-> "HH:MM". */
export function hhmmToMinutes(s) { const [h, m] = String(s).split(":").map(Number); return h * 60 + (m || 0); }
export function minutesToHHMM(min) { const m = ((Math.round(min) % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; }
export function nowMinutes(d = new Date()) { return d.getHours() * 60 + d.getMinutes(); }

/** "morning" | "afternoon" | "evening" | "night" */
export function timePeriod(d = new Date()) {
  const h = d.getHours();
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 17) return "afternoon";
  if (h >= 17 && h < 22) return "evening";
  return "night";
}
export function greeting(name, d = new Date()) {
  const base = { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening", night: "Hello, night owl" }[timePeriod(d)];
  return name ? `${base}, ${name}` : base;
}

/* ───────────── stable "random" (same pick all day) ───────────── */

/** Deterministic 0..1 from a string seed. */
export function seeded(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  h += h << 13; h ^= h >>> 7; h += h << 3; h ^= h >>> 17; h += h << 5;
  return ((h >>> 0) % 100000) / 100000;
}
/** Pick an item that stays the same for the whole day (optionally salted). */
export function pickDaily(list, salt = "", d = new Date()) {
  if (!list || !list.length) return null;
  return list[Math.floor(seeded(dateKey(d) + salt) * list.length)];
}
export function shuffleSeeded(list, seed) {
  return list.map((x, i) => [seeded(seed + i), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
}

/* ───────────── shared vocabulary ───────────── */

/** "How are you, really?" — order matters (best → hardest). */
export const MOODS = [
  { id: "radiant", label: "Radiant", emoji: "✨", score: 9 },
  { id: "calm",    label: "Calm",    emoji: "🌿", score: 7 },
  { id: "okay",    label: "Okay",    emoji: "🤍", score: 5 },
  { id: "low",     label: "Low",     emoji: "🌧", score: 3 },
  { id: "foggy",   label: "Foggy",   emoji: "☁️", score: 4 },
  { id: "anxious", label: "Anxious", emoji: "🫧", score: 3 },
];
export const moodFor = (id) => MOODS.find((m) => m.id === id) || null;

export const ENERGY = [
  { id: "depleted", label: "Running on empty", short: "Empty", emoji: "🪫", level: 0 },
  { id: "low",      label: "Low",               short: "Low",   emoji: "🌙", level: 1 },
  { id: "medium",   label: "Steady",            short: "Steady",emoji: "🌤", level: 2 },
  { id: "high",     label: "Glowing",           short: "High",  emoji: "☀️", level: 3 },
];
export const energyFor = (id) => ENERGY.find((e) => e.id === id) || ENERGY[2];

export const DAY_TYPES = [
  { id: "work",    label: "Work day",   emoji: "💼" },
  { id: "wfh",     label: "WFH",        emoji: "🏡" },
  { id: "weekend", label: "Weekend",    emoji: "🧺" },
  { id: "gym",     label: "Gym day",    emoji: "🏋🏽‍♀️" },
  { id: "rest",    label: "Rest day",   emoji: "🛋" },
  { id: "travel",  label: "Out & about",emoji: "🚆" },
];
export const HEALTH_MODES = [
  { id: "ok",     label: "Feeling okay", emoji: "🌱" },
  { id: "tired",  label: "Tired",        emoji: "🥱" },
  { id: "period", label: "Period",       emoji: "🩸" },
  { id: "sick",   label: "Unwell",       emoji: "🤒" },
  { id: "lowmood",label: "Low mood",     emoji: "🌧" },
];

/** The four versions of a day. "What version of today are we running?" */
export const DAY_MODES = [
  { id: "flow",    label: "Full Flow",          emoji: "🌸", blurb: "You've got capacity. Run the whole plan, gently." },
  { id: "soft",    label: "Soft Day",           emoji: "🍵", blurb: "Lower the bar, keep the rhythm. Basics first." },
  { id: "battery", label: "Battery Saver",      emoji: "🔋", blurb: "Protect your energy. Only what truly matters." },
  { id: "mvd",     label: "Minimum Viable Day", emoji: "🤍", blurb: "Five tiny things. That's a full day today." },
];
export const dayModeFor = (id) => DAY_MODES.find((m) => m.id === id) || DAY_MODES[0];

/* ───────────── legacy vocabulary (journal / habits / goals / tasks) ───────────── */

export function moodEmoji(score) {
  if (score <= 1) return "😞"; if (score <= 3) return "😕"; if (score <= 5) return "😐";
  if (score <= 7) return "🙂"; if (score <= 9) return "😊"; return "🤩";
}
export function moodLabel(score) {
  if (score <= 2) return "Low"; if (score <= 4) return "Meh"; if (score <= 6) return "Okay";
  if (score <= 8) return "Good"; return "Great";
}

export const PROMPTS = [
  "What's one thing you're proud of today?",
  "Who or what are you grateful for right now?",
  "What energy do you want to bring to tomorrow?",
  "What did today teach you about yourself?",
  "Where did you grow this week, even a little?",
  "What's a small win you almost overlooked?",
  "What's been on your mind that you haven't said out loud?",
  "If today were a chapter title, what would it be?",
  "What's one thing you can let go of tonight?",
  "What's the next right step — just one?",
  "What did your body do for you today?",
  "When did you feel most like yourself today?",
];
export function randomPrompt() { return PROMPTS[Math.floor(Math.random() * PROMPTS.length)]; }
export function dailyPrompt() { return pickDaily(PROMPTS, "prompt"); }

export const TASK_CATEGORIES = [
  { id: "personal", label: "Personal", color: "#8E7CC3", icon: "🌸" },
  { id: "work",     label: "Work",     color: "#5E7FA3", icon: "💼" },
  { id: "health",   label: "Health",   color: "#4E6B57", icon: "🌿" },
  { id: "learning", label: "Learning", color: "#C2934B", icon: "📚" },
  { id: "errand",   label: "Errand",   color: "#8A8077", icon: "🛍" },
  { id: "social",   label: "Social",   color: "#C98B8B", icon: "💌" },
  { id: "finance",  label: "Money",    color: "#5C8C86", icon: "🪙" },
  { id: "creative", label: "Creative", color: "#D08A6A", icon: "🎨" },
  { id: "home",     label: "Home",     color: "#A08B6E", icon: "🕯" },
];
export const PRIORITIES = [
  { id: 0, label: "Someday", color: "#A39888" },
  { id: 1, label: "Normal",  color: "#5E7FA3" },
  { id: 2, label: "Important", color: "#C2934B" },
  { id: 3, label: "Must",    color: "#C0605A" },
];
export const GOAL_AREAS = [
  { id: "health", label: "Health", icon: "🌿" },
  { id: "career", label: "Career", icon: "💼" },
  { id: "relationships", label: "Relationships", icon: "💌" },
  { id: "finance", label: "Money", icon: "🪙" },
  { id: "learning", label: "Learning", icon: "📚" },
  { id: "creative", label: "Creative", icon: "🎨" },
  { id: "mindfulness", label: "Mind", icon: "🕊" },
  { id: "glow", label: "Glow up", icon: "✨" },
  { id: "home", label: "Home", icon: "🕯" },
];
export const GOAL_TIMEFRAMES = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "quarter", label: "This season" },
  { id: "year", label: "This year" },
  { id: "longTerm", label: "Future me" },
];
export const HABIT_FREQUENCIES = [
  { id: "daily", label: "Every day" },
  { id: "weekdays", label: "Weekdays" },
  { id: "weekends", label: "Weekends" },
  { id: "weekly", label: "Weekly" },
];

export function categoryFor(id) { return TASK_CATEGORIES.find((c) => c.id === id) || TASK_CATEGORIES[0]; }
export function priorityFor(id) { return PRIORITIES.find((p) => p.id === id) || PRIORITIES[1]; }
export function areaFor(id) { return GOAL_AREAS.find((a) => a.id === id) || GOAL_AREAS[0]; }

/** Hard streak: consecutive days ending today (or yesterday, so it doesn't "break" before you've had a chance). */
export function streakFor(logs, habitId) {
  const set = new Set(logs.filter((l) => l.habitId === habitId && l.completed).map((l) => dateKey(l.date)));
  let day = new Date();
  if (!set.has(dateKey(day))) day = addDays(day, -1);
  let n = 0;
  while (set.has(dateKey(day))) { n += 1; day = addDays(day, -1); }
  return n;
}
/** Soft streak: like a streak, but one missed day inside any 7-day window is forgiven. */
export function softStreak(doneKeys, today = new Date()) {
  const set = new Set(doneKeys);
  let day = new Date(today);
  if (!set.has(dateKey(day))) day = addDays(day, -1);
  let n = 0, graceUsedAt = null;
  for (let i = 0; i < 400; i++) {
    const k = dateKey(day);
    if (set.has(k)) n += 1;
    else if (graceUsedAt === null || diffDays(graceUsedAt, day) >= 7) {
      if (!set.has(dateKey(addDays(day, -1)))) break; // two misses in a row ends it
      graceUsedAt = new Date(day);
    } else break;
    day = addDays(day, -1);
  }
  return n;
}
export function completionsThisWeek(logs, habitId) {
  const weekStart = startOfWeek(new Date()).getTime();
  return logs.filter((l) => l.habitId === habitId && l.completed && startOfDay(l.date).getTime() >= weekStart).length;
}
export function wordCount(s) { return (s || "").trim().split(/\s+/).filter(Boolean).length; }

/* ───────────── units (metric, UK) ───────────── */
export function fmtMl(ml) { return ml >= 1000 ? `${(ml / 1000).toFixed(ml % 1000 ? 1 : 0)} L` : `${ml} ml`; }
export function fmtSteps(n) { return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n || 0); }
export function fmtHours(h) { if (!h) return "—"; const hh = Math.floor(h); const mm = Math.round((h - hh) * 60); return mm ? `${hh}h ${mm}m` : `${hh}h`; }
