// Seasoning cheat sheets — the family's 19 blends.
// Every blend is for 4 servings (≈ 500–800 g of protein) and uses ONLY the
// spices and liquids already on the family's shelf:
//   salt, black pepper, garlic powder, onion powder, paprika, smoked paprika,
//   oregano, parsley, rosemary, thyme, dried mint, chilli flakes, cumin,
//   curry powder, pul biber  ·  olive oil, lemon juice, tomato puree,
//   sweet chilli sauce, soy sauce, BBQ sauce.
// Ids are a shared contract with the meal data files (seasoningId).

export const SPICE_SHELF = [
  "salt", "black pepper", "garlic powder", "onion powder", "paprika", "smoked paprika",
  "oregano", "parsley", "rosemary", "thyme", "dried mint", "chilli flakes", "cumin",
  "curry powder", "pul biber",
];
export const LIQUID_SHELF = ["olive oil", "lemon juice", "tomato puree", "sweet chilli sauce", "soy sauce", "BBQ sauce"];

/** Emoji for each spice / liquid (used on labels and charts). */
export const SPICE_EMOJI = {
  "salt": "🧂", "black pepper": "⚫", "garlic powder": "🧄", "onion powder": "🧅", "paprika": "🌶️",
  "smoked paprika": "🔥", "oregano": "🌿", "parsley": "🌱", "rosemary": "🌲", "thyme": "🍃",
  "dried mint": "🌿", "chilli flakes": "🌶️", "cumin": "🟤", "curry powder": "🟡", "pul biber": "🔴",
  "olive oil": "🫒", "lemon juice": "🍋", "tomato puree": "🍅", "sweet chilli sauce": "🥢",
  "soy sauce": "🥢", "BBQ sauce": "🍖",
};

const b = (spice, amount) => ({ spice, amount });
const l = (item, amount) => ({ item, amount });

