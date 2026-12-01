// Food module data — "structure, not restriction".
// Her rules (profile.js FOOD_RULES): approved categories only, none of her
// no-go ingredients anywhere, treats only in the Snack Box (portioned), explicit
// portions, fallback meals, short realistic steps. UK names, metric.
//
// Recipes live in food-recipes.js, craving flows in food-cravings.js — both are
// re-exported here so other modules can import everything from one place.

export { RECIPES, RESCUE_BY_SLOT } from "./food-recipes.js";
export { CRAVING_TREES } from "./food-cravings.js";

/** Pantry categories (matches the `pantry.category` contract). */
export const CATEGORIES = [
  { id: "protein", label: "Protein",          emoji: "🍗", tone: "blush" },
  { id: "carb",    label: "Carbs",            emoji: "🍚", tone: "butter" },
  { id: "veg",     label: "Veg",              emoji: "🥦", tone: "sage" },
  { id: "fruit",   label: "Fruit",            emoji: "🍓", tone: "peach" },
  { id: "dairy",   label: "Dairy",            emoji: "🥛", tone: "sky" },
  { id: "fat",     label: "Fats",             emoji: "🥑", tone: "sage" },
  { id: "sauce",   label: "Sauces & spices",  emoji: "🫙", tone: "peach" },
  { id: "snack",   label: "Snack Box",        emoji: "🍫", tone: "blush" },
  { id: "drink",   label: "Drinks",           emoji: "🫖", tone: "lavender" },
];
export const categoryMeta = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[1];

export const LOCATIONS = [
  { id: "fridge",   label: "Fridge",   emoji: "🧊" },
  { id: "freezer",  label: "Freezer",  emoji: "❄️" },
  { id: "cupboard", label: "Cupboard", emoji: "🥫" },
];
export const locationMeta = (id) => LOCATIONS.find((l) => l.id === id) || LOCATIONS[2];

/** Her approved foods, by category (lowercase canonical UK names). */
export const APPROVED_FOODS = {
  protein: [
    "chicken breast", "chicken thighs", "cooked chicken", "turkey mince", "lean beef mince",
    "salmon", "smoked salmon", "tuna", "prawns", "cod", "tofu", "edamame", "chickpeas",
    "lentils", "kidney beans", "black beans", "baked beans", "butter beans", "ham", "turkey slices",
  ],
  dairy: [
    "greek yoghurt", "skyr", "cottage cheese", "halloumi", "feta", "mozzarella", "cheddar",
    "babybel", "light cream cheese", "milk", "oat milk",
  ],
  carb: [
    "oats", "granola", "rice", "microwave rice", "wholemeal wraps", "bagels", "sourdough",
    "wholemeal bread", "crumpets", "pasta", "noodles", "gnocchi", "couscous", "potatoes",
    "sweet potato", "rice cakes", "oatcakes", "crackers",
  ],
  veg: [
    "frozen veg", "frozen peas", "sweetcorn", "spinach", "peppers", "cucumber", "tomatoes",
    "cherry tomatoes", "courgette", "broccoli", "carrots", "mushrooms", "green beans",
    "salad leaves", "aubergine", "asparagus",
  ],
  fruit: [
    "berries", "frozen berries", "bananas", "apples", "grapes", "satsumas", "kiwi", "lemon",
    "medjool dates", "strawberries",
  ],
  fat: ["peanut butter", "avocado", "olive oil", "mixed nuts", "almonds", "seeds", "hummus"],
  sauce: [
    "pesto", "passata", "chopped tomatoes", "soy sauce", "sweet chilli sauce", "salsa",
    "curry paste", "light coconut milk", "stock cubes", "honey", "fajita seasoning",
    "mixed herbs", "garlic powder", "onion powder", "chilli flakes", "cumin", "paprika",
    "cinnamon", "turmeric",
  ],
  snack: [
    "dark chocolate", "popcorn", "crisps", "pretzels", "chocolate rice cakes",
    "digestive biscuits", "ice lollies", "sorbet", "hot chocolate", "sweets",
  ],
  drink: ["sparkling water", "herbal tea", "tea", "coffee"],
};

