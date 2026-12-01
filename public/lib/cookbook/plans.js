// Weekly dinner plans, shopping lists and the Mix & Match formula.
// Pure functions + data only (no UI). Deterministic: the same meals always
// give the same 4-week rotation, so the printed plan matches the phone.

import { SEASONINGS, seasoningFor } from "./seasonings.js";
import { seeded, startOfWeek, diffDays } from "../utils.js";

/* ───────────── amounts: parse · scale · add ───────────── */

const FRAC = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125 };
const NUM = "(\\d+\\/\\d+|\\d+(?:[.,]\\d+)?(?:\\s?[½¼¾⅓⅔⅛])?|[½¼¾⅓⅔⅛])";
const AMOUNT_RE = new RegExp(`^${NUM}(?:\\s*[–-]\\s*${NUM})?(\\s*)(.*)$`);

function toNum(t) {
  if (!t) return null;
  if (t.includes("/")) { const [a, c] = t.split("/").map(Number); return c ? a / c : null; }
  let v = 0;
  const d = t.match(/\d+(?:[.,]\d+)?/); if (d) v += parseFloat(d[0].replace(",", "."));
  const f = t.match(/[½¼¾⅓⅔⅛]/); if (f) v += FRAC[f[0]];
  return v;
}

const UNIT_ALIAS = {
  g: "g", gram: "g", grams: "g", kg: "kg", ml: "ml", l: "l", litre: "l", litres: "l",
  tsp: "tsp", tbsp: "tbsp", tin: "tin", tins: "tin", can: "tin", cans: "tin", pack: "pack", packs: "pack",
  head: "head", heads: "head", nest: "nest", nests: "nest", bag: "bag", bags: "bag", jar: "jar", jars: "jar",
};

/** "1½ tsp" → { n: 1.5, n2: null, sp: " ", rest: "tsp", unit: "tsp" }. null if no leading number. */
export function parseAmount(s) {
  const m = String(s ?? "").trim().match(AMOUNT_RE);
  if (!m) return null;
  const rest = m[4] || "";
  const word = (rest.match(/^[a-zA-Z]+/) || [""])[0].toLowerCase();
  return { n: toNum(m[1]), n2: m[2] ? toNum(m[2]) : null, sp: m[3], rest, unit: UNIT_ALIAS[word] || "" , word };
}

/** Pretty number: 1.5 → "1½", 0.25 → "¼", 612 g → "610". */
export function fmtNum(v, unit = "") {
  if (v == null || !isFinite(v)) return "";
  if (unit === "g" || unit === "ml") return String(v >= 50 ? Math.round(v / 5) * 5 : Math.round(v));
  if (unit === "kg" || unit === "l") return String(Math.round(v * 10) / 10);
  const q = Math.round(v * 4) / 4; // nearest quarter
  const whole = Math.floor(q);
  const frac = { 0.25: "¼", 0.5: "½", 0.75: "¾" }[+(q - whole).toFixed(2)] || "";
  if (!whole && !frac) return "¼";
  return (whole ? String(whole) : "") + frac;
}

/** Scale the leading quantity of an amount string ("600 g" × 0.5 → "300 g"). Non-numeric amounts pass through. */
export function scaleAmount(amount, factor = 1) {
  if (factor === 1 || !amount) return amount || "";
  const p = parseAmount(amount);
  if (!p || p.n == null) return amount;
  const unit = p.unit;
  const a = fmtNum(p.n * factor, unit);
  const b2 = p.n2 != null ? "–" + fmtNum(p.n2 * factor, unit) : "";
  const rest = p.rest.replace(/\(([^)]*)\)/g, (m, inner) => "(" + inner.replace(/(\d+(?:\.\d+)?)(\s?)(g|kg|ml|medium|large|small)\b/g,
    (mm, num, sp, u) => fmtNum(Number(num) * factor, u === "g" || u === "ml" ? u : "") + sp + u) + ")");
  return `${a}${b2}${p.sp}${rest}`;
}

/** Add two amount strings when the units agree ("1 tsp" + "½ tsp" → "1½ tsp"); otherwise "a + b". */
export function addAmounts(a, c) {
  if (!a) return c || ""; if (!c) return a;
  const pa = norm(parseAmount(a)), pc = norm(parseAmount(c));
  if (pa && pc && pa.unit === pc.unit && (pa.unit || (!pa.rest && !pc.rest) || pa.word === pc.word)) {
    const total = pa.v + pc.v;
    if (pa.unit === "g") return total >= 1000 ? `${fmtNum(total / 1000, "kg")} kg` : `${fmtNum(total, "g")} g`;
    if (pa.unit === "ml") return total >= 1000 ? `${fmtNum(total / 1000, "l")} litres` : `${fmtNum(total, "ml")} ml`;
    if (pa.unit === "tsp") return total >= 6 ? `${fmtNum(total / 3)} tbsp` : `${fmtNum(total)} tsp`;
    const word = pa.unit ? (pa.rest.match(/^[a-zA-Z]+/) || [""])[0] : pa.rest;
    return `${fmtNum(total, pa.unit)}${pa.sp || (word ? " " : "")}${word}`.trim();
  }
  return `${a} + ${c}`;
}
/** Put an amount into a base unit so 1 kg + 500 g and 1 tbsp + 1 tsp can be added. */
function norm(p) {
  if (!p || p.n == null) return null;
  const v = p.n2 ?? p.n;
  if (p.unit === "kg") return { ...p, unit: "g", v: v * 1000 };
  if (p.unit === "l") return { ...p, unit: "ml", v: v * 1000 };
  if (p.unit === "tbsp") return { ...p, unit: "tsp", v: v * 3 };
  return { ...p, v };
}

