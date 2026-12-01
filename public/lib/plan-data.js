// Plan — preset vs actual. "A structured life that bends instead of breaks."
//
// Non-negotiable: the ORIGINAL plan always stays visible. Presets are never
// deleted. Moving or replacing a block creates an `actual` copy that points
// back at its preset (presetId) and marks the preset "moved"/"replaced".
// Switching day type shelves untouched presets (archived: true) instead of
// deleting them, and brings them back if she switches back.
//
// planBlocks: { id, date, kind:"preset"|"actual", presetId, start, end, title,
//   area, status:"planned"|"done"|"skipped"|"moved"|"replaced", note, emoji,
//   + hint, slot (template slot), dayType (template id), reason (skip note),
//   archived (shelved by a day-type switch), doneAt }

import { state, upsert, upsertMany, remove, byId, getDay, updateDay } from "./store.js";
import { award } from "./bloom.js";
import { dateKey, parseKey, addDays, hhmmToMinutes, minutesToHHMM, nowMinutes, fmtDate, DAY_TYPES } from "./utils.js";
import { MEAL_SLOTS } from "./profile.js";

/* ───────────── vocabulary ───────────── */

export const AREAS = [
  { id: "care",   label: "Care",   emoji: "🧴", tone: "blush" },
  { id: "food",   label: "Food",   emoji: "🍓", tone: "peach" },
  { id: "move",   label: "Move",   emoji: "🌿", tone: "sage" },
  { id: "joy",    label: "Joy",    emoji: "🎨", tone: "lavender" },
  { id: "work",   label: "Work",   emoji: "💼", tone: "sky" },
  { id: "home",   label: "Home",   emoji: "🕯", tone: "butter" },
  { id: "rest",   label: "Rest",   emoji: "🌙", tone: "lavender" },
  { id: "social", label: "People", emoji: "🤍", tone: "blush" },
  { id: "learn",  label: "Learn",  emoji: "📚", tone: "sky" },
];
export const areaInfo = (id) => AREAS.find((a) => a.id === id) || AREAS[0];

/** Gentle swaps, by area. `mins` sets the new block's length. */
export const REPLACE_IDEAS = {
  food: [
    { title: "Yoghurt, granola + berries", emoji: "🫐", mins: 10 },
    { title: "Chicken + salad wrap", emoji: "🌯", mins: 10 },
    { title: "Beans on toast", emoji: "🍞", mins: 10 },
    { title: "Leftovers, reheated", emoji: "🍲", mins: 15 },
    { title: "Crackers, cheese + an apple", emoji: "🧀", mins: 5 },
    { title: "Tuna pasta pot", emoji: "🥫", mins: 15 },
  ],
  move: [
    { title: "10-min walk", emoji: "🚶🏽‍♀️", mins: 10 },
    { title: "Stretch on the floor", emoji: "🧘🏽‍♀️", mins: 10 },
    { title: "5-min kitchen dance", emoji: "💃🏽", mins: 5 },
    { title: "15-min dumbbells at home", emoji: "🏋🏽‍♀️", mins: 15 },
    { title: "20-min incline walk", emoji: "⛰", mins: 20 },
    { title: "Legs up the wall", emoji: "🦵🏽", mins: 5 },
  ],
  joy: [
    { title: "5-min sketch", emoji: "✏️", mins: 5 },
    { title: "One song on guitar", emoji: "🎸", mins: 5 },
    { title: "A few rows of crochet", emoji: "🧶", mins: 10 },
    { title: "Read 10 pages", emoji: "📖", mins: 15 },
    { title: "Photograph something pretty", emoji: "📷", mins: 5 },
    { title: "Doodle in your journal", emoji: "🖍", mins: 5 },
  ],
  work: [
    { title: "25-min focus sprint", emoji: "⏳", mins: 25 },
    { title: "Clear 5 emails", emoji: "📥", mins: 10 },
    { title: "Just open the doc", emoji: "📄", mins: 5 },
    { title: "One small task", emoji: "✅", mins: 15 },
    { title: "Tidy tomorrow's list", emoji: "📝", mins: 10 },
  ],
  home: [
    { title: "One-surface reset", emoji: "🧽", mins: 5 },
    { title: "Clothes off the chair", emoji: "👚", mins: 5 },
    { title: "Dishes + bin only", emoji: "🍽", mins: 10 },
    { title: "Make the bed + open a window", emoji: "🪟", mins: 5 },
    { title: "Tidy for one song", emoji: "🎶", mins: 4 },
  ],
  care: [
    { title: "Splash face + moisturiser", emoji: "💧", mins: 5 },
    { title: "Water + 3 slow breaths", emoji: "🫧", mins: 2 },
    { title: "Brush hair, fresh top", emoji: "🪮", mins: 5 },
    { title: "2 minutes of daylight", emoji: "☀️", mins: 2 },
  ],
  rest: [
    { title: "Lie down for 10 minutes", emoji: "🛏", mins: 10 },
    { title: "Tea with no screen", emoji: "🍵", mins: 10 },
    { title: "Warm shower", emoji: "🚿", mins: 15 },
    { title: "Breathe 4-7-8", emoji: "🌬", mins: 3 },
  ],
  social: [
    { title: "Send one voice note", emoji: "🎙", mins: 5 },
    { title: "Text someone you love", emoji: "💌", mins: 2 },
    { title: "Sit with family for 10 min", emoji: "🤍", mins: 10 },
    { title: "Call someone on a walk", emoji: "📞", mins: 15 },
  ],
  learn: [
    { title: "One 10-min lesson", emoji: "🎧", mins: 10 },
    { title: "Read one article", emoji: "📰", mins: 10 },
    { title: "Update one CV line", emoji: "🖋", mins: 5 },
    { title: "Watch one tutorial", emoji: "💡", mins: 15 },
  ],
};