/** Tap-to-add staples for the pantry screen. */
export const QUICK_STAPLES = [
  { name: "chicken breast",   emoji: "🍗", category: "protein", location: "fridge" },
  { name: "chicken thighs",   emoji: "🍗", category: "protein", location: "fridge" },
  { name: "turkey mince",     emoji: "🥩", category: "protein", location: "fridge" },
  { name: "lean beef mince",  emoji: "🥩", category: "protein", location: "fridge" },
  { name: "salmon",           emoji: "🐟", category: "protein", location: "freezer" },
  { name: "tuna",             emoji: "🐟", category: "protein", location: "cupboard" },
  { name: "prawns",           emoji: "🍤", category: "protein", location: "freezer" },
  { name: "tofu",             emoji: "🥢", category: "protein", location: "fridge" },
  { name: "chickpeas",        emoji: "🫘", category: "protein", location: "cupboard" },
  { name: "lentils",          emoji: "🫘", category: "protein", location: "cupboard" },
  { name: "baked beans",      emoji: "🥫", category: "protein", location: "cupboard" },
  { name: "edamame",          emoji: "🫛", category: "protein", location: "freezer" },
  { name: "greek yoghurt",    emoji: "🥣", category: "dairy",   location: "fridge" },
  { name: "cottage cheese",   emoji: "🫙", category: "dairy",   location: "fridge" },
  { name: "halloumi",         emoji: "🧀", category: "dairy",   location: "fridge" },
  { name: "feta",             emoji: "🧀", category: "dairy",   location: "fridge" },
  { name: "cheddar",          emoji: "🧀", category: "dairy",   location: "fridge" },
  { name: "milk",             emoji: "🥛", category: "dairy",   location: "fridge" },
  { name: "oats",             emoji: "🌾", category: "carb",    location: "cupboard" },
  { name: "rice",             emoji: "🍚", category: "carb",    location: "cupboard" },
  { name: "wholemeal wraps",  emoji: "🌯", category: "carb",    location: "cupboard" },
  { name: "bagels",           emoji: "🥯", category: "carb",    location: "cupboard" },
  { name: "sourdough",        emoji: "🍞", category: "carb",    location: "cupboard" },
  { name: "pasta",            emoji: "🍝", category: "carb",    location: "cupboard" },
  { name: "gnocchi",          emoji: "🥟", category: "carb",    location: "fridge" },
  { name: "couscous",         emoji: "🌾", category: "carb",    location: "cupboard" },
  { name: "potatoes",         emoji: "🥔", category: "carb",    location: "cupboard" },
  { name: "sweet potato",     emoji: "🍠", category: "carb",    location: "cupboard" },
  { name: "rice cakes",       emoji: "🍘", category: "carb",    location: "cupboard" },
  { name: "frozen veg",       emoji: "🥦", category: "veg",     location: "freezer" },
  { name: "spinach",          emoji: "🥬", category: "veg",     location: "fridge" },
  { name: "peppers",          emoji: "🫑", category: "veg",     location: "fridge" },
  { name: "cucumber",         emoji: "🥒", category: "veg",     location: "fridge" },
  { name: "tomatoes",         emoji: "🍅", category: "veg",     location: "fridge" },
  { name: "courgette",        emoji: "🥒", category: "veg",     location: "fridge" },
  { name: "broccoli",         emoji: "🥦", category: "veg",     location: "fridge" },
  { name: "sweetcorn",        emoji: "🌽", category: "veg",     location: "cupboard" },
  { name: "berries",          emoji: "🫐", category: "fruit",   location: "freezer" },
  { name: "bananas",          emoji: "🍌", category: "fruit",   location: "cupboard" },
  { name: "apples",           emoji: "🍎", category: "fruit",   location: "fridge" },
  { name: "peanut butter",    emoji: "🥜", category: "fat",     location: "cupboard" },
  { name: "avocado",          emoji: "🥑", category: "fat",     location: "cupboard" },
  { name: "olive oil",        emoji: "🫒", category: "fat",     location: "cupboard" },
  { name: "hummus",           emoji: "🫙", category: "fat",     location: "fridge" },
  { name: "mixed nuts",       emoji: "🌰", category: "fat",     location: "cupboard" },
  { name: "pesto",            emoji: "🌿", category: "sauce",   location: "fridge" },
  { name: "chopped tomatoes", emoji: "🥫", category: "sauce",   location: "cupboard" },
  { name: "soy sauce",        emoji: "🍶", category: "sauce",   location: "cupboard" },
  { name: "honey",            emoji: "🍯", category: "sauce",   location: "cupboard" },
  { name: "dark chocolate",   emoji: "🍫", category: "snack",   location: "cupboard" },
  { name: "popcorn",          emoji: "🍿", category: "snack",   location: "cupboard" },
];

/**
 * Ingredient equivalence: a recipe that needs the key is happy with any of
 * these pantry names. (Plain descriptors like "frozen", "cooked", "basmati"
 * are matched automatically by the engine.)
 */
