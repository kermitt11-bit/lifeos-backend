// The person this app is built for. Every engine (meals, workouts, cookbook,
// AI prompts) reads its rules from here, so a rule changes in one place.
//
// Gathered from the owner's own requests across earlier build sessions.

export const FOOD_RULES = {
  noEggs: true,                 // never suggest eggs or anything egg-based (mayo, meringue, egg wash…)
  approvedCategoriesOnly: true, // protein, carbs, veg, fruit, dairy, fats, sauces/seasoning, drinks
  treatsOnlyInSnackBox: true,   // sweets/crisps live in the Snack Box slot, on purpose, portioned
  explicitPortions: true,       // "150g chicken · ¾ cup rice", never "some"
  fallbackMeals: true,          // incomplete pantry → closest possible meal + what's missing
  shortSteps: true,             // 1–4 realistic steps
  regularEating: true,          // eat every 3–4 hours: skipping meals feeds the binge cycle
};

/** Family-kitchen rules (the household cookbook). */
export const KITCHEN_RULES = {
  servings: 4,
  noFreshOnion: true,   // no red / white / spring onion or shallots → onion powder
  noFreshGarlic: true,  // no cloves → garlic powder
  noAlcohol: true,
  noEggs: true,
  simple: true,         // nothing niche, expensive or cheffy
  ukEnglish: true,
};

/** Words that must never appear in a generated ingredient list. */
export const BANNED_INGREDIENTS = [
  "egg", "eggs", "egg white", "egg yolk", "mayonnaise", "mayo", "meringue", "aioli",
  "red onion", "white onion", "spring onion", "shallot", "garlic clove", "fresh garlic",
  "wine", "beer", "rum", "vodka", "brandy", "sherry",
];
/** True if the text mentions a banned ingredient ("eggplant" is fine; "eggs" is not). */
export function hasBannedIngredient(text) {
  const t = String(text).toLowerCase();
  return BANNED_INGREDIENTS.some((w) => new RegExp(`\\b${w}\\b`).test(t));
}

/**
 * Regular eating rhythm (every ~3 hours). Shared by Food, Home and Plan.
 * Treats live in the Snack Box slot on purpose — portioned, planned, guilt-free.
 */
export const MEAL_SLOTS = [
  { id: "breakfast", label: "Breakfast",    time: "08:30", emoji: "🥣", kind: "meal" },
  { id: "morning",   label: "Mid-morning",  time: "11:00", emoji: "🍎", kind: "snack" },
  { id: "lunch",     label: "Lunch",        time: "13:30", emoji: "🥗", kind: "meal" },
  { id: "afternoon", label: "Afternoon",    time: "16:30", emoji: "🫖", kind: "snack" },
  { id: "dinner",    label: "Dinner",       time: "19:00", emoji: "🍲", kind: "meal" },
  { id: "snackbox",  label: "Snack Box",    time: "20:30", emoji: "🍫", kind: "treat" },
];
export const slotFor = (id) => MEAL_SLOTS.find((s) => s.id === id) || null;

export const HOME = {
  city: "London",
  area: "Tottenham",
  lat: 51.5975,
  lon: -0.0681,
  units: "metric",
  locale: "en-GB",
};

/** Equipment she has access to. */
export const EQUIPMENT = [
  { id: "none",     label: "Just me",      emoji: "🤍" },
  { id: "mat",      label: "Mat",          emoji: "🧘🏽‍♀️" },
  { id: "dumbbells",label: "Dumbbells",    emoji: "🏋🏽‍♀️" },
  { id: "band",     label: "Band",         emoji: "🎀" },
  { id: "gym",      label: "Full gym",     emoji: "🏟" },
  { id: "treadmill",label: "Treadmill",    emoji: "🏃🏽‍♀️" },
];
export const DEFAULT_EQUIPMENT = ["none", "mat", "dumbbells", "gym", "treadmill"];

/** What she cares about (used to tailor copy + AI context). */
export const FOCUS = [
  "feel good in my body without obsessing",
  "break the binge cycle with structure, not restriction",
  "a structured life that bends instead of breaks",
  "productivity and career growth",
  "a calm, organised room",
  "confidence and glow-up",
  "balance family, work, gym and creative life",
];

/** How the app talks. Used verbatim in AI system prompts. */
export const VOICE = `Warm, calm, practical, a little playful. Like a kind friend who is also a coach.
Never shame, never moralise food, never use diet-culture language ("cheat", "bad food", "earn it", "burn it off").
No all-or-nothing framing: one off moment changes nothing. Recovery counts as progress.
Short sentences. Concrete next steps. UK English. Metric units.`;

/** Plain-text profile for AI prompts (ChatGPT / Claude / the built-in coach). */
export function profileText(name = "") {
  return [
    `Name: ${name || "the user"}. 23, lives in ${HOME.area}, ${HOME.city}. Uses an iPhone.`,
    `Goals: ${FOCUS.join("; ")}.`,
    `Food rules: NO EGGS (none, ever, including mayo). Only approved food categories. Treats only in the Snack Box slot with an explicit portion. Always explicit portions (grams, cups, palm/fist). If ingredients are incomplete, give the closest possible meal and list what's missing. Steps short and realistic. Encourage regular eating every 3–4 hours; never suggest skipping a meal or "making up for" eating.`,
    `Movement: home dumbbells, mat, gym access incl. treadmill. Low energy → gentle movement or a walk. Medium → 15–20 min. High → 30–45 min. Has curly hair: plan sweaty sessions around wash day.`,
    `Hobbies matter as much as food and exercise: drawing, crochet, knitting, guitar, piano, coding, reading, photography, cooking, baking, journaling, language learning, walks, music, puzzles.`,
    `Tone: ${VOICE}`,
  ].join("\n");
}