/* ───────────── shopping aisles ───────────── */

export const AISLES = [
  { id: "meat", name: "Meat & fish", emoji: "🍗", tone: "blush" },
  { id: "veg", name: "Fresh veg & salad", emoji: "🥬", tone: "sage" },
  { id: "cupboard", name: "Cupboard & grains", emoji: "🍚", tone: "butter" },
  { id: "spices", name: "Spices & sauces", emoji: "🧂", tone: "peach" },
  { id: "fridge", name: "Fridge", emoji: "🧀", tone: "sky" },
];
const AISLE_RULES = [
  ["spices", /stock|pur[eé]e|sauce|\boil\b|lemon juice|black pepper|\bsalt\b|powder|paprika|oregano|parsley|rosemary|thyme|\bmint\b|chilli flakes|cumin|curry|pul biber|seasoning|vinegar|ketchup|mustard|spice/],
  ["meat", /chicken|beef|lamb|steak|mince|kofta|tuna|salmon|sausage|fish|turkey|prawn/],
  ["fridge", /yogh?urt|cheese|feta|halloumi|mozzarella|cheddar|parmesan|milk|butter|cream|houmous|hummus|gnocchi|ravioli|tzatziki/],
  ["cupboard", /\btins?\b|tinned|chopped tomatoes|passata|chickpea|beans|lentil|sweetcorn/],
  ["veg", /tomato|cucumber|lettuce|salad|pepper|mushroom|carrot|broccoli|cauliflower|potato|lemon|lime|spinach|courgette|aubergine|avocado|corn|peas|cabbage|coriander|rocket|kale|herb|apple|fruit/],
  ["cupboard", /rice|couscous|bulgur|pasta|penne|fusilli|spaghetti|noodle|wrap|tortilla|pitta|bread|bun|flour|oats/],
];
export function aisleFor(name) {
  const t = String(name || "").toLowerCase();
  for (const [id, re] of AISLE_RULES) if (re.test(t)) return id;
  return "cupboard";
}
export const aisleMeta = (idOrName) => AISLES.find((a) => a.id === idOrName || a.name === idOrName) || null;

/** Canonical key for merging ingredients: "Red peppers, sliced" → "red pepper". */
export function itemKey(name) {
  return String(name || "").toLowerCase().replace(/\(.*?\)/g, "").split(",")[0]
    .replace(/[^a-z\s&-]/g, " ").replace(/\s+/g, " ").trim()
    .split(" ").map((w) => (w.length > 3 && !/(ss|ous|us)$/.test(w) ? w.replace(/(oes|s)$/, (m) => (m === "oes" ? "o" : "")) : w)).join(" ");
}
const NOT_SHOPPING = /^(boiling |cold |hot )?water$/;

/**
 * Merge new shopping items into the groceries collection.
 * items: [{ name, qty, source }] → records to upsert (existing open items get their qty added up).
 */
export function mergeGroceries(existing, items) {
  const open = new Map(existing.filter((g) => !g.done).map((g) => [itemKey(g.name), g]));
  const out = new Map();
  for (const it of items) {
    const key = itemKey(it.name);
    if (!key || NOT_SHOPPING.test(key)) continue;
    const prev = out.get(key) || open.get(key);
    const clean = String(it.name).replace(/\s*\(.*?\)/g, "").split(",")[0].trim() || String(it.name);
    const name = clean.charAt(0).toUpperCase() + clean.slice(1);
    out.set(key, prev
      ? { ...prev, qty: addAmounts(prev.qty, it.qty), source: prev.source || it.source }
      : { name, qty: it.qty || "", aisle: aisleFor(it.name), done: false, source: it.source || "kitchen" });
  }
  return [...out.values()];
}

/* ───────────── the week ───────────── */

export const DAYS = [
  { id: "mon", label: "Mon", name: "Monday", theme: "Easy bowl night", emoji: "🥣", kind: "bowl" },
  { id: "tue", label: "Tue", name: "Tuesday", theme: "Wrap & taco Tuesday", emoji: "🌯", kind: "wrap" },
  { id: "wed", label: "Wed", name: "Wednesday", theme: "Pasta & potato night", emoji: "🍝", kind: "pasta" },
  { id: "thu", label: "Thu", name: "Thursday", theme: "Budget saver", emoji: "🪙", kind: "budget" },
  { id: "fri", label: "Fri", name: "Friday", theme: "Fakeaway Friday", emoji: "🍔", kind: "fakeaway" },
  { id: "sat", label: "Sat", name: "Saturday", theme: "Family favourite", emoji: "💛", kind: "family" },
  { id: "sun", label: "Sun", name: "Sunday", theme: "Sunday roast-ish", emoji: "🍗", kind: "roast" },
];