export const ALIASES = {
  "chicken": ["chicken breast", "chicken thighs", "cooked chicken", "chicken fillets", "chicken mini fillets", "roast chicken", "rotisserie chicken", "chicken drumsticks"],
  "cooked chicken": ["roast chicken", "rotisserie chicken", "chicken slices", "leftover chicken"],
  "mince": ["turkey mince", "lean beef mince", "beef mince", "lamb mince", "quorn mince"],
  "greek yoghurt": ["skyr", "yoghurt", "natural yoghurt", "protein yoghurt", "high protein yoghurt", "fat free yoghurt"],
  "cheddar": ["cheese", "grated cheese", "mature cheddar", "red leicester"],
  "babybel": ["mini cheeses", "cheese"],
  "mozzarella": ["grated mozzarella", "pizza cheese", "cheese"],
  "wholemeal wraps": ["wraps", "tortilla wraps", "tortillas", "flatbreads"],
  "sourdough": ["bread", "toast"],
  "wholemeal bread": ["bread", "brown bread", "seeded bread", "toast"],
  "bagels": ["bagel thins"],
  "rice": ["microwave rice", "rice pouch", "basmati", "jasmine rice", "brown rice"],
  "noodles": ["rice noodles", "udon noodles", "soba noodles", "straight to wok noodles"],
  "berries": ["frozen berries", "strawberries", "blueberries", "raspberries", "mixed berries"],
  "mixed nuts": ["nuts", "almonds", "cashews", "walnuts", "peanuts"],
  "frozen veg": ["mixed veg", "frozen mixed veg", "stir fry veg", "frozen peas", "frozen broccoli", "frozen spinach"],
  "tomatoes": ["cherry tomatoes", "vine tomatoes"],
  "chopped tomatoes": ["tinned tomatoes", "canned tomatoes", "plum tomatoes"],
  "passata": ["tomato sauce", "pasta sauce"],
  "crackers": ["oatcakes", "rice cakes", "crispbreads", "ryvita"],
  "rice cakes": ["corn cakes"],
  "peppers": ["red pepper", "bell peppers", "mixed peppers"],
  "milk": ["oat milk", "semi skimmed milk", "skimmed milk", "whole milk", "almond milk", "soya milk"],
  "sweetcorn": ["corn"],
  "kidney beans": ["mixed beans", "black beans"],
  "potatoes": ["baking potatoes", "new potatoes"],
  "salad leaves": ["lettuce", "rocket", "mixed leaves", "spinach"],
  "dark chocolate": ["chocolate"],
  "bananas": ["banana"],
  "apples": ["apple"],
  "salmon": ["salmon fillets"],
  "tuna": ["tuna chunks", "tinned tuna"],
  "light cream cheese": ["cream cheese", "soft cheese"],
};

/** Spelling + regional names → her UK canonical names (used when adding to the pantry). */
export const SPELLING = {
  yogurt: "yoghurt", zucchini: "courgette", eggplant: "aubergine", cilantro: "coriander",
  "garbanzo beans": "chickpeas", "bell pepper": "peppers", "bell peppers": "peppers",
  "ground beef": "lean beef mince", "ground turkey": "turkey mince", shrimp: "prawns",
  cookies: "biscuits", candy: "sweets",
  "canned tuna": "tuna", "canned chickpeas": "chickpeas",
};

/**
 * The Snack Box. Treats live here, on purpose — portioned, planned, enjoyed.
 * `needs` lets the app mark the ones already in her cupboard.
 */
