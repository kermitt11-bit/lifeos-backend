// The Family Cookbook — one import for everything the Kitchen view needs.
// Meal recipes live in meals-{chicken,beef,lamb,steak,tuna}.js (written
// separately); loadMeals() tolerates any of them being missing or broken.

export { BASICS, basicFor } from "./basics.js";
export { SEASONINGS, SEASONING_GROUPS, SPICE_SHELF, LIQUID_SHELF, SPICE_EMOJI, seasoningFor, spiceUsage } from "./seasonings.js";
export {
  buildRotation, shoppingListFor, PREP_NOTES, BATCH_IDEAS, MIX_MATCH, MIX_PROTEINS, MIX_CARBS, MIX_VEG,
  mixCombos, mixDinner, mixList, mixCompatible, DAYS, WEEK_META, currentWeekIndex, todayDayIndex,
  AISLES, aisleFor, aisleMeta, itemKey, mergeGroceries, parseAmount, scaleAmount, addAmounts, fmtNum, carbKey, mealText,
} from "./plans.js";
import { BASICS } from "./basics.js";
import { SEASONINGS, seasoningFor } from "./seasonings.js";
import { mealText } from "./plans.js";

/** Protein chapters: emoji, colour tone, title and the little tips/sides/boosters boxes. */
export const PROTEINS = {
  chicken: { id: "chicken", title: "Chicken", emoji: "🍗", tone: "butter", colour: "var(--butter)", goal: 25,
    tips: ["Bash breasts to an even thickness so they cook evenly", "Thighs stay juicier — perfect for tray bakes", "Done when there's no pink and the juices run clear"],
    sides: ["Tomato & cucumber salad", "Sweet potato fries", "Garlicky mushrooms", "Couscous"],
    boosters: ["Squeeze of lemon", "Pinch of pul biber", "Drizzle of sweet chilli", "Sprinkle of parsley"] },
  beef: { id: "beef", title: "Beef", emoji: "🍔", tone: "blush", colour: "var(--blush)", goal: 20,
    tips: ["Brown mince in a dry pan — it releases its own fat", "Break it up with a wooden spoon as it cooks", "Add 100 ml water with the spices so it turns saucy"],
    sides: ["Mexican rice", "Lettuce & tomato", "Sweet potato fries", "Wraps"],
    boosters: ["Tomato puree", "Smoked paprika", "Squeeze of lemon", "Chilli flakes"] },
  lamb: { id: "lamb", title: "Lamb", emoji: "🍢", tone: "sage", colour: "var(--sage)", goal: 15,
    tips: ["Spoon off excess fat after browning", "Dried mint + lamb is a Turkish classic", "Chill koftas 10 min so they hold their shape"],
    sides: ["Bulgur pilavı", "Tomato & cucumber salad", "Warm wraps", "Rice"],
    boosters: ["Dried mint", "Pul biber", "Lemon juice", "Cumin"] },
  steak: { id: "steak", title: "Steak", emoji: "🥩", tone: "peach", colour: "var(--peach)", goal: 15,
    tips: ["Out of the fridge 20 min before cooking", "Very hot pan; don't move it for the first 3 min", "Rest 5 min, slice thinly — 2 steaks feed 4"],
    sides: ["Sweet potato fries", "Garlicky mushrooms", "Mixed salad", "Rice"],
    boosters: ["Cracked black pepper", "Rosemary", "Smoked paprika", "BBQ glaze"] },
  tuna: { id: "tuna", title: "Tuna", emoji: "🐟", tone: "sky", colour: "var(--sky)", goal: 10,
    tips: ["Drain really well — press with a fork", "Lemon makes tinned tuna taste fresh", "Mix the dressing in a bowl first, then fold"],
    sides: ["Cucumber", "Baked sweet potato", "Pasta salad", "Mixed salad"],
    boosters: ["Lemon juice", "Black pepper", "Sweet chilli", "Parsley"] },
  salmon: { id: "salmon", title: "Salmon", emoji: "🍣", tone: "peach", colour: "var(--peach)", goal: 0,
    tips: ["Bake skin-side down", "Done when it flakes easily"], sides: ["Rice", "Broccoli"], boosters: ["Lemon", "Soy sauce"] },
  sausage: { id: "sausage", title: "Sausages", emoji: "🌭", tone: "lavender", colour: "var(--lavender)", goal: 0,
    tips: ["Roast instead of frying — less mess", "Turn halfway for even colour"], sides: ["Sweet potato fries", "Roast veg"], boosters: ["BBQ sauce", "Paprika"] },
};
export const PROTEIN_ORDER = ["chicken", "beef", "lamb", "steak", "tuna", "salmon", "sausage"];
export const proteinMeta = (p) => PROTEINS[p] || PROTEINS.chicken;

/** Themed collections (the "Wrap & Roll-Up Ideas", "Couscous Guide"… pages). */
export const COLLECTIONS = [
  { id: "wraps", title: "Wrap & Roll-Up Ideas", emoji: "🌯", tone: "blush", test: /wrap|roll|tortilla|pitta|taco|flatbread/ },
  { id: "couscous", title: "Couscous Guide", emoji: "🥣", tone: "butter", test: /couscous/, basic: "couscous" },
  { id: "pasta", title: "Pasta, Gnocchi & Ravioli", emoji: "🍝", tone: "peach", test: /pasta|gnocchi|ravioli|penne|spaghetti|fusilli|macaroni|orzo/ },
  { id: "sweet-potato", title: "Sweet Potato Night", emoji: "🍠", tone: "blush", test: /sweet potato/ },
  { id: "bowls", title: "Rice & Grain Bowls", emoji: "🍚", tone: "sage", test: /bowl|bulgur|rice/ },
  { id: "fakeaway", title: "Fakeaway Favourites", emoji: "🍔", tone: "lavender", test: /fakeaway|takeaway|burger|kebab|doner|shawarma|fried rice|katsu|loaded|fries|nugget/ },
  { id: "quick", title: "20-Minute Dinners", emoji: "⏱️", tone: "sky", quick: 20 },
];
export const inCollection = (meal, c) => (c.quick ? (Number(meal.time) || 99) <= c.quick : c.test.test(mealText(meal)));