/** Which of the 4 rotation weeks we're in (Monday-first, stable all week). */
export function currentWeekIndex(d = new Date()) {
  const epoch = new Date(2024, 0, 1); // a Monday
  return Math.floor(diffDays(startOfWeek(d), epoch) / 7) % 4;
}
export const todayDayIndex = (d = new Date()) => (d.getDay() + 6) % 7;

/* ───────────── Mix & Match: 1 protein + 1 carb + 1 veg + 1 blend ───────────── */

const ids = (p) => SEASONINGS.filter((s) => s.protein === p).map((s) => s.id);
const i = (item, amount) => ({ item, amount });
const OVEN = "200°C fan / 220°C / gas 7";

export const MIX_PROTEINS = [
  { id: "chicken-breast", name: "Chicken breast", short: "Chicken", emoji: "🍗", protein: "chicken", minutes: 20, ingredients: [i("Chicken breasts", "600 g")], blends: ids("chicken"),
    steps: ["Bash 4 breasts to an even 2 cm.", "Rub with the oil and blend.", "Air fry at 200°C for 16–18 min, turning at 9 min (or pan-fry 6–7 min each side).", "Rest 5 min, then slice."] },
  { id: "chicken-thighs", name: "Chicken thighs", short: "Chicken Thighs", emoji: "🍗", protein: "chicken", minutes: 30, ingredients: [i("Boneless chicken thighs", "800 g")], blends: ids("chicken"),
    steps: ["Toss the thighs with the oil and blend.", `Roast on a lined tray at ${OVEN} for 25 min until golden and no pink remains.`, "Rest 5 min."] },
  { id: "diced-chicken", name: "Diced chicken", short: "Chicken Bites", emoji: "🍢", protein: "chicken", minutes: 12, ingredients: [i("Diced chicken", "600 g")], blends: ids("chicken"),
    steps: ["Toss with the oil and blend.", "Fry in a hot pan on medium-high for 8–10 min, turning, until no pink remains."] },
  { id: "steak", name: "Steak", short: "Steak", emoji: "🥩", protein: "steak", minutes: 15, ingredients: [i("Rump steaks (2 large)", "500 g")], blends: ids("steak"),
    steps: ["Take out of the fridge 20 min before.", "Rub with the oil and blend.", "Very hot pan: 3 min each side for medium, 4 for well done.", "Rest 5 min, slice thinly across the grain to share."] },
  { id: "beef-mince", name: "Beef mince", short: "Beef", emoji: "🍔", protein: "beef", minutes: 15, ingredients: [i("Beef mince", "500 g")], blends: ids("beef"),
    steps: ["Brown in a dry pan on medium-high for 8 min, breaking it up.", "Add the blend, liquids and 100 ml water.", "Simmer 5 min until saucy."] },
  { id: "beef-burgers", name: "Beef burgers", short: "Burgers", emoji: "🍔", protein: "beef", minutes: 22, ingredients: [i("Beef mince", "500 g")], blends: ["beef-burger", "beef-mexican", "beef-taco"],
    steps: ["Knead the mince with the blend for 1 min. Shape 4 patties with a thumb dent in the middle.", "Chill 10 min.", "Pan-fry on medium-high for 5–6 min each side until no pink remains."] },
  { id: "lamb-mince", name: "Lamb mince", short: "Lamb", emoji: "🐑", protein: "lamb", minutes: 15, ingredients: [i("Lamb mince", "500 g")], blends: ids("lamb"),
    steps: ["Brown in a dry pan on medium-high for 8 min. Spoon off excess fat.", "Add the blend, liquids and 80 ml water.", "Simmer 5 min."] },
  { id: "lamb-kofta", name: "Lamb koftas", short: "Lamb Koftas", emoji: "🍢", protein: "lamb", minutes: 30, ingredients: [i("Lamb mince", "500 g")], blends: ids("lamb"),
    steps: ["Knead the mince with the blend for 2 min. Shape 12 fat sausages.", "Chill 10 min.", `Bake at ${OVEN} for 15–18 min (or air fry 190°C for 12 min), turning once.`] },
  { id: "tuna", name: "Tinned tuna", short: "Tuna", emoji: "🐟", protein: "tuna", minutes: 5, ingredients: [i("Tuna tins (145 g)", "3")], blends: ids("tuna"),
    steps: ["Drain the tins really well.", "Flake with a fork and mix with the blend and liquids.", "Keep cool until serving."] },
  { id: "salmon", name: "Salmon fillets", short: "Salmon", emoji: "🍣", protein: "salmon", minutes: 15, ingredients: [i("Salmon fillets", "4")], blends: ["tuna-lemon-pepper", "tuna-mediterranean", "chicken-sweet-chilli", "chicken-lemon-herb"],
    steps: ["Rub with the oil and blend.", `Bake on a lined tray at ${OVEN} for 12–14 min, until it flakes easily.`] },
  { id: "sausages", name: "Sausages", short: "Sausages", emoji: "🌭", protein: "sausage", minutes: 25, ingredients: [i("Sausages", "8")], blends: ["chicken-bbq", "chicken-paprika", "lamb-mediterranean", "chicken-sweet-chilli"],
    steps: ["Toss with 1 tsp oil and the blend.", `Roast at ${OVEN} for 25 min, turning halfway.`] },
];