/* ───────────── preset templates ─────────────
   Meals sit on MEAL_SLOTS times (regular eating every ~3h, Snack Box in the
   evening). Every day has a joy block — hobbies are equal to food and movement. */

const plus = (hhmm, mins) => minutesToHHMM(hhmmToMinutes(hhmm) + mins);
const T = (slot, start, end, title, area, emoji, hint = "") => ({ slot, start, end, title, area, emoji, hint });
const MEAL = Object.fromEntries(MEAL_SLOTS.map((s) => [s.id, s]));
const meal = (id, title, mins, hint) => T(id, MEAL[id].time, plus(MEAL[id].time, mins), title, "food", MEAL[id].emoji, hint);

const breakfast = (hint = "Protein + carb + a fruit. No rush.") => meal("breakfast", "Breakfast", 20, hint);
const midMorning = (hint = "Fruit + something with protein. Keeps the afternoon calm.") => meal("morning", "Mid-morning snack + water", 15, hint);
const lunch = (title = "Lunch", hint = "Protein + carb + veg. Sit down for it.") => meal("lunch", title, 30, hint);
const afternoon = (hint = "A proper snack, not a nibble. Regular eating is the structure.") => meal("afternoon", "Afternoon snack + tea", 15, hint);
const dinner = (hint = "Protein + carb + veg. Plate it, sit down, enjoy it.") => meal("dinner", "Dinner with family", 45, hint);
const snackbox = () => meal("snackbox", "Snack Box", 15, "Your treat, portioned and planned. Guilt-free, on purpose.");
const wake = (start, title = "Wake, water + daylight", hint = "A glass of water before your phone. Curtains open.") => T("wake", start, plus(start, 15), title, "care", "🌤", hint);
const roomReset = (start, title = "10-min room reset") => T("room", start, plus(start, 10), title, "home", "🕯", "Clothes away, one surface clear, window open. Your room regulates you.");
const windDown = (start, end, hint = "Phone on charge, skincare, herbal tea, a few lines in your journal.") => T("winddown", start, end, "Wind-down", "rest", "🫖", hint);
const sleep = (start) => T("sleep", start, plus(start, 15), "Lights out", "rest", "🌙", "Sleep is part of the plan.");
const joy = (start, end, title = "Joy time", hint = "Time on your hobby. As important as dinner.") => T("joy", start, end, title, "joy", "🎨", hint);
const family = (start, end, title = "Family time", emoji = "🤍", hint = "Sit with them. Phone in another room.") => T("family", start, end, title, "social", emoji, hint);