export const SNACK_BOX = [
  { id: "choc",        name: "Dark chocolate",       emoji: "🍫", portion: "2 squares (20 g), eaten slowly", tip: "Let each square melt — no chewing rush.", needs: ["dark chocolate"], kcal: 110, protein: 2 },
  { id: "popcorn",     name: "Popcorn",              emoji: "🍿", portion: "1 small bowl (20 g)", tip: "Loads of crunch per bite.", needs: ["popcorn"], kcal: 90, protein: 2 },
  { id: "crisps",      name: "Crisps",               emoji: "🥔", portion: "1 mini bag (25 g), tipped into a bowl", tip: "Bag back in the cupboard before the first bite.", needs: ["crisps"], kcal: 130, protein: 2 },
  { id: "biscuits",    name: "Biscuits & a cuppa",   emoji: "🍪", portion: "2 digestives on a plate, with tea", tip: "Dunking is encouraged.", needs: ["digestive biscuits|biscuits"], kcal: 140, protein: 2 },
  { id: "hot-choc",    name: "Hot chocolate",        emoji: "☕", portion: "1 mug, made with milk", tip: "Both hands round the mug. Cosy on purpose.", needs: ["hot chocolate"], kcal: 180, protein: 8 },
  { id: "choc-rice",   name: "Chocolate rice cakes", emoji: "🍘", portion: "2 chocolate rice cakes", tip: "On a plate, not from the packet.", needs: ["chocolate rice cakes"], kcal: 170, protein: 2 },
  { id: "dipped",      name: "Chocolate strawberries", emoji: "🍓", portion: "5 strawberries + 2 squares melted chocolate", tip: "30 seconds in the microwave, dip, done.", needs: ["berries|strawberries", "dark chocolate"], kcal: 140, protein: 2 },
  { id: "lolly",       name: "Ice lolly or sorbet",  emoji: "🍧", portion: "1 lolly, or 2 small scoops in a bowl", tip: "Out of the tub and into a bowl first.", needs: ["ice lollies|sorbet"], kcal: 90, protein: 0 },
  { id: "sweets",      name: "Sweets",               emoji: "🍬", portion: "1 small handful (about 8) in a little dish", tip: "Pick your favourites, put the rest away.", needs: ["sweets"], kcal: 120, protein: 1 },
  { id: "pretzels",    name: "Pretzels",             emoji: "🥨", portion: "1 small bowl (25 g)", tip: "Salty and crunchy — sit down and enjoy.", needs: ["pretzels"], kcal: 95, protein: 3 },
  { id: "cafe",        name: "Café treat",           emoji: "🧋", portion: "1 small sweet drink or 1 small sweet bite — just one", tip: "Sit in if you can. It's a moment, not a mission.", needs: [], kcal: 220, protein: 5 },
];
export const treatById = (id) => SNACK_BOX.find((t) => t.id === id) || null;

export const SNACK_BOX_RULES = [
  "Into a bowl or onto a plate — never from the bag",
  "Sitting down, no screen",
  "Slowly. You're allowed to enjoy it",
];

/** Visual hand portions (per meal). */
export const PORTION_GUIDE = [
  { id: "protein", label: "Protein", hand: "1 palm",          emoji: "✋", tone: "blush",  plate: "¼ plate", amount: "≈ 120–150 g cooked",              eg: "chicken, fish, tofu, mince, Greek yoghurt" },
  { id: "carbs",   label: "Carbs",   hand: "1 cupped fist",   emoji: "✊", tone: "butter", plate: "¼ plate", amount: "≈ 150 g cooked rice · 1 medium potato", eg: "rice, pasta, potatoes, oats, wraps" },
  { id: "veg",     label: "Veg",     hand: "2 cupped hands",  emoji: "🤲", tone: "sage",   plate: "½ plate", amount: "≈ 2 big handfuls",                eg: "any veg or salad — fresh or frozen" },
  { id: "fats",    label: "Fats",    hand: "1 thumb",         emoji: "👍", tone: "peach",  plate: "a drizzle", amount: "≈ 1 tbsp",                      eg: "olive oil, peanut butter, cheese, avocado" },
];
export const PORTION_NOTE = "Hungrier day, gym day or period week? Add another palm of protein or fist of carbs — that's the system working, not breaking.";

/** Hunger & fullness, 1–10. Sweet spot: start eating ~3–4, stop ~6–7. */
export const HUNGER_SCALE = [
  { n: 1,  label: "Starving",          sub: "shaky, dizzy, can't think" },
  { n: 2,  label: "Very hungry",       sub: "irritable, running low" },
  { n: 3,  label: "Hungry",            sub: "tummy rumbling — a great time to eat" },
  { n: 4,  label: "Peckish",           sub: "starting to think about food" },
  { n: 5,  label: "Neutral",           sub: "not hungry, not full" },
  { n: 6,  label: "Satisfied",         sub: "light and content" },
  { n: 7,  label: "Comfortably full",  sub: "a lovely place to stop" },
  { n: 8,  label: "Full",              sub: "a little past comfortable" },
  { n: 9,  label: "Very full",         sub: "uncomfortable, want to lie down" },
  { n: 10, label: "Painfully full",    sub: "stuffed — be extra kind to yourself" },
];
export const HUNGER_SWEET_SPOT = { from: 3, to: 7, line: "Start eating around 3–4, stop around 6–7. No wrong answers — it's just information." };
export const hungerLabel = (n) => HUNGER_SCALE.find((h) => h.n === n) || null;

/** Gentle lines for the top of the Food screen (one per day). */
export const RHYTHM_LINES = [
  "Eat roughly every 3 hours — regular meals keep evening hunger quiet.",
  "Breakfast, lunch, dinner and a snack between each. Boring structure, calm evenings.",
  "Under-eating in the day is what makes evenings loud. Little and often wins.",
  "You don't have to earn food. You just have to keep the rhythm going.",
  "Missed one? The next slot is the next chance. Nothing to make up for.",
];