export const MIX_CARBS = [
  { id: "rice", name: "Rice", emoji: "🍚", minutes: 25, basic: "rice", ingredients: [i("Basmati rice", "300 g")],
    steps: ["Rinse 300 g rice for 1 min.", "Boil with 560 ml water and ½ tsp salt, then lid on, lowest heat, 10 min.", "Rest 10 min, fluff."] },
  { id: "mexican-rice", name: "Mexican rice", emoji: "🌶️", minutes: 30, basic: "mexican-rice", ingredients: [i("Long-grain rice", "300 g"), i("Tomato puree", "2 tbsp")],
    steps: ["Fry the rice with 1 tsp each paprika, cumin, garlic powder and onion powder for 2 min.", "Stir in 2 tbsp tomato puree, add 600 ml stock.", "Lid on, lowest heat 15 min, rest 5."] },
  { id: "couscous", name: "Couscous", emoji: "🥣", minutes: 8, basic: "couscous", ingredients: [i("Couscous", "300 g"), i("Stock cube", "1")],
    steps: ["Pour 375 ml boiling stock over 300 g couscous and 1 tbsp oil.", "Cover 5 min, then fluff with a fork."] },
  { id: "bulgur", name: "Bulgur", emoji: "🌾", minutes: 28, basic: "bulgur", ingredients: [i("Coarse bulgur", "300 g"), i("Stock cube", "1")],
    steps: ["Fry 1 tbsp tomato puree in oil for 1 min, add the rinsed bulgur.", "Add 600 ml boiling stock, lid on, lowest heat 12 min.", "Rest 10 min under a tea towel."] },
  { id: "sp-fries", name: "Sweet potato fries", emoji: "🍠", minutes: 40, basic: "sweet-potato-fries", ingredients: [i("Sweet potatoes", "800 g")],
    steps: ["Cut into 1 cm chips, pat dry, toss with 2 tbsp oil and smoked paprika.", `Bake at ${OVEN}: 15 min, flip, 10–12 min more.`] },
  { id: "baked-sp", name: "Baked sweet potato", emoji: "🍠", minutes: 55, basic: "baked-sweet-potato", ingredients: [i("Sweet potatoes, medium", "4")],
    steps: ["Prick 4 sweet potatoes, rub with oil and salt.", `Bake at ${OVEN} for 45–55 min until soft.`] },
  { id: "pasta", name: "Pasta", emoji: "🍝", minutes: 15, ingredients: [i("Pasta", "400 g")],
    steps: ["Boil 3 litres of salted water.", "Cook 400 g pasta for 10–11 min (check the pack).", "Save a mug of pasta water, drain, toss with 1 tbsp oil."] },
  { id: "gnocchi", name: "Gnocchi", emoji: "🥔", minutes: 10, ingredients: [i("Gnocchi (2 × 500 g packs)", "1 kg")],
    steps: ["No boiling needed: fry in 1 tbsp oil on medium-high for 6–8 min, turning, until golden."] },
  { id: "ravioli", name: "Ravioli", emoji: "🥟", minutes: 8, ingredients: [i("Fresh ravioli (2 packs)", "600 g")],
    steps: ["Boil 3 litres of water.", "Cook 3–4 min, until they float.", "Drain gently and toss with 1 tbsp oil."] },
  { id: "noodles", name: "Noodles", emoji: "🍜", minutes: 8, basic: "noodles", ingredients: [i("Noodle nests", "4")],
    steps: ["Boil 2 litres of water.", "Cook the nests 4 min, loosening with a fork.", "Drain and toss with 1 tbsp soy sauce."] },
  { id: "wraps", name: "Wraps", emoji: "🌯", minutes: 3, ingredients: [i("Tortilla wraps", "8")],
    steps: ["Warm each wrap 20 sec in a dry pan.", "Fill, fold the bottom up and roll tightly."] },
  { id: "salad", name: "Big salad", emoji: "🥗", minutes: 5, ingredients: [i("Mixed salad", "1 bag")],
    steps: ["Tip the salad into a big bowl.", "Dress with 2 tbsp olive oil, 1 tbsp lemon juice and a pinch of salt just before serving."] },
  { id: "fried-rice", name: "Fried rice", emoji: "🥡", minutes: 12, basic: "fried-rice", ingredients: [i("Rice (cooked the day before)", "250 g")],
    steps: ["Hot pan, 2 tbsp oil, cold cooked rice.", "Fry 5 min, tossing every minute.", "Add 3 tbsp soy sauce and toss 1 min."] },
];