export const SEASONINGS = [
  /* ───────── chicken ───────── */
  {
    id: "chicken-lemon-herb", protein: "chicken", name: "Lemon Herb", short: "Lemon Herb", emoji: "🍋",
    flavour: "Zesty · fresh · bright", heat: 0, tone: "butter",
    blend: [b("parsley", "1 tbsp"), b("oregano", "1 tsp"), b("thyme", "½ tsp"), b("garlic powder", "1 tsp"), b("onion powder", "½ tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("olive oil", "2 tbsp"), l("lemon juice", "3 tbsp (1 lemon)")],
    bestWith: ["Couscous", "Rice", "Mixed salad", "Sweet potato fries"],
    tip: "Save 1 tbsp of the lemon juice and squeeze it over right before serving — it wakes the whole plate up.",
  },
  {
    id: "chicken-garlic-herb", protein: "chicken", name: "Garlic & Herb", short: "Garlic & Herb", emoji: "🌿",
    flavour: "Savoury · cosy · herby", heat: 0, tone: "sage",
    blend: [b("garlic powder", "2 tsp"), b("onion powder", "1 tsp"), b("parsley", "1 tbsp"), b("rosemary", "1 tsp"), b("thyme", "1 tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("olive oil", "2 tbsp")],
    bestWith: ["Roasted veg", "Gnocchi", "Pasta", "Baked sweet potato"],
    tip: "Crumble the rosemary between your fingers before it goes in — it releases twice the flavour.",
  },
  {
    id: "chicken-bbq", protein: "chicken", name: "BBQ", short: "BBQ", emoji: "🔥",
    flavour: "Sticky · smoky · sweet", heat: 1, tone: "peach",
    blend: [b("smoked paprika", "2 tsp"), b("garlic powder", "1 tsp"), b("onion powder", "1 tsp"), b("cumin", "½ tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("BBQ sauce", "4 tbsp"), l("olive oil", "1 tbsp")],
    bestWith: ["Sweet potato fries", "Mexican rice", "Wraps", "Loaded sweet potato"],
    tip: "Rub the dry blend on first; brush the BBQ sauce on only in the last 5 minutes so it glazes instead of burning.",
  },
  {
    id: "chicken-paprika", protein: "chicken", name: "Paprika", short: "Paprika", emoji: "🌶️",
    flavour: "Warm · golden · mild", heat: 1, tone: "blush",
    blend: [b("paprika", "2 tsp"), b("smoked paprika", "1 tsp"), b("garlic powder", "1 tsp"), b("onion powder", "1 tsp"), b("oregano", "½ tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("olive oil", "2 tbsp"), l("lemon juice", "1 tbsp")],
    bestWith: ["Rice", "Wraps", "Salad", "Sweet potato fries"],
    tip: "Mix the blend into the oil first to make a paste — it sticks to the chicken and colours it beautifully.",
  },
  {
    id: "chicken-sweet-chilli", protein: "chicken", name: "Sweet Chilli", short: "Sweet Chilli", emoji: "🥢",
    flavour: "Sweet · sticky · gentle kick", heat: 1, tone: "blush",
    blend: [b("garlic powder", "1 tsp"), b("onion powder", "½ tsp"), b("chilli flakes", "¼ tsp"), b("salt", "¼ tsp")],
    liquids: [l("sweet chilli sauce", "4 tbsp"), l("soy sauce", "2 tbsp"), l("lemon juice", "1 tbsp"), l("olive oil", "1 tbsp")],
    bestWith: ["Noodles", "Rice", "Stir fry veg", "Fried rice"],
    tip: "Soy sauce is salty, so keep the salt to a pinch. Add the sauce at the end and bubble 1–2 minutes until glossy.",
  },
  {
    id: "chicken-mediterranean", protein: "chicken", name: "Mediterranean", short: "Mediterranean", emoji: "🫒",
    flavour: "Sunny · herby · tangy", heat: 0, tone: "sage",
    blend: [b("oregano", "2 tsp"), b("thyme", "½ tsp"), b("paprika", "1 tsp"), b("garlic powder", "1 tsp"), b("onion powder", "½ tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("olive oil", "2 tbsp"), l("lemon juice", "2 tbsp"), l("tomato puree", "1 tbsp")],
    bestWith: ["Couscous", "Bulgur", "Tomato & cucumber salad", "Wraps"],
    tip: "Marinate for 20 minutes (or overnight in the fridge) — the lemon makes it extra tender.",
  },
  {
    id: "chicken-turkish", protein: "chicken", name: "Turkish", short: "Turkish", emoji: "🧿",
    flavour: "Smoky · minty · warming", heat: 2, tone: "peach",
    blend: [b("pul biber", "2 tsp"), b("paprika", "1 tsp"), b("cumin", "1 tsp"), b("dried mint", "1 tsp"), b("oregano", "½ tsp"), b("garlic powder", "1 tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("tomato puree", "1 tbsp"), l("olive oil", "2 tbsp"), l("lemon juice", "1 tbsp")],
    bestWith: ["Bulgur", "Rice", "Wraps", "Tomato & cucumber salad"],
    tip: "Tavuk şiş style: thread onto skewers and grill or air fry. Rub the dried mint between your palms as it goes in.",
  },

  /* ───────── steak ───────── */
  {
    id: "steak-garlic", protein: "steak", name: "Garlic Steak", short: "Garlic", emoji: "🧄",
    flavour: "Classic · savoury · herby", heat: 0, tone: "sage",
    blend: [b("garlic powder", "1½ tsp"), b("rosemary", "1 tsp"), b("thyme", "½ tsp"), b("parsley", "1 tsp"), b("salt", "1 tsp"), b("black pepper", "1 tsp")],
    liquids: [l("olive oil", "1 tbsp")],
    bestWith: ["Sweet potato fries", "Mushrooms", "Rice", "Mixed salad"],
    tip: "Season right before cooking, then rest the steak 5 minutes before slicing so the juices stay inside.",
  },
  {
    id: "steak-smoky", protein: "steak", name: "Smoky Steak", short: "Smoky", emoji: "🔥",
    flavour: "Smoky · bold · rich", heat: 1, tone: "peach",
    blend: [b("smoked paprika", "2 tsp"), b("garlic powder", "1 tsp"), b("onion powder", "1 tsp"), b("cumin", "½ tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("olive oil", "1 tbsp"), l("BBQ sauce", "1 tbsp (optional glaze)")],
    bestWith: ["Mexican rice", "Wraps", "Baked sweet potato", "Peppers"],
    tip: "Smoked paprika catches quickly — keep the pan medium-high, not smoking hot.",
  },
  {
    id: "steak-pepper", protein: "steak", name: "Pepper Steak", short: "Peppered", emoji: "⚫",
    flavour: "Peppery · punchy · simple", heat: 1, tone: "blush",
    blend: [b("black pepper", "2 tsp (coarse)"), b("salt", "1 tsp"), b("garlic powder", "1 tsp"), b("onion powder", "½ tsp"), b("thyme", "½ tsp")],
    liquids: [l("olive oil", "1 tbsp"), l("soy sauce", "1 tsp")],
    bestWith: ["Sweet potato fries", "Mushrooms", "Broccoli", "Rice"],
    tip: "Press the pepper into both sides with your palm so it forms a crust instead of falling off in the pan.",
  },

  /* ───────── lamb ───────── */
  {
    id: "lamb-turkish", protein: "lamb", name: "Turkish Lamb", short: "Turkish", emoji: "🧿",
    flavour: "Warm · smoky · minty", heat: 2, tone: "peach",
    blend: [b("pul biber", "2 tsp"), b("cumin", "1 tsp"), b("dried mint", "1 tsp"), b("paprika", "1 tsp"), b("garlic powder", "1 tsp"), b("onion powder", "1 tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("tomato puree", "1 tbsp"), l("olive oil", "1 tbsp")],
    bestWith: ["Bulgur", "Rice", "Wraps", "Tomato & cucumber salad"],
    tip: "Fry the tomato puree with the spices for 1 minute before the lamb goes in — deeper colour, deeper flavour.",
  },
  {
    id: "lamb-kofta", protein: "lamb", name: "Kofta", short: "Spiced", emoji: "🍢",
    flavour: "Juicy · earthy · fragrant", heat: 1, tone: "sage",
    blend: [b("cumin", "2 tsp"), b("paprika", "1 tsp"), b("dried mint", "1 tsp"), b("parsley", "1 tbsp"), b("onion powder", "1 tsp"), b("garlic powder", "1 tsp"), b("pul biber", "1 tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("olive oil", "1 tbsp (for brushing)")],
    bestWith: ["Bulgur", "Rice", "Wraps", "Salad"],
    tip: "Mix 500 g lamb mince with the blend, knead for 2 minutes, then chill 10 minutes. Makes 12 koftas that hold together.",
  },
  {
    id: "lamb-mediterranean", protein: "lamb", name: "Mediterranean Lamb", short: "Mediterranean", emoji: "🫒",
    flavour: "Herby · sunny · tangy", heat: 0, tone: "sage",
    blend: [b("oregano", "2 tsp"), b("rosemary", "1 tsp"), b("thyme", "½ tsp"), b("paprika", "1 tsp"), b("garlic powder", "1 tsp"), b("onion powder", "1 tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("olive oil", "2 tbsp"), l("lemon juice", "2 tbsp")],
    bestWith: ["Couscous", "Roasted veg", "Salad", "Baked sweet potato"],
    tip: "Lamb loves lemon: add half the juice to cook and squeeze the rest over at the table.",
  },

  /* ───────── beef ───────── */
  {
    id: "beef-taco", protein: "beef", name: "Taco", short: "Taco", emoji: "🌮",
    flavour: "Warm · cumin-y · crowd-pleaser", heat: 1, tone: "butter",
    blend: [b("cumin", "2 tsp"), b("paprika", "1 tsp"), b("smoked paprika", "1 tsp"), b("garlic powder", "1 tsp"), b("onion powder", "1 tsp"), b("oregano", "1 tsp"), b("chilli flakes", "½ tsp"), b("salt", "1 tsp"), b("black pepper", "½ tsp")],
    liquids: [l("tomato puree", "2 tbsp"), l("olive oil", "1 tbsp")],
    bestWith: ["Mexican rice", "Wraps", "Lettuce & tomato", "Baked sweet potato"],
    tip: "Brown 500 g mince first, then add the blend, tomato puree and 100 ml water. Simmer 5 minutes until saucy.",
  },
  {
    id: "beef-burger", protein: "beef", name: "Burger", short: "Burger-Style", emoji: "🍔",
    flavour: "Savoury · beefy · juicy", heat: 0, tone: "peach",
    blend: [b("onion powder", "1½ tsp"), b("garlic powder", "1 tsp"), b("smoked paprika", "1 tsp"), b("parsley", "1 tsp"), b("salt", "1 tsp"), b("black pepper", "1 tsp")],
    liquids: [l("soy sauce", "1 tsp")],
    bestWith: ["Sweet potato fries", "Wraps", "Lettuce & tomato", "Salad"],
    tip: "No binder needed: knead 500 g mince with the blend for 1 minute, shape 4 patties, press a thumb dent in the middle, chill 10 minutes.",
  },
  {
    id: "beef-mexican", protein: "beef", name: "Mexican", short: "Mexican", emoji: "🫑",
    flavour: "Smoky · zingy · fiesta", heat: 2, tone: "blush",
    blend: [b("paprika", "2 tsp"), b("cumin", "1½ tsp"), b("smoked paprika", "1 tsp"), b("oregano", "1 tsp"), b("garlic powder", "1 tsp"), b("onion powder", "1 tsp"), b("chilli flakes", "½ tsp"), b("salt", "1 tsp")],
    liquids: [l("tomato puree", "2 tbsp"), l("lemon juice", "1 tbsp"), l("olive oil", "1 tbsp")],
    bestWith: ["Mexican rice", "Peppers", "Wraps", "Baked sweet potato"],
    tip: "Cook sliced peppers in the same pan after the mince — they soak up all the spices.",
  },

  /* ───────── tuna ───────── */
  {
    id: "tuna-mediterranean", protein: "tuna", name: "Mediterranean Tuna", short: "Mediterranean", emoji: "🫒",
    flavour: "Fresh · herby · light", heat: 0, tone: "sky",
    blend: [b("oregano", "1 tsp"), b("parsley", "1 tbsp"), b("garlic powder", "½ tsp"), b("black pepper", "½ tsp"), b("salt", "a pinch")],
    liquids: [l("olive oil", "2 tbsp"), l("lemon juice", "2 tbsp")],
    bestWith: ["Pasta salad", "Couscous", "Tomato & cucumber", "Baked sweet potato"],
    tip: "Drain the tuna really well, then flake with a fork before adding the dressing so every bite is seasoned.",
  },
  {
    id: "tuna-lemon-pepper", protein: "tuna", name: "Lemon Pepper", short: "Lemon Pepper", emoji: "🍋",
    flavour: "Zingy · peppery · clean", heat: 0, tone: "butter",
    blend: [b("black pepper", "1 tsp"), b("parsley", "1 tbsp"), b("garlic powder", "½ tsp"), b("onion powder", "¼ tsp"), b("salt", "¼ tsp")],
    liquids: [l("lemon juice", "2 tbsp"), l("olive oil", "1 tbsp")],
    bestWith: ["Rice", "Wraps", "Mixed salad", "Pasta"],
    tip: "Freshly cracked black pepper makes the biggest difference here — give it 10 good twists.",
  },
  {
    id: "tuna-spicy", protein: "tuna", name: "Spicy Tuna", short: "Spicy", emoji: "🌶️",
    flavour: "Sweet heat · tangy · bold", heat: 3, tone: "blush",
    blend: [b("paprika", "1 tsp"), b("pul biber", "1 tsp"), b("chilli flakes", "½ tsp"), b("curry powder", "½ tsp"), b("garlic powder", "½ tsp"), b("onion powder", "½ tsp")],
    liquids: [l("sweet chilli sauce", "2 tbsp"), l("soy sauce", "1 tbsp"), l("lemon juice", "1 tbsp")],
    bestWith: ["Rice bowls", "Wraps", "Cucumber", "Noodles"],
    tip: "Mix the tuna with the sweet chilli and lemon for a creamy-feeling filling with zero extra ingredients.",
  },
];

/** Protein groups in the order the cheat sheets show them. */
export const SEASONING_GROUPS = [
  { protein: "chicken", title: "Chicken seasonings", emoji: "🍗" },
  { protein: "steak", title: "Steak seasonings", emoji: "🥩" },
  { protein: "lamb", title: "Lamb seasonings", emoji: "🍢" },
  { protein: "beef", title: "Beef seasonings", emoji: "🍔" },
  { protein: "tuna", title: "Tuna seasonings", emoji: "🐟" },
];

export const seasoningFor = (id) => SEASONINGS.find((s) => s.id === id) || null;

/** How many blends use each spice on the shelf — the "spice shelf" infographic. */
export function spiceUsage() {
  return SPICE_SHELF.map((spice) => ({
    spice, emoji: SPICE_EMOJI[spice],
    count: SEASONINGS.filter((s) => s.blend.some((x) => x.spice === spice)).length,
  })).sort((a, c) => c.count - a.count);
}