export const PRESET_TEMPLATES = {
  work: [
    wake("07:00"),
    T("amreset", "07:15", "07:45", "Morning reset", "care", "🧴", "Shower, skincare, get dressed. That's a win already."),
    T("commute", "07:50", "08:30", "Commute", "work", "🚆", "Podcast, playlist or just exist."),
    breakfast("At your desk or before you leave. Protein + carb + fruit."),
    T("focus", "09:00", "11:00", "Focus block", "work", "💻", "Your sharpest hours. One thing, phone face-down."),
    midMorning(),
    T("work", "11:15", "13:30", "Meetings + admin", "work", "📋", "Batch the small stuff."),
    lunch("Lunch away from the desk"),
    T("walk", "14:00", "14:15", "Lunch walk", "move", "🚶🏽‍♀️", "Ten minutes outside. Daylight counts double."),
    T("work2", "14:15", "16:30", "Afternoon work block", "work", "💼", "Pick the top three. The rest can wait."),
    afternoon(),
    T("wrap", "16:45", "17:30", "Wrap up + tomorrow's top 3", "work", "📝", "Close the loops so your evening is yours."),
    T("commute2", "17:30", "18:15", "Commute home", "rest", "🎧", "Playlist, no inbox."),
    joy("18:15", "18:45", "Joy time", "20–30 min on your hobby. As important as dinner."),
    dinner(),
    family("19:45", "20:30"),
    snackbox(),
    roomReset("20:45"),
    windDown("21:45", "22:45"),
    sleep("22:45"),
  ],
  wfh: [
    wake("07:30"),
    T("amreset", "07:45", "08:15", "Morning reset — properly dressed", "care", "🧴", "WFH still deserves real clothes. Shower, skincare, hair."),
    T("desk", "08:15", "08:25", "Set up your desk", "home", "🪴", "Clear surface, water bottle, window open."),
    breakfast("Away from the laptop. Protein + carb + fruit."),
    T("focus", "09:00", "11:00", "Deep focus block", "work", "💻", "Your sharpest hours. One tab, one task."),
    midMorning(),
    T("work", "11:15", "13:30", "Calls + admin", "work", "📋", "Batch the small stuff."),
    lunch("Lunch away from the laptop"),
    T("walk", "14:00", "14:20", "Fresh-air walk", "move", "🚶🏽‍♀️", "Round Bruce Castle Park or the block. Twenty minutes."),
    T("work2", "14:20", "16:30", "Afternoon work block", "work", "💼", "Top three only."),
    afternoon(),
    T("wrap", "16:45", "17:30", "Wrap up + close the laptop", "work", "📝", "Shut it, physically. Work is over."),
    joy("17:30", "18:00", "Joy time", "30 min on your hobby. As important as dinner."),
    T("learn", "18:00", "18:45", "Career hour", "learn", "📚", "CV, a course, one application. One focused thing."),
    dinner(),
    family("19:45", "20:30"),
    snackbox(),
    roomReset("20:45"),
    windDown("22:00", "23:00"),
    sleep("23:00"),
  ],
  gym: [
    wake("07:00"),
    T("amreset", "07:15", "07:45", "Morning reset", "care", "🧴", "Shower, skincare, pack your gym bag."),
    T("commute", "07:50", "08:30", "Commute", "work", "🚆", "Podcast, playlist or just exist."),
    breakfast("Protein + carb + fruit — fuel for later."),
    T("focus", "09:00", "11:00", "Focus block", "work", "💻", "Your sharpest hours. One thing, phone face-down."),
    midMorning(),
    T("work", "11:15", "13:30", "Meetings + admin", "work", "📋", "Batch the small stuff."),
    lunch("Lunch away from the desk"),
    T("work2", "14:00", "16:30", "Afternoon work block", "work", "💼", "Pick the top three."),
    afternoon("Fuel for the gym — fruit + yoghurt, or a wrap."),
    T("wrap", "16:45", "17:15", "Wrap up", "work", "📝", "Close the loops, then go."),
    T("gym", "17:30", "18:30", "Gym — incline walk + strength", "move", "🏋🏽‍♀️", "15 min incline walk to warm up, then 35 min strength. See Move for today's split."),
    T("hair", "18:30", "18:50", "Shower + curl care", "care", "🚿", "Rinse, condition, scrunch. Wash day? Keep the sweat gentle."),
    dinner(),
    joy("19:45", "20:15", "Joy time", "20 min on your hobby — a calm, creative cool-down."),
    snackbox(),
    roomReset("20:45"),
    T("stretch", "21:15", "21:25", "Stretch on the floor", "move", "🧘🏽‍♀️", "Ten minutes. Legs up the wall counts."),
    windDown("21:45", "22:45"),
    sleep("22:45"),
  ],
  weekend: [
    wake("08:00", "Slow wake, water + daylight", "No alarm energy. Water, curtains, a stretch."),
    breakfast("Something cosy — oats, a yoghurt bowl or toast with toppings."),
    T("amreset", "09:15", "09:45", "Morning reset", "care", "🧴", "Shower, skincare, comfy-but-cute clothes."),
    T("walk", "10:00", "10:45", "Weekend walk", "move", "🌾", "Tottenham Marshes or the Lordship Rec lake loop."),
    midMorning(),
    T("errands", "11:15", "12:30", "Errands + food shop", "home", "🛒", "Use the list. Bring a snack."),
    joy("12:30", "13:30", "Long joy session", "A proper hour on your hobby. This is the main event."),
    lunch(),
    T("friends", "14:15", "16:15", "Free time or see a friend", "social", "☕", "Coffee, a walk, a call. Or nothing at all."),
    afternoon(),
    T("week", "17:00", "17:20", "Gentle week-ahead glance", "home", "🗓", "Three priorities, one outfit. Nothing more."),
    roomReset("17:30"),
    dinner(),
    family("19:45", "20:30", "Family film or games", "🍿", "Snuggle in. Phone face-down."),
    snackbox(),
    windDown("22:00", "23:00"),
    sleep("23:00"),
  ],
  rest: [
    wake("08:00", "Slow wake, water + daylight", "No rush at all."),
    breakfast("Cosy and simple. In bed is allowed."),
    T("amreset", "09:30", "10:00", "Gentle reset — shower + comfy clothes", "care", "🛁", "Fresh clothes change the whole day."),
    midMorning(),
    T("walk", "11:30", "11:45", "Gentle walk", "move", "🍃", "Fifteen minutes of fresh air. Slow is perfect."),
    joy("12:15", "13:15", "Restorative joy", "Reading, a puzzle, crochet — something soft."),
    lunch(),
    T("rest", "14:15", "15:30", "Proper rest", "rest", "🛋", "Nap, sofa, a film. Rest is the work today."),
    afternoon(),
    T("call", "17:00", "17:15", "Message someone you love", "social", "💌", "A voice note counts."),
    roomReset("17:30"),
    dinner(),
    family("19:45", "20:30"),
    snackbox(),
    windDown("21:15", "22:15", "Bath or long shower, skincare, a soft playlist."),
    sleep("22:30"),
  ],
  travel: [
    wake("07:00"),
    T("pack", "07:15", "07:45", "Morning reset + pack your bag", "care", "🎒", "Water bottle, a snack, charger, lip balm."),
    breakfast("Before you go, or packed for the journey."),
    T("travel", "08:50", "09:30", "Travel", "rest", "🚆", "Podcast, playlist or window-gazing."),
    T("plans", "09:30", "11:00", "Out & about", "social", "🗺", "Appointments, plans, exploring."),
    midMorning("From your bag — fruit + a protein snack."),
    T("plans2", "11:15", "13:30", "More plans", "social", "🛍", "Take breaks. Water counts."),
    lunch("Lunch — sit down somewhere nice"),
    T("walk", "14:00", "14:30", "Walk + explore", "move", "👟", "Take the long way between places. Steps count."),
    T("plans3", "14:30", "16:30", "Afternoon plans", "social", "☕", ""),
    afternoon(),
    joy("16:45", "17:05", "Joy on the go", "Photos, a sketch, a few journal lines."),
    T("home", "17:30", "18:30", "Head home", "rest", "🏡", "Decompress. No inbox."),
    dinner(),
    roomReset("19:45", "Unpack + 10-min room reset"),
    snackbox(),
    windDown("21:45", "22:45"),
    sleep("22:45"),
  ],
};