export const MIX_VEG = [
  { id: "tom-cuc", name: "Tomato & cucumber", emoji: "🥒", minutes: 5, ingredients: [i("Tomatoes", "4"), i("Cucumber", "1")],
    steps: ["Dice the tomatoes and cucumber.", "Toss with 1 tbsp oil, 1 tbsp lemon, a pinch of salt and dried mint."] },
  { id: "mixed-salad", name: "Mixed salad", emoji: "🥗", minutes: 3, ingredients: [i("Mixed salad", "1 bag")],
    steps: ["Tip into a bowl and dress with lemon and oil right before serving."] },
  { id: "peppers", name: "Roasted peppers", emoji: "🫑", minutes: 20, ingredients: [i("Peppers", "3")],
    steps: ["Slice into strips.", `Roast at ${OVEN} with 1 tbsp oil for 20 min (or fry 8 min).`] },
  { id: "mushrooms", name: "Garlicky mushrooms", emoji: "🍄", minutes: 8, ingredients: [i("Mushrooms", "300 g")],
    steps: ["Slice the mushrooms.", "Fry in 1 tbsp oil on high for 6–8 min until golden, then add ½ tsp garlic powder and a pinch of salt."] },
  { id: "carrots", name: "Cumin roast carrots", emoji: "🥕", minutes: 25, ingredients: [i("Carrots", "500 g")],
    steps: ["Cut into batons.", `Roast at ${OVEN} with 1 tbsp oil, ½ tsp cumin and a pinch of salt for 25 min.`] },
  { id: "broccoli", name: "Lemony broccoli", emoji: "🥦", minutes: 6, ingredients: [i("Broccoli", "1 head")],
    steps: ["Cut into florets.", "Boil or steam for 4–5 min until bright green. Toss with lemon and a pinch of salt."] },
  { id: "cauliflower", name: "Paprika cauliflower", emoji: "🤍", minutes: 25, ingredients: [i("Cauliflower", "1 head")],
    steps: ["Cut into florets.", `Toss with 1 tbsp oil, ½ tsp paprika and salt. Roast at ${OVEN} for 25 min.`] },
  { id: "roast-veg", name: "Roast veg tray", emoji: "🥕", minutes: 40, basic: "roasted-veg", ingredients: [i("Peppers", "2"), i("Carrots", "2"), i("Broccoli", "1 head"), i("Mushrooms", "250 g")],
    steps: ["Chop into 3 cm chunks.", `Roast at ${OVEN} with 3 tbsp oil: carrots 10 min first, then everything 20 min.`] },
  { id: "stir-veg", name: "Stir-fry veg", emoji: "🫑", minutes: 6, ingredients: [i("Peppers", "2"), i("Carrot", "1"), i("Broccoli", "1 head")],
    steps: ["Slice thinly.", "Stir fry on high for 5–6 min with 1 tbsp oil and 1 tbsp soy sauce."] },
  { id: "lettuce-tom", name: "Lettuce & tomato", emoji: "🍅", minutes: 4, ingredients: [i("Lettuce", "1"), i("Tomatoes", "4")],
    steps: ["Shred the lettuce and slice the tomatoes.", "Finish with a pinch of salt and a squeeze of lemon."] },
];

export const MIX_MATCH = { proteins: MIX_PROTEINS, carbs: MIX_CARBS, veg: MIX_VEG, blendIds: SEASONINGS.map((s) => s.id) };

/** House rules for sensible plates (no salad-on-salad, stir-fry veg with rice/noodles…). */
export function mixCompatible(p, c, v, blendId) {
  if (!p.blends.includes(blendId)) return false;
  if (c.id === "salad" && (v.id === "mixed-salad" || v.id === "lettuce-tom")) return false;
  if (p.id === "tuna" && c.id === "ravioli") return false;
  if (v.id === "stir-veg" && !["rice", "fried-rice", "noodles", "wraps"].includes(c.id)) return false;
  if (c.id === "noodles" && ["tom-cuc", "lettuce-tom", "mixed-salad"].includes(v.id)) return false;
  return true;
}

let comboCount = null;
/** How many different dinners the formula can make. */
export function mixCombos() {
  if (comboCount != null) return comboCount;
  let n = 0;
  for (const p of MIX_PROTEINS) for (const b of p.blends) for (const c of MIX_CARBS) for (const v of MIX_VEG) if (mixCompatible(p, c, v, b)) n++;
  return (comboCount = n);
}

const pickOpt = (list, x) => (x && typeof x === "object" ? x : list.find((o) => o.id === x) || list[0]);

