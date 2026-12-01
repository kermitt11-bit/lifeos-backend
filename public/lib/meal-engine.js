// Meal engine — "how to use what I have, and when". Pure functions, no state:
// give it pantry names (+ energy) and it ranks her recipes per slot.
//
//   suggestForSlot("lunch", ["tuna", "wholemeal wraps"], { energy: "low" })
//     → [{ recipe, missing: [], ready: true, score, have: [...] }, …]
//   planDay(pantryNames, { energy, pinned: { lunch: "tuna-wrap" } })
//     → { breakfast: pick, morning: pick, lunch: pick, afternoon: pick, dinner: pick }
//
// Every result passes profile.js hasBannedIngredient() === false (checked here
// defensively, whatever the data says). Treats are not planned here — they
// live in the Snack Box (see suggestTreats).

import { RECIPES, RESCUE_BY_SLOT } from "./food-recipes.js";
import { ALIASES, SPELLING, SNACK_BOX, QUICK_STAPLES, APPROVED_FOODS } from "./food-data.js";
import { hasBannedIngredient, MEAL_SLOTS } from "./profile.js";
import { seeded, dateKey } from "./utils.js";

/* ───────────── names ───────────── */

const singular = (w) => {
  if (w.length <= 3) return w;
  if (w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.endsWith("oes")) return w.slice(0, -2);
  if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) return w.slice(0, -1);
  return w;
};

