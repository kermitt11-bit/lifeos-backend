// Food logging — every write to `mealLogs` from the Food module goes through here.
// One record per slot per day (id "meal:<date>:<slot>"): planned → eaten | skipped.
// The original plan stays visible: a skipped slot keeps its recipeId.
// XP: award("meal") once per slot per day; award("snackbox") once per day.
// Never any XP for skipping.

import { state, upsert, remove } from "./store.js";
import { award } from "./bloom.js";
import { dateKey } from "./utils.js";
import { slotFor } from "./profile.js";

export const slotLogId = (slot, date = dateKey()) => `meal:${date}:${slot}`;
export const logsOn = (date = dateKey()) =>
  state.mealLogs.value.filter((l) => l.date === date).sort((a, b) => String(a.at || a.createdAt).localeCompare(String(b.at || b.createdAt)));
export const ownSlotLog = (slot, date = dateKey()) => state.mealLogs.value.find((l) => l.id === slotLogId(slot, date)) || null;

/** The log that answers "did I eat at this slot?" — ours, or a MyNetDiary import. */
export function slotLog(slot, date = dateKey()) {
  const own = ownSlotLog(slot, date);
  if (own && own.status !== "planned") return own;
  const imported = state.mealLogs.value.find((l) => l.date === date && l.slot === slot && l.source === "mynetdiary" && l.status !== "planned" && l.status !== "skipped");
  return imported || own || null;
}

export const pantryNames = () => state.pantry.value.map((p) => p.name);

const base = (slot, date) => ({ ...(ownSlotLog(slot, date) || {}), id: slotLogId(slot, date), date, slot, source: "app" });

/** She chose a different recipe for this slot (swap) — remembered for the day. */
export async function planSlot(slot, recipe, date = dateKey()) {
  const own = ownSlotLog(slot, date);
  if (own && own.status === "eaten") return own;   // never overwrite something she ate
  return upsert("mealLogs", {
    ...base(slot, date), status: "planned", recipeId: recipe.id, name: recipe.name, portion: recipe.portion,
    kcal: recipe.kcal ?? null, protein: recipe.protein ?? null, hungerBefore: null, fullnessAfter: null, note: "",
  });
}

/** Mark a slot eaten (a recipe, or "something else" with just a name). */
export async function markEaten(slot, { recipe = null, name, portion, hungerBefore = null, fullnessAfter = null, note = "" } = {}, date = dateKey()) {
  const prev = ownSlotLog(slot, date);
  const rec = await upsert("mealLogs", {
    ...base(slot, date), status: "eaten",
    recipeId: recipe ? recipe.id : null,
    name: (name || recipe?.name || "A meal").trim(),
    portion: portion ?? recipe?.portion ?? "",
    kcal: recipe ? recipe.kcal ?? null : null, protein: recipe ? recipe.protein ?? null : null,
    hungerBefore, fullnessAfter, note,
    at: prev && prev.status === "eaten" && prev.at ? prev.at : new Date().toISOString(),
  });
  await award("meal", { dedupeKey: `meal:${date}:${slot}`, label: `Nourished · ${slotFor(slot)?.label || "meal"}` });
  return rec;
}

/** Skip (allowed, never shamed, never rewarded). Keeps the planned recipe visible. */
export function markSkipped(slot, recipe, date = dateKey()) {
  return upsert("mealLogs", {
    ...base(slot, date), status: "skipped", recipeId: recipe?.id || null, name: recipe?.name || "Skipped",
    portion: recipe?.portion || "", at: new Date().toISOString(), hungerBefore: null, fullnessAfter: null,
  });
}

/** Undo eaten/skipped → back to the plan (XP already earned stays; dedupe stops farming). */
export async function undoSlot(slot, date = dateKey()) {
  const own = ownSlotLog(slot, date);
  if (!own) return;
  if (own.recipeId && !String(own.recipeId).startsWith("treat:")) {
    await upsert("mealLogs", { ...own, status: "planned", at: null, hungerBefore: null, fullnessAfter: null });
  } else {
    await remove("mealLogs", own.id);
  }
}

/** Snack Box: one portioned treat a day, logged on purpose. */
export async function logTreat(treat, date = dateKey()) {
  const rec = await upsert("mealLogs", {
    ...base("snackbox", date), status: "eaten", recipeId: `treat:${treat.id}`, name: treat.name, portion: treat.portion,
    kcal: treat.kcal ?? null, protein: treat.protein ?? null, at: new Date().toISOString(), hungerBefore: null, fullnessAfter: null,
  });
  await award("snackbox", { dedupeKey: `snackbox:${date}` });
  return rec;
}
export const todaysTreat = (date = dateKey()) => {
  const l = slotLog("snackbox", date);
  return l && l.status === "eaten" ? l : null;
};

/** Free-text extra log ("something else", not tied to a slot's plan). */
export function logExtra(name, slot, date = dateKey()) {
  return upsert("mealLogs", { date, slot, name: name.trim(), status: "eaten", source: "app", at: new Date().toISOString(), recipeId: null, portion: "" });
}