/* ───────────── reading ───────────── */

const live = () => state.planBlocks.value.filter((b) => !b.archived);
const nowIso = () => new Date().toISOString();
export const isToday = (date) => date === dateKey();
/** Length of a block in minutes (handles blocks that cross midnight). */
export function durationOf(b) {
  let d = hhmmToMinutes(b.end) - hhmmToMinutes(b.start);
  if (d <= 0) d += 1440;
  return Math.max(5, d);
}
export const dayTypeInfo = (id) => DAY_TYPES.find((t) => t.id === id) || DAY_TYPES[0];

export function presetsFor(date, { archived = false } = {}) {
  return state.planBlocks.value.filter((b) => b.date === date && b.kind === "preset" && !!b.archived === archived);
}
export function hasPlan(date) { return state.planBlocks.value.some((b) => b.date === date && !b.archived); }
/** Set of dates (YYYY-MM-DD) that have any live block — for week-strip dots. */
export function plannedDates() { return new Set(live().map((b) => b.date)); }

function copiesOf(presetId) { return live().filter((b) => b.kind === "actual" && b.presetId === presetId); }
function latestCopy(presetId) {
  return copiesOf(presetId).sort((a, b) => ((a.updatedAt || "") < (b.updatedAt || "") ? 1 : -1))[0] || null;
}
/** Any block id → { block, preset, actual } (preset null for ad-hoc blocks). */
function resolve(id) {
  const b = byId("planBlocks", id);
  if (!b) return {};
  if (b.kind === "preset") return { block: b, preset: b, actual: latestCopy(b.id) };
  if (b.presetId) return { block: b, preset: byId("planBlocks", b.presetId), actual: b };
  return { block: b, preset: null, actual: b };
}