/** Matching key: lowercase, UK spelling, punctuation-free, singular words. */
export function canon(name) {
  let s = String(name || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").replace(/-/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/\byogurt\b/g, "yoghurt");
  return s.split(" ").map(singular).join(" ");
}

/** What gets stored in the pantry: lowercase, trimmed, her UK names. */
export function normaliseName(input) {
  let s = String(input || "").toLowerCase().replace(/\s+/g, " ").trim();
  if (SPELLING[s]) return SPELLING[s];
  s = s.replace(/\byogurt\b/g, "yoghurt");
  return s;
}

/** Plain describing words that never change what an ingredient is. */
const DESCRIPTORS = new Set([
  "fresh", "frozen", "tinned", "canned", "cooked", "leftover", "microwave", "brown", "white",
  "basmati", "jasmine", "wholemeal", "wholewheat", "whole", "red", "yellow", "cherry", "baby",
  "natural", "plain", "greek", "light", "lean", "organic", "mini", "large", "small", "mixed",
  "sliced", "grated", "ripe", "unsalted", "salted", "roasted", "boneless", "skinless",
  "mature", "british", "smooth", "crunchy", "big", "little", "pack", "bag", "of", "free", "range",
]);

const ALIAS_INDEX = (() => {
  const m = new Map();
  for (const [k, list] of Object.entries(ALIASES)) m.set(canon(k), list.map(canon));
  return m;
})();

/** Build a matcher for a pantry list. matcher.has("feta|halloumi") → bool */
export function makeMatcher(pantryNames = []) {
  const items = [...new Set(pantryNames.map(canon).filter(Boolean))];
  const set = new Set(items);
  const one = (need) => {
    const c = canon(need);
    if (!c) return null;
    const options = [c, ...(ALIAS_INDEX.get(c) || [])];
    for (const o of options) if (set.has(o)) return o;
    // "basmati rice" satisfies "rice"; "sweet potato" does not satisfy "potato"
    for (const o of options) {
      const hit = items.find((p) => p.endsWith(" " + o) && p.slice(0, -(o.length + 1)).split(" ").every((w) => DESCRIPTORS.has(w)));
      if (hit) return hit;
    }
    return null;
  };
  const which = (need) => {
    for (const alt of String(need).split("|")) { const h = one(alt); if (h) return h; }
    return null;
  };
  return { has: (need) => !!which(need), which, size: items.length };
}

/** "feta|halloumi" → "feta or halloumi" */
export const needLabel = (need) => String(need).split("|").map((s) => s.trim()).join(" or ");

/* ───────────── safety ───────────── */

export function recipeText(r) {
  return [r.name, ...(r.needs || []), ...(r.nice || []), r.portion, ...(r.steps || [])].join(" · ");
}
export const isAllowed = (r) => !!r && !hasBannedIngredient(recipeText(r));
/** The library she can actually be offered. */
export const SAFE_RECIPES = RECIPES.filter(isAllowed);
export const recipeById = (id) => SAFE_RECIPES.find((r) => r.id === id) || null;

/* ───────────── ranking ───────────── */

export const isLowEnergy = (energy) => energy === "low" || energy === "depleted";
const QUICK = (r) => r.tags.includes("5-min") || r.tags.includes("no-cook") || r.tags.includes("rescue");

/** Evaluate one recipe against a matcher. */
export function evaluate(recipe, matcher) {
  const missing = recipe.needs.filter((n) => !matcher.has(n));
  const have = [...recipe.needs, ...recipe.nice].filter((n) => matcher.has(n)).map((n) => matcher.which(n));
  const niceHave = recipe.nice.filter((n) => matcher.has(n)).length;
  const uses = recipe.needs.map((n) => matcher.which(n)).filter(Boolean);
  return { recipe, missing: missing.map(needLabel), ready: missing.length === 0, have, niceHave, uses };
}

function score(ev, { energy, seed, usedItems }) {
  const r = ev.recipe;
  let s = ev.ready ? 100 : -30 * ev.missing.length;
  s += (r.needs.length - ev.missing.length) * 6 + ev.niceHave * 4;
  if (r.tags.includes("safe")) s += 3;
  if (r.tags.includes("high-protein")) s += 2;
  if (isLowEnergy(energy)) {
    if (QUICK(r)) s += 30;
    s -= Math.max(0, r.minutes - 10);
  } else {
    if (r.tags.includes("rescue")) s -= 12;            // a fallback, not the default
    if (energy === "high" && r.minutes >= 10) s += 4;   // capacity for a proper cook
  }
  if (usedItems) s -= 9 * ev.uses.filter((u) => usedItems.has(u)).length;  // vary the day
  s += seeded(`${seed}:${r.id}`) * 8;                 // same pick all day, new pick tomorrow
  return Math.round(s * 10) / 10;
}

/**
 * Ranked suggestions for a slot. Ready recipes always come first; when nothing
 * fits, the closest ones follow with what's missing.
 */
export function suggestForSlot(slotId, pantryNames = [], opts = {}) {
  const { exclude = [], energy = "medium", seed = dateKey(), usedItems = null, limit } = opts;
  const matcher = opts.matcher || makeMatcher(pantryNames);
  const out = SAFE_RECIPES
    .filter((r) => r.slots.includes(slotId) && !exclude.includes(r.id))
    .map((r) => { const ev = evaluate(r, matcher); return { ...ev, score: score(ev, { energy, seed: seed + slotId, usedItems }) }; })
    .filter((x) => isAllowed(x.recipe))
    .sort((a, b) => (b.ready - a.ready) || (b.score - a.score));
  return limit ? out.slice(0, limit) : out;
}

/** Slots the engine plans (treat slots belong to the Snack Box). */
export const PLANNED_SLOTS = MEAL_SLOTS.filter((s) => s.kind !== "treat");

/**
 * One pick per slot, no duplicates across the day.
 * opts.pinned: { slotId: recipeId } — choices she already made (swaps, eaten).
 */
export function planDay(pantryNames = [], opts = {}) {
  const { energy = "medium", seed = dateKey(), pinned = {} } = opts;
  const matcher = makeMatcher(pantryNames);
  const used = new Set(Object.values(pinned).filter(Boolean));
  const usedItems = new Set();
  const plan = {};
  for (const slot of PLANNED_SLOTS) {
    const pin = pinned[slot.id] && recipeById(pinned[slot.id]);
    let pick = null;
    if (pin) {
      const ev = evaluate(pin, matcher);
      pick = { ...ev, score: 0, pinned: true };
    } else {
      pick = suggestForSlot(slot.id, pantryNames, { matcher, energy, seed, usedItems, exclude: [...used] })[0] || null;
    }
    if (pick) { used.add(pick.recipe.id); pick.uses.forEach((u) => usedItems.add(u)); }
    plan[slot.id] = pick;
  }
  return plan;
}

/** The 2-minute option for a slot, evaluated against the pantry. */
export function rescueFor(slotId, pantryNames = []) {
  const id = RESCUE_BY_SLOT[slotId] || RESCUE_BY_SLOT.lunch;
  const r = recipeById(id);
  const ev = r ? evaluate(r, makeMatcher(pantryNames)) : null;
  if (ev && ev.ready) return ev;
  // the named rescue isn't in the kitchen → the quickest thing that is
  const alt = suggestForSlot(slotId, pantryNames, { energy: "low" })
    .find((x) => x.ready && (x.recipe.tags.includes("rescue") || x.recipe.minutes <= 5));
  return alt || ev;
}

/** Which slot is it now-ish (for craving flows etc.)? */
export function slotForTime(minutes) {
  let cur = PLANNED_SLOTS[0];
  for (const s of PLANNED_SLOTS) {
    const [h, m] = s.time.split(":").map(Number);
    if (h * 60 + m - 60 <= minutes) cur = s;
  }
  return cur;
}

/** Everything she can make right now, grouped by slot. */
export function makeableNow(pantryNames = []) {
  const matcher = makeMatcher(pantryNames);
  const ready = SAFE_RECIPES.map((r) => evaluate(r, matcher)).filter((e) => e.ready);
  const bySlot = {};
  for (const s of PLANNED_SLOTS) bySlot[s.id] = ready.filter((e) => e.recipe.slots.includes(s.id));
  return { count: ready.length, ready, bySlot };
}

/** Snack Box treats, the ones already in her cupboard first. */
export function suggestTreats(pantryNames = []) {
  const matcher = makeMatcher(pantryNames);
  return SNACK_BOX
    .filter((t) => !hasBannedIngredient([t.name, t.portion, ...(t.needs || [])].join(" ")))
    .map((t) => ({ treat: t, inPantry: t.needs.length > 0 && t.needs.every((n) => matcher.has(n)) }))
    .sort((a, b) => b.inPantry - a.inPantry);
}

/* ───────────── pantry helpers ───────────── */

const STAPLE_INDEX = new Map(QUICK_STAPLES.map((s) => [canon(s.name), s]));
const CATEGORY_INDEX = (() => {
  const m = new Map();
  for (const [cat, list] of Object.entries(APPROVED_FOODS)) for (const n of list) if (!m.has(canon(n))) m.set(canon(n), cat);
  return m;
})();
const DEFAULT_LOCATION = { protein: "fridge", dairy: "fridge", veg: "fridge", fruit: "cupboard", carb: "cupboard", fat: "cupboard", sauce: "cupboard", snack: "cupboard", drink: "cupboard" };

/** Best guess of category + location + emoji for a pantry name. */
export function guessItem(name) {
  const c = canon(name);
  const st = STAPLE_INDEX.get(c);
  if (st) return { category: st.category, location: st.location, emoji: st.emoji };
  let category = CATEGORY_INDEX.get(c);
  if (!category) {
    // "frozen spinach" → veg ; "smoked mackerel" → nothing → carb default
    const last = c.split(" ").slice(-1)[0];
    for (const [k, cat] of CATEGORY_INDEX) if (k.split(" ").slice(-1)[0] === last) { category = cat; break; }
  }
  if (!category) {
    const KW = [
      ["protein", /\b(fish|mackerel|sardine|haddock|cod|trout|sea bass|beef|steak|pork|lamb|turkey|chicken|sausage|meatball|quorn|tempeh|seitan|bean|pea|lentil)\b/],
      ["dairy", /\b(cheese|yoghurt|skyr|kefir|milk|cream|paneer|ricotta|quark)\b/],
      ["fruit", /\b(berry|melon|mango|pineapple|pear|plum|peach|cherry|orange|lime|fig|apricot|raisin)\b/],
      ["veg", /\b(pak choi|kale|cabbage|lettuce|onion|leek|celery|squash|pumpkin|beetroot|radish|okra|chard|veg|salad|greens)\b/],
      ["sauce", /\b(sauce|paste|ketchup|mustard|vinegar|spice|seasoning|herb|stock|gravy|syrup|jam)\b/],
      ["snack", /\b(chocolate|crisp|biscuit|cookie|sweet|cake|ice cream|lolly)\b/],
      ["drink", /\b(tea|coffee|juice|water|squash|kombucha)\b/],
    ];
    const hit = KW.find(([, re]) => re.test(c));
    category = hit ? hit[0] : "carb";
  }
  const location = /\bfrozen\b/.test(c) ? "freezer" : DEFAULT_LOCATION[category] || "cupboard";
  return { category, location, emoji: null };
}

/** True when a name is on her no-go list (never added, never suggested). */
export const isBlocked = (name) => hasBannedIngredient(name);

export const staplesByName = STAPLE_INDEX;
export { MEAL_SLOTS };