/** Build a full dinner card from four picks (ids or option objects). Components finish together. */
export function mixDinner(pp, cc, vv, blendId) {
  const p = pickOpt(MIX_PROTEINS, pp), c = pickOpt(MIX_CARBS, cc), v = pickOpt(MIX_VEG, vv);
  const blend = seasoningFor(p.blends.includes(blendId) ? blendId : p.blends[0]) || SEASONINGS[0];
  const prep = { role: "Prep", id: "prep", name: "Prep", emoji: "🔪", minutes: 5, start: 0,
    steps: ["Get everything out.", `Mix the ${blend.name} blend in a small bowl.`, "Wash and chop the veg."] };
  const parts = [
    { role: "Carb", ...c }, { role: "Protein", ...p, steps: [`Season with the ${blend.name} blend.`, ...p.steps] }, { role: "Veg", ...v },
  ];
  const total = Math.max(...parts.map((x) => x.minutes)) + prep.minutes;
  parts.forEach((x) => { x.start = total - x.minutes; });
  parts.sort((a, z) => a.start - z.start);
  const all = [prep, ...parts];
  return {
    id: `mix~${p.id}~${c.id}~${v.id}~${blend.id}`, generated: true, mix: { p: p.id, c: c.id, v: v.id, b: blend.id },
    name: `${blend.short} ${p.short}`, subtitle: `with ${c.name.toLowerCase()} and ${v.name.toLowerCase()}`,
    protein: p.protein, emoji: p.emoji, carb: c.name, carbEmoji: c.emoji, veg: [v.name], vegEmoji: v.emoji, seasoningId: blend.id,
    time: total, serves: 4, tags: ["mix & match"],
    ingredients: [
      ...p.ingredients, ...c.ingredients, ...v.ingredients,
      ...blend.blend.map((x) => ({ item: x.spice, amount: x.amount })), ...blend.liquids.map((x) => ({ item: x.item, amount: x.amount })),
    ],
    parts: all.map((x) => ({ role: x.role, id: x.id, name: x.name, emoji: x.emoji, minutes: x.minutes, start: x.start, steps: x.steps, basic: x.basic || null })),
    steps: all.flatMap((x) => x.steps.map((s) => `${x.name}: ${s}`)),
    tips: [blend.tip],
  };
}

let listCache = null;
/** A printable chart of 120+ ready-made combinations, grouped by protein. */
export function mixList() {
  if (listCache) return listCache;
  const out = [], seen = new Set();
  MIX_PROTEINS.forEach((p, j) => {
    let made = 0, k = 0;
    while (made < 11 && k < 500) {
      const b = p.blends[k % p.blends.length];
      const c = MIX_CARBS[(k * 5 + j * 3) % MIX_CARBS.length];
      const v = MIX_VEG[(k * 3 + j * 7 + Math.floor(k / MIX_CARBS.length)) % MIX_VEG.length];
      k++;
      const id = `${p.id}~${c.id}~${v.id}~${b}`;
      if (seen.has(id) || !mixCompatible(p, c, v, b)) continue;
      seen.add(id); made++;
      out.push({ id, p, c, v, b: seasoningFor(b) });
    }
  });
  return (listCache = out);
}

/* ───────────── 4-week dinner rotation ───────────── */

// Budget-friendly protein pattern: chicken most nights, mince twice, tuna once,
// lamb once or twice, steak as an occasional Saturday treat.
const PATTERN = [
  ["chicken", "beef", "tuna", "chicken", "lamb", "steak", "chicken"],
  ["lamb", "chicken", "tuna", "beef", "chicken", "beef", "chicken"],
  ["beef", "lamb", "chicken", "tuna", "chicken", "steak", "lamb"],
  ["chicken", "chicken", "beef", "tuna", "beef", "lamb", "chicken"],
];
export const WEEK_META = [
  { name: "Fresh start", emoji: "🌱" }, { name: "Cosy & comforting", emoji: "🧡" },
  { name: "Sunshine flavours", emoji: "☀️" }, { name: "Family favourites", emoji: "💛" },
];
const KIND_TEST = {
  bowl: /bowl|salad|couscous|bulgur|rice|grain/,
  wrap: /wrap|taco|tortilla|roll|pitta|fajita|quesadilla|burrito|flatbread/,
  pasta: /pasta|gnocchi|ravioli|penne|spaghetti|fusilli|macaroni|potato/,
  budget: /mince|tuna|thigh|tray|one.?pan|budget|pasta|rice|bake/,
  fakeaway: /fakeaway|takeaway|burger|kebab|doner|shawarma|fried rice|stir.?fry|noodle|katsu|loaded|fries|nugget|taco|bbq|sweet chilli/,
  family: /favourite|family|kofta|skewer|bbq|loaded|stuffed|bowl|burger/,
  roast: /roast|tray|sunday|bake|oven|herb|jacket|stuffed/,
};
const CARB_KEYS = [
  ["fried-rice", /fried rice/], ["mexican-rice", /mexican rice/], ["sweet-potato", /sweet potato/], ["couscous", /couscous/],
  ["bulgur", /bulgur/], ["rice", /rice/], ["gnocchi", /gnocchi/], ["ravioli", /ravioli/],
  ["pasta", /pasta|penne|spaghetti|fusilli|macaroni|orzo/], ["noodles", /noodle/],
  ["wraps", /wrap|tortilla|pitta|taco|flatbread|bun|bread/], ["salad", /salad|lettuce/], ["potato", /potato|chips|fries/],
];
export function carbKey(carb) {
  const t = String(carb || "").toLowerCase();
  for (const [k, re] of CARB_KEYS) if (re.test(t)) return k;
  return t || "other";
}
export const mealText = (m) => [m.name, m.carb, m.protein, ...(m.tags || []), ...(m.veg || []), ...(m.sides || [])].join(" ").toLowerCase();