/** Day type for a date with no plan yet: day record → weekend → prefs. */
export function defaultDayType(date = dateKey()) {
  const d = getDay(date).dayType;
  if (d && PRESET_TEMPLATES[d]) return d;
  const wd = parseKey(date).getDay();
  if (wd === 0 || wd === 6) return "weekend";
  const pref = state.prefs.value.defaultDayType;
  return PRESET_TEMPLATES[pref] ? pref : "work";
}
/** Day type the plan is actually running for this date. */
export function currentDayType(date = dateKey()) {
  const ps = presetsFor(date);
  if (!ps.length) return defaultDayType(date);
  const d = getDay(date).dayType;
  if (d && ps.some((p) => p.dayType === d)) return d;
  const count = {};
  ps.forEach((p) => { if (p.dayType) count[p.dayType] = (count[p.dayType] || 0) + 1; });
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || defaultDayType(date);
}

/* ───────────── creating presets ───────────── */

function makePresets(date, type) {
  const sleepH = state.prefs.value.targets?.sleepH || 8;
  return (PRESET_TEMPLATES[type] || PRESET_TEMPLATES.work).map((t) => ({
    ...t,
    hint: t.slot === "sleep" ? `Aim for ${sleepH} hours. Tomorrow starts gently.` : t.hint,
    date, kind: "preset", presetId: null, status: "planned", note: "", dayType: type,
  }));
}
/** Records that bring a day type's blocks in: shelved ones first, then fresh template blocks for missing slots. */
function bringIn(date, type, haveSlots) {
  const out = [];
  for (const p of presetsFor(date, { archived: true })) {
    if (p.dayType !== type || haveSlots.has(p.slot)) continue;
    haveSlots.add(p.slot);
    out.push({ ...p, archived: false });
  }
  for (const p of makePresets(date, type)) if (!haveSlots.has(p.slot)) { haveSlots.add(p.slot); out.push(p); }
  return out;
}

const inflight = new Map();
/** Create the preset plan for a date from its template if it has none. Never duplicates. */
export function ensureDayPlan(date = dateKey(), dayType) {
  if (inflight.has(date)) return inflight.get(date);
  const job = (async () => {
    const existing = presetsFor(date);
    if (existing.length) return existing;
    const type = PRESET_TEMPLATES[dayType] ? dayType : defaultDayType(date);
    return upsertMany("planBlocks", bringIn(date, type, new Set()));
  })().finally(() => inflight.delete(date));
  inflight.set(date, job);
  return job;
}

/**
 * Switch a date's day type. Untouched presets are shelved (never deleted);
 * touched ones (done, moved, skipped, swapped, noted) stay exactly as they are.
 */
export async function switchTemplate(date, dayType) {
  if (!PRESET_TEMPLATES[dayType]) return [];
  await updateDay({ dayType }, date);
  const current = presetsFor(date);
  if (!current.length) return ensureDayPlan(date, dayType);
  if (current.every((p) => p.dayType === dayType)) return current;
  const copied = new Set(live().filter((b) => b.kind === "actual" && b.presetId).map((b) => b.presetId));
  const touched = (p) => p.status !== "planned" || !!p.note || copied.has(p.id);
  const keep = current.filter((p) => touched(p) || p.dayType === dayType);
  const shelve = current.filter((p) => !touched(p) && p.dayType !== dayType);
  const have = new Set(keep.map((p) => p.slot).filter(Boolean));
  const recs = [...shelve.map((p) => ({ ...p, archived: true })), ...bringIn(date, dayType, have)];
  return recs.length ? upsertMany("planBlocks", recs) : [];
}

/* ───────────── the timeline ───────────── */