/* ───────────── loading the meal files ───────────── */

const FILES = [
  ["chicken", () => import("./meals-chicken.js")],
  ["beef", () => import("./meals-beef.js")],
  ["lamb", () => import("./meals-lamb.js")],
  ["steak", () => import("./meals-steak.js")],
  ["tuna", () => import("./meals-tuna.js")],
];

const arr = (x) => (Array.isArray(x) ? x : x == null || x === "" ? [] : [x]);
function normalise(m, fileProtein) {
  if (!m || typeof m !== "object" || !m.id || !m.name) return null;
  const protein = PROTEINS[m.protein] ? m.protein : fileProtein;
  return {
    ...m, id: String(m.id), name: String(m.name), protein,
    emoji: m.emoji || PROTEINS[protein].emoji,
    carb: m.carb ? String(m.carb) : "", veg: arr(m.veg).map(String),
    seasoningId: m.seasoningId || "", time: Number(m.time) || 30, serves: Number(m.serves) || 4,
    ingredients: arr(m.ingredients).map((x) => (typeof x === "string" ? { item: x, amount: "" } : { item: String(x.item ?? x.name ?? ""), amount: String(x.amount ?? x.qty ?? "") })),
    steps: arr(m.steps).map(String), tips: arr(m.tips).map(String), tags: arr(m.tags).map(String), sides: arr(m.sides).map(String),
  };
}

let cache = null;
/** All meal recipes as one flat array (never throws; missing files are skipped). */
export function loadMeals() {
  if (cache) return cache;
  cache = Promise.allSettled(FILES.map(([, load]) => load())).then((results) => {
    const out = [], seen = new Set();
    results.forEach((r, idx) => {
      if (r.status !== "fulfilled") return;
      for (const v of Object.values(r.value)) {
        if (!Array.isArray(v)) continue;
        for (const raw of v) {
          const meal = normalise(raw, FILES[idx][0]);
          if (meal && !seen.has(meal.id)) { seen.add(meal.id); out.push(meal); }
        }
      }
    });
    if (!out.length) cache = null; // try again next visit (files may still be on their way)
    return out;
  }).catch(() => { cache = null; return []; });
  return cache;
}

/* ───────────── search + little illustrations ───────────── */

/** Search meals, basics and blends. Every word must match somewhere. */
export function searchCookbook(q, meals = []) {
  const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return { meals: [], basics: [], seasonings: [], total: 0 };
  const hit = (text) => words.every((w) => text.includes(w));
  const res = {
    meals: meals.filter((m) => hit(mealText(m) + " " + (seasoningFor(m.seasoningId)?.name || "").toLowerCase() + " " + m.ingredients.map((x) => x.item).join(" ").toLowerCase())),
    basics: BASICS.filter((x) => hit(`${x.name} ${x.title} ${x.tagline}`.toLowerCase())),
    seasonings: SEASONINGS.filter((s) => hit(`${s.name} ${s.protein} ${s.flavour} ${s.blend.map((x) => x.spice).join(" ")}`.toLowerCase())),
  };
  res.total = res.meals.length + res.basics.length + res.seasonings.length;
  return res;
}

const FOOD_EMOJI = [
  [/black pepper|white pepper/, null], [/sweet potato/, "🍠"], [/fried rice/, "🥡"], [/rice/, "🍚"], [/couscous/, "🥣"], [/bulgur/, "🌾"], [/gnocchi/, "🥔"],
  [/ravioli/, "🥟"], [/pasta|penne|spaghetti|fusilli|macaroni|orzo/, "🍝"], [/noodle/, "🍜"], [/wrap|tortilla|taco|pitta|flatbread/, "🌯"],
  [/fries|chips/, "🍟"], [/cherry tomato|tomato/, "🍅"], [/cucumber/, "🥒"], [/lettuce|salad|rocket|spinach/, "🥬"], [/pepper/, "🫑"],
  [/mushroom/, "🍄"], [/carrot/, "🥕"], [/broccoli|cauliflower|green/, "🥦"], [/corn/, "🌽"], [/lemon/, "🍋"], [/avocado/, "🥑"],
  [/cheese|feta|halloumi/, "🧀"], [/yogh?urt/, "🥛"], [/chickpea|bean/, "🫘"], [/potato/, "🥔"], [/aubergine/, "🍆"], [/courgette/, "🥒"],
];
/** Emoji for a carb or veg name ("Mexican rice" → 🍚). */
export function foodEmoji(name, fallback = "🌿") {
  const t = String(name || "").toLowerCase();
  for (const [re, e] of FOOD_EMOJI) if (re.test(t)) return e || fallback;
  return fallback;
}
/** Garnish emoji around a meal's "photo" plate: [carb, veg, veg]. */
export function garnishFor(meal) {
  const out = [meal.carbEmoji || foodEmoji(meal.carb, "")];
  for (const v of meal.veg || []) { const e = meal.vegEmoji && out.length === 1 ? meal.vegEmoji : foodEmoji(v, ""); if (e && !out.includes(e)) out.push(e); }
  if (out.length < 3) out.push("🌿");
  return out.filter(Boolean).slice(0, 3);
}