const FALLBACK_P = { chicken: ["chicken-thighs", "chicken-breast", "diced-chicken"], beef: ["beef-mince", "beef-burgers"], lamb: ["lamb-kofta", "lamb-mince"], steak: ["steak"], tuna: ["tuna"] };
const FALLBACK_C = { bowl: ["rice", "couscous", "bulgur"], wrap: ["wraps"], pasta: ["pasta", "gnocchi"], budget: ["rice", "baked-sp", "couscous"], fakeaway: ["sp-fries", "fried-rice", "noodles"], family: ["mexican-rice", "bulgur", "sp-fries"], roast: ["baked-sp", "couscous", "rice"] };

/** A built-in dinner from the formula, used when no written recipe fits a slot. */
function fallbackDinner(protein, day, w, d, recent = []) {
  const ps = FALLBACK_P[protein] || FALLBACK_P.chicken;
  const p = MIX_PROTEINS.find((x) => x.id === ps[(w + d) % ps.length]);
  const cs = protein === "tuna" && day.kind === "pasta" ? ["pasta"] : FALLBACK_C[day.kind] || FALLBACK_C.bowl;
  const order = cs.map((_, k) => cs[(w + d + k) % cs.length]);
  const cId = order.find((id) => !recent.includes(carbKey(MIX_CARBS.find((x) => x.id === id).name))) || order[0];
  const c = MIX_CARBS.find((x) => x.id === cId);
  const b = p.blends[(w * 2 + d) % p.blends.length];
  for (let k = 0; k < MIX_VEG.length; k++) {
    const v = MIX_VEG[(w * 3 + d * 2 + k) % MIX_VEG.length];
    if (mixCompatible(p, c, v, b)) return mixDinner(p, c, v, b);
  }
  return mixDinner(p, c, MIX_VEG[0], b);
}

const rotCache = new WeakMap();
/**
 * Deterministic 4-week Mon–Sun dinner rotation.
 * → [{ index, title, name, emoji, days: [{ day, protein, meal }] }]
 * Written recipes are preferred; empty slots fall back to Mix & Match dinners.
 */