function makeRow(preset, actual, eff, extra = {}) {
  const done = (preset && preset.status === "done") || (actual && actual.status === "done");
  const skipped = (preset && preset.status === "skipped") || (actual && actual.status === "skipped");
  let change = null;
  if (extra.incoming) change = "incoming";
  else if (preset && (preset.status === "moved" || preset.status === "replaced")) change = preset.status;
  const status = done ? "done" : skipped ? "skipped" : change === "incoming" ? "moved" : (preset || actual).status;
  return {
    key: preset && !extra.incoming ? preset.id : actual.id,
    preset, actual, status, change, start: eff.start, end: eff.end,
    away: extra.away || null, incoming: extra.incoming || null, adhoc: !!extra.adhoc,
  };
}

/**
 * Rows for a date: { key, preset, actual|null, status, change, start, end, away, incoming, adhoc }.
 * order "effective" (default) sorts by where things actually sit now; "preset" by the original plan.
 */
export function timeline(date = dateKey(), { order = "effective" } = {}) {
  const all = live();
  const copies = new Map();
  for (const b of all) {
    if (b.kind !== "actual" || !b.presetId) continue;
    const prev = copies.get(b.presetId);
    if (!prev || (b.updatedAt || "") > (prev.updatedAt || "")) copies.set(b.presetId, b);
  }
  const rows = [];
  const presetIds = new Set();
  for (const p of all) {
    if (p.kind !== "preset" || p.date !== date) continue;
    presetIds.add(p.id);
    const a = copies.get(p.id) || null;
    const away = a && a.date !== date ? a.date : null;
    rows.push(makeRow(p, a, a && !away ? a : p, { away }));
  }
  for (const a of all) {
    if (a.kind !== "actual" || a.date !== date) continue;
    if (a.presetId && (presetIds.has(a.presetId) || copies.get(a.presetId) !== a)) continue;
    const p = a.presetId ? byId("planBlocks", a.presetId) : null;
    rows.push(makeRow(p, a, a, p ? { incoming: p.date } : { adhoc: true }));
  }
  const k = (r) => (order === "preset" && r.preset && !r.incoming ? r.preset.start : r.start);
  return rows.sort((a, b) => k(a).localeCompare(k(b)) || a.start.localeCompare(b.start));
}

export function summary(date = dateKey()) {
  const rows = timeline(date);
  const here = rows.filter((r) => !r.away);
  const n = (list, f) => list.filter(f).length;
  return {
    total: here.length,
    done: n(here, (r) => r.status === "done"),
    moved: n(rows, (r) => r.change === "moved"),
    replaced: n(rows, (r) => r.change === "replaced"),
    skipped: n(here, (r) => r.status === "skipped"),
    planned: n(here, (r) => r.status !== "done" && r.status !== "skipped"),
  };
}

/** What's on now (or next) — the "what should I do right now?" answer. */
export function nextUp(date = dateKey(), count = 4) {
  const now = isToday(date) ? nowMinutes() : -1;
  return timeline(date).filter((r) => !r.away && r.status !== "done" && r.status !== "skipped"
    && (hhmmToMinutes(r.end) > now || hhmmToMinutes(r.end) <= hhmmToMinutes(r.start))).slice(0, count);
}
/**
 * Planned rows today whose time has already passed — only blocks that were on
 * the plan before they ended (a plan made at 8pm hasn't "missed" its morning).
 */
export function missed(date = dateKey()) {
  if (!isToday(date)) return [];
  const now = nowMinutes();
  const day0 = parseKey(date).getTime();
  return timeline(date).filter((r) => {
    const b = r.preset || r.actual;
    if (r.status !== "planned" || r.away || b.slot === "sleep") return false;
    const end = hhmmToMinutes(r.end);
    if (end > now || end <= hhmmToMinutes(r.start)) return false;
    return !b.createdAt || new Date(b.createdAt).getTime() < day0 + end * 60000;
  });
}

/* ───────────── changing the day (originals always kept) ───────────── */

const xp = (kind, key, label) => award(kind, { dedupeKey: key, label }).catch(() => null);
const shortDay = (date) => fmtDate(parseKey(date), { weekday: "short" });

/** Tick a block. Moved/swapped blocks tick their actual copy; the preset keeps its label. */
export async function markDone(id) {
  const { block, preset, actual } = resolve(id);
  if (!block) return null;
  const target = actual || block;
  await upsert("planBlocks", { ...target, status: "done", doneAt: nowIso() });
  return xp("task", `plan-done:${(preset || target).id}`, `${target.title} — done`);
}

