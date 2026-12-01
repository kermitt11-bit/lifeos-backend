// App state. Every collection is a signal holding an array, mirrored to
// IndexedDB. The App component re-renders on any change, so views simply
// read `state.<collection>.value` and call `upsert` / `remove`.

import { signal } from "./signal.js";
import * as db from "./db.js";
import { dateKey, uuid } from "./utils.js";
import { DEFAULT_EQUIPMENT } from "./profile.js";

export const COLLECTIONS = db.STORES.filter((s) => s !== "kv");

export const DEFAULT_PREFS = {
  userName: "",
  themePref: "system",          // "system" | "light" | "dark"
  hasOnboarded: false,
  targets: { waterMl: 2000, sleepH: 8, steps: 8000, glassMl: 250 },
  equipment: DEFAULT_EQUIPMENT,
  defaultDayType: "work",
  showNumbers: false,           // food: show kcal/macros (off by default — structure, not obsession)
  washDay: "sun",               // curly-hair wash day (mon..sun) for workout planning
  reminderHour: 21,
  reminderEnabled: false,
  aiEndpoint: "/api/aura",
  aiEnabled: true,
  seenTips: {},
};

export const state = Object.fromEntries(COLLECTIONS.map((c) => [c, signal([])]));
state.prefs = signal({ ...DEFAULT_PREFS });
state.ready = signal(false);

// Legacy aliases used by the original views (read-only views of prefs).
Object.defineProperty(state, "userName", { get: () => ({ get value() { return state.prefs.value.userName; } }) });
Object.defineProperty(state, "themePref", { get: () => ({ get value() { return state.prefs.value.themePref; } }) });
Object.defineProperty(state, "hasOnboarded", { get: () => ({ get value() { return state.prefs.value.hasOnboarded; } }) });
Object.defineProperty(state, "reminderHour", { get: () => ({ get value() { return state.prefs.value.reminderHour; } }) });
Object.defineProperty(state, "reminderEnabled", { get: () => ({ get value() { return state.prefs.value.reminderEnabled; } }) });

/** Subscribe to every signal; returns an unsubscribe. */
export function subscribeAll(fn) {
  const offs = [...COLLECTIONS.map((c) => state[c].subscribe(fn)), state.prefs.subscribe(fn), state.ready.subscribe(fn)];
  return () => offs.forEach((o) => o());
}

const LEGACY_KV = ["userName", "themePref", "reminderHour", "reminderEnabled", "hasOnboarded"];

export async function load() {
  for (const c of COLLECTIONS) {
    try { state[c].value = await db.getAll(c); } catch (e) { console.warn("load", c, e); }
  }
  let prefs = await db.kvGet("prefs", null);
  if (!prefs) {
    // migrate v1 individual kv keys
    prefs = { ...DEFAULT_PREFS };
    for (const k of LEGACY_KV) {
      const v = await db.kvGet(k, undefined);
      if (v !== undefined && v !== null) prefs[k] = v;
    }
  }
  state.prefs.value = { ...DEFAULT_PREFS, ...prefs, targets: { ...DEFAULT_PREFS.targets, ...(prefs.targets || {}) } };
  state.ready.value = true;
}

/** Merge a patch into prefs and persist. */
export async function setPrefs(patch) {
  const next = { ...state.prefs.value, ...patch };
  state.prefs.value = next;
  await db.kvSet("prefs", next);
  return next;
}
export const setPref = (key, value) => setPrefs({ [key]: value });
/** Legacy: setKV("userName", "Kerms") */
export const setKV = (key, value) => setPrefs({ [key]: value });

export async function upsert(collection, item) {
  if (!state[collection] || !COLLECTIONS.includes(collection)) throw new Error("unknown collection: " + collection);
  const now = new Date().toISOString();
  const rec = { createdAt: now, ...item, id: item.id || uuid(), updatedAt: now };
  await db.put(collection, rec);
  const list = state[collection].value.slice();
  const i = list.findIndex((x) => x.id === rec.id);
  if (i >= 0) list[i] = rec; else list.push(rec);
  state[collection].value = list;
  return rec;
}

export async function upsertMany(collection, items) {
  const now = new Date().toISOString();
  const recs = items.map((it) => ({ createdAt: now, ...it, id: it.id || uuid(), updatedAt: now }));
  await db.bulkPut(collection, recs);
  const byId = new Map(state[collection].value.map((x) => [x.id, x]));
  recs.forEach((r) => byId.set(r.id, r));
  state[collection].value = [...byId.values()];
  return recs;
}

export async function remove(collection, id) {
  await db.remove(collection, id);
  state[collection].value = state[collection].value.filter((x) => x.id !== id);
}

export const byId = (collection, id) => state[collection].value.find((x) => x.id === id) || null;

/* ───────────── the day record ─────────────
   One per local date, id "YYYY-MM-DD". Shared by Home, Food, Move, Reset…
   {
     id, dayType, mode ("flow"|"soft"|"battery"|"mvd"), modeLocked (bool: user chose it),
     mood (MOODS id), energy (ENERGY id), health (HEALTH_MODES id),
     focus (string), morning: {[stepId]: true}, evening: {[stepId]: true}, mvd: {[itemId]: true},
     waterMl, sleepH, steps, notes, checkinAt
   }
*/
export function getDay(key = dateKey()) {
  return state.days.value.find((d) => d.id === key) || { id: key };
}
// Day writes are queued so rapid taps (e.g. "+ glass" twice) never read a stale record.
let dayQueue = Promise.resolve();
/** Merge a patch (object, or fn(current) → object) into a day record. */
export function updateDay(patch, key = dateKey()) {
  const run = () => {
    const cur = getDay(key);
    const p = typeof patch === "function" ? patch(cur) : patch;
    return upsert("days", { ...cur, ...p, id: key });
  };
  dayQueue = dayQueue.then(run, run);
  return dayQueue;
}
/** Add to a numeric field on a day record (e.g. waterMl). */
export function bumpDay(field, amount, key = dateKey()) {
  return updateDay((cur) => ({ [field]: Math.max(0, (Number(cur[field]) || 0) + amount) }), key);
}

/* ───────────── import / export ───────────── */

export async function exportJSON() {
  const data = await db.exportAll();
  return JSON.stringify({ app: "life-bloom", version: 3, exportedAt: new Date().toISOString(), ...data }, null, 2);
}

export async function importJSON(text) {
  const parsed = JSON.parse(text);
  let count = 0;
  for (const c of COLLECTIONS) {
    const items = Array.isArray(parsed[c]) ? parsed[c].filter(Boolean) : [];
    if (items.length) { await db.bulkPut(c, items); count += items.length; }
    state[c].value = await db.getAll(c);
  }
  const kv = Array.isArray(parsed.kv) ? parsed.kv : [];
  const prefsRow = kv.find((r) => r.id === "prefs");
  if (prefsRow) await setPrefs(prefsRow.value);
  return count;
}

export async function eraseAll() {
  await db.clearAll();
  for (const c of COLLECTIONS) state[c].value = [];
  state.prefs.value = { ...DEFAULT_PREFS };
}