export function buildRotation(allMeals = []) {
  const key = Array.isArray(allMeals) ? allMeals : [];
  if (rotCache.has(key)) return rotCache.get(key);
  const byProtein = {};
  key.filter((m) => m && m.id).forEach((m) => (byProtein[m.protein] ||= []).push(m));
  const used = new Map();
  const weeks = PATTERN.map((pattern, w) => {
    const perCarb = {};
    let recent = [];
    const days = DAYS.map((day, d) => {
      const want = pattern[d];
      let meal = null, best = -Infinity;
      for (const m of byProtein[want] || []) {
        const ck = carbKey(m.carb);
        let s = KIND_TEST[day.kind].test(mealText(m)) ? 6 : 0;
        if (day.kind === "fakeaway" && (m.tags || []).some((t) => /fakeaway/i.test(t))) s += 4;
        if (recent.includes(ck)) s -= 6;
        if ((perCarb[ck] || 0) >= 2) s -= 4;
        s -= (used.get(m.id) || 0) * 25;
        if (d < 4 && (m.time || 30) <= 35) s += 2;
        s += seeded(`rot:${w}:${d}:${m.id}`) * 3;
        if (s > best) { best = s; meal = m; }
      }
      if (!meal || best < -20) meal = fallbackDinner(want, day, w, d, recent);
      used.set(meal.id, (used.get(meal.id) || 0) + 1);
      const ck = carbKey(meal.carb);
      perCarb[ck] = (perCarb[ck] || 0) + 1;
      recent = [ck, ...recent].slice(0, 2);
      return { day, protein: want, meal };
    });
    return { index: w, title: `Week ${w + 1}`, ...WEEK_META[w], days };
  });
  rotCache.set(key, weeks);
  return weeks;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const cleanName = (s) => cap(String(s).replace(/\s*\(.*?\)/g, "").split(",")[0].trim());

/** Everything to buy for one week, merged and grouped by supermarket aisle. */
export function shoppingListFor(weekIndex = 0, allMeals = []) {
  const week = buildRotation(allMeals)[((weekIndex % 4) + 4) % 4];
  const map = new Map();
  for (const { meal } of week.days) {
    for (const ing of meal.ingredients || []) {
      const name = typeof ing === "string" ? ing : ing.item || ing.name || "";
      const k = itemKey(name);
      if (!k || NOT_SHOPPING.test(k)) continue;
      const amt = typeof ing === "string" ? "" : ing.amount || "";
      const cur = map.get(k);
      if (cur) { cur.qty = addAmounts(cur.qty, amt); if (!cur.from.includes(meal.name)) cur.from.push(meal.name); }
      else map.set(k, { key: k, name: cleanName(name), qty: amt, aisle: aisleFor(name), from: [meal.name] });
    }
  }
  const items = [...map.values()];
  const aisles = AISLES.map((a) => ({ ...a, items: items.filter((x) => x.aisle === a.id).sort((x, y) => x.name.localeCompare(y.name)) }))
    .filter((a) => a.items.length);
  return { week, aisles, count: items.length };
}

/* ───────────── prep notes + batch cooking ───────────── */

export const PREP_NOTES = [
  { emoji: "🕐", title: "Sunday power hour", points: [
    "Mix 2 seasoning jars for the week",
    "Cook a big pot of bulgur (keeps 3 days)",
    "Chop peppers, carrots & cucumber into tubs",
    "Shape koftas or burgers and freeze on a tray",
    "Wash salad, store with kitchen roll in a tub",
  ] },
  { emoji: "❄️", title: "Defrost the night before", points: [
    "Move tomorrow's meat to the fridge before bed",
    "Mince: about 12 hours · chicken breasts: about 24 hours",
    "Always defrost in the fridge, on a plate, bottom shelf",
  ] },
  { emoji: "🍋", title: "Marinate ahead", points: [
    "Chicken: bag with oil, blend & lemon — up to 24 hours",
    "Lamb: up to 12 hours",
    "Steak: season right before cooking",
  ] },
  { emoji: "🧊", title: "Fridge times (cooked)", points: [
    "Chicken & mince: 3 days", "Rice: 1 day — cool within 1 hour", "Roast veg: 4 days",
    "Bulgur & couscous: 3 days", "Tuna mix: 2 days",
  ] },
  { emoji: "⚡", title: "Weeknight shortcuts", points: [
    "Boil the kettle for pasta & noodle water",
    "Air fry the protein while the carb cooks",
    "Sweet potato: microwave 8 min, then oven 10 min",
    "Cook double rice → fried rice tomorrow",
  ] },
];

export const BATCH_IDEAS = [
  { emoji: "🌮", title: "Big-batch taco mince", makes: "8 portions", keeps: "3 days fridge · 3 months freezer",
    how: "1 kg beef mince + 2× taco blend + 4 tbsp tomato puree + 200 ml water. Simmer 10 min.",
    uses: ["Taco bowls", "Stuffed sweet potatoes", "Wraps", "Mexican rice bowls"] },
  { emoji: "🍢", title: "Kofta tray", makes: "24 koftas", keeps: "3 months freezer (raw)",
    how: "1 kg lamb mince + 2× kofta blend. Shape, freeze on a tray, then bag. Cook from frozen at 200°C fan for 22 min.",
    uses: ["Kofta bowls", "Wraps", "Bulgur plates"] },
  { emoji: "🍗", title: "Lemon herb chicken tray", makes: "8 portions", keeps: "3 days fridge",
    how: "1.5 kg chicken thighs + 2× lemon herb blend. Roast at 200°C fan for 25–30 min.",
    uses: ["Rice bowls", "Wraps", "Couscous salad", "Pasta"] },
  { emoji: "🍔", title: "Freezer burger patties", makes: "8 patties", keeps: "3 months freezer",
    how: "1 kg beef mince + 2× burger blend. Shape, layer with baking paper. Cook from frozen 7–8 min each side.",
    uses: ["Fakeaway Friday", "Burger bowls", "Wraps"] },
  { emoji: "🫙", title: "Seasoning jars", makes: "4 dinners per jar", keeps: "6 months",
    how: "Make a 4× batch of your favourite blend, label it with the name & date. Use ¼ of the jar per family meal.",
    uses: ["Every protein", "Roast veg", "Fries"] },
  { emoji: "🥕", title: "Roast veg trays", makes: "2 trays", keeps: "4 days fridge",
    how: "Roast 2 trays on Sunday (200°C fan, 30 min). Box up when cool.",
    uses: ["Wraps", "Couscous", "Pasta", "Sides"] },
  { emoji: "🌾", title: "Bulgur pot", makes: "8 portions", keeps: "3 days fridge",
    how: "Double the bulgur pilavı: 600 g bulgur + 1.2 litres stock.",
    uses: ["Turkish bowls", "Kofta plates", "Lunch boxes"] },
  { emoji: "🐟", title: "Tuna pasta salad", makes: "6 lunch boxes", keeps: "2 days fridge",
    how: "400 g pasta + 3 tins tuna + Mediterranean tuna blend + diced cucumber & tomato.",
    uses: ["Packed lunches", "Quick dinners"] },
];