/** Skip with an optional note. The preset stays on the plan, marked skipped. */
export async function skip(id, note = "", { quiet = false } = {}) {
  const { block, preset, actual } = resolve(id);
  if (!block) return null;
  const reason = String(note || "").trim();
  if (preset) {
    for (const c of copiesOf(preset.id)) await remove("planBlocks", c.id);
    await upsert("planBlocks", { ...preset, status: "skipped", reason });
  } else await upsert("planBlocks", { ...actual, status: "skipped", reason });
  if (!reason || quiet) return null;
  return xp("plan", `plan:${(preset || block).id}`, "Skipped with care");
}

/** Move to new times (and optionally another date). Preset → "moved" + an actual copy. */
export async function moveTo(id, start, end, toDate, { quiet = false } = {}) {
  const { block, preset, actual } = resolve(id);
  if (!block || !start) return null;
  const cur = actual || block;
  if (!end || hhmmToMinutes(end) <= hhmmToMinutes(start)) end = plus(start, durationOf(cur));
  if (!preset) {
    await upsert("planBlocks", { ...actual, start, end, date: toDate || actual.date });
    return quiet ? null : xp("plan", `plan:${actual.id}`, `Moved to ${start}`);
  }
  const date = toDate || (actual ? actual.date : preset.date);
  // moved straight back to where it started → it's simply the original again
  if (preset.status === "moved" && date === preset.date && start === preset.start && end === preset.end) {
    await undo(preset.id);
    return null;
  }
  const copy = actual
    ? { ...actual, start, end, date, status: actual.status === "skipped" ? "planned" : actual.status }
    : { kind: "actual", presetId: preset.id, date, start, end, title: preset.title, area: preset.area,
        emoji: preset.emoji, hint: preset.hint || "", status: "planned", note: "" };
  await upsert("planBlocks", copy);
  await upsert("planBlocks", { ...preset, status: preset.status === "replaced" ? "replaced" : "moved", reason: "" });
  if (quiet) return null;
  const when = date !== preset.date ? `${shortDay(date)} ${start}` : start;
  return xp("plan", `plan:${preset.id}`, `Moved to ${when} — original kept`);
}

/** Swap for something else ({title, area, emoji, mins}). Preset → "replaced" + an actual copy. */
export async function replaceWith(id, { title, area, emoji, mins } = {}, { quiet = false } = {}) {
  const { block, preset, actual } = resolve(id);
  const name = String(title || "").trim();
  if (!block || !name) return null;
  const base = actual || preset;
  const newArea = area || base.area;
  const patch = {
    title: name, area: newArea, hint: "",
    emoji: emoji || (newArea === base.area ? base.emoji : areaInfo(newArea).emoji),
    end: mins ? plus(base.start, mins) : base.end,
  };
  if (!preset) {
    await upsert("planBlocks", { ...actual, ...patch });
    return null;
  }
  const copy = actual
    ? { ...actual, ...patch, status: "planned" }
    : { kind: "actual", presetId: preset.id, date: preset.date, start: preset.start, status: "planned", note: "", ...patch };
  await upsert("planBlocks", copy);
  await upsert("planBlocks", { ...preset, status: "replaced", reason: "" });
  return quiet ? null : xp("plan", `plan:${preset.id}`, `Swapped for ${name}`);
}

/** A note on the original (or on an ad-hoc block). */
export async function addNote(id, note) {
  const { block, preset } = resolve(id);
  if (!block) return null;
  return upsert("planBlocks", { ...(preset || block), note: String(note || "").trim() });
}

/** Add an ad-hoc block to the actual timeline. */
export async function addBlock(date, block) {
  const area = block.area || "care";
  const start = block.start || minutesToHHMM(Math.ceil(nowMinutes() / 15) * 15);
  const end = block.end && hhmmToMinutes(block.end) > hhmmToMinutes(start) ? block.end : plus(start, 30);
  return upsert("planBlocks", {
    kind: "actual", presetId: null, status: "planned", note: "", hint: "",
    emoji: areaInfo(area).emoji, ...block, date, area, start, end, title: String(block.title || "").trim() || "Something for me",
  });
}

/** Back to the original plan. Removes only the actual copy — never the preset. */
export async function undo(id) {
  const { block, preset, actual } = resolve(id);
  if (!block) return null;
  if (!preset) return upsert("planBlocks", { ...actual, status: "planned", reason: "", doneAt: null });
  for (const c of copiesOf(preset.id)) await remove("planBlocks", c.id);
  return upsert("planBlocks", { ...preset, status: "planned", reason: "", doneAt: null });
}

/** Delete an ad-hoc block she added herself. Presets can't be deleted. */
export async function removeBlock(id) {
  const b = byId("planBlocks", id);
  if (!b || b.kind !== "actual" || b.presetId) return false;
  await remove("planBlocks", id);
  return true;
}

/* ───────────── softening + re-entry (recovery, not failure) ───────────── */

function softenParts(date, mode) {
  const now = isToday(date) ? nowMinutes() : -1;
  const all = timeline(date);
  const rows = all.filter((r) => r.preset && !r.incoming && r.status === "planned" && hhmmToMinutes(r.end) > now);
  const doneArea = (area) => all.some((r) => r.status === "done" && (r.actual || r.preset).area === area);
  const keepMove = doneArea("move") ? null : rows.filter((r) => r.preset.area === "move").sort((a, b) => durationOf(a.preset) - durationOf(b.preset))[0];
  const keepJoy = doneArea("joy") ? null : rows.find((r) => r.preset.area === "joy");
  const skipIds = rows.filter((r) => {
    const a = r.preset.area;
    if (a === "move") return r !== keepMove;
    if (a === "joy") return r !== keepJoy;
    if (a === "learn") return true;
    if (a === "home") return mode === "mvd" || durationOf(r.preset) > 20;
    return false;
  }).map((r) => r.preset.id);
  const swaps = [];
  if (keepMove && durationOf(keepMove.preset) > 20) swaps.push({ id: keepMove.preset.id, idea: REPLACE_IDEAS.move[mode === "mvd" ? 1 : 0] });
  if (mode === "mvd" && keepJoy && durationOf(keepJoy.preset) > 30) swaps.push({ id: keepJoy.preset.id, idea: REPLACE_IDEAS.joy[0] });
  return { skipIds, swaps };
}
/** Preset ids it gently suggests skipping on a battery/mvd day. Keeps meals, sleep, one movement, one joy. */
export const softenPlan = (date = dateKey(), mode = "battery") => softenParts(date, mode).skipIds;
/** Suggested gentler swaps on a soft day: [{ id, idea }]. */
export const softenSwaps = (date = dateKey(), mode = "battery") => softenParts(date, mode).swaps;

/** Apply softening: skips (note "softened for energy") and swaps. Nothing is deleted. */
export async function applySoften(date, skipIds = [], swaps = []) {
  for (const id of skipIds) await skip(id, "softened for energy", { quiet: true });
  for (const s of swaps) await replaceWith(s.id, s.idea, { quiet: true });
  await updateDay({ planSoftenedAt: nowIso() }, date);
  return xp("plan", `plan-soften:${date}`, "Softened the day — that's wisdom");
}

/** Re-entry: push everything still to come (and just missed) later by `mins`. */
export async function shiftRemaining(date, mins = 30) {
  const now = isToday(date) ? nowMinutes() : -1;
  const rows = timeline(date).filter((r) => r.status === "planned" && !r.away && r.preset?.slot !== "sleep"
    && hhmmToMinutes(r.end) > now - 90 && hhmmToMinutes(r.start) + mins < 23 * 60 + 30);
  for (const r of rows) await moveTo(r.key, plus(r.start, mins), plus(r.end, mins), null, { quiet: true });
  return rows.length ? xp("recovery", `plan-reentry:${date}`, "Re-entered the day gently") : null;
}
/** Re-entry: let the missed blocks go (skipped with a kind note), start fresh from now. */
export async function letGo(date) {
  const rows = missed(date);
  for (const r of rows) await skip(r.key, "let go — fresh start", { quiet: true });
  return rows.length ? xp("recovery", `plan-reentry:${date}`, "Fresh start — that's recovery") : null;
}

/** Compact text of a day for AI prompts. */
export function planText(date = dateKey()) {
  return timeline(date, { order: "preset" }).filter((r) => r.preset && !r.incoming).map((r) => {
    const p = r.preset;
    const tail = r.change === "moved" ? ` → moved to ${r.away ? shortDay(r.away) + " " : ""}${r.actual?.start}`
      : r.change === "replaced" ? ` → swapped for ${r.actual?.title}` : r.status !== "planned" ? ` (${r.status})` : "";
    return `${p.start} ${p.title}${tail}`;
  });
}
