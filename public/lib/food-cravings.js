// "What to eat when craving" — tap-through decision flows.
// Principles: honour real hunger, protein first, water + a 10-minute pause,
// portion into a bowl (never from the bag), sit down, no screen, and
// "you haven't ruined anything". Treats are allowed — they live in the Snack Box.
//
// Step shape: { id, title, body, timer? (minutes), rescue? (show the 2-minute
// option for the current slot), treat? (SNACK_BOX id), link? {label, to},
// options? [{label, to}] ("end" finishes), end? }
// No options → "Next" goes to the following step (or finishes after the last).

export const CRAVING_TREES = [
  {
    id: "sweet", title: "Sweet craving", emoji: "🍓", tone: "blush",
    blurb: "Chocolate, biscuits, something sugary",
    intro: "Sweet cravings often mean low energy or a long gap since eating. Let's check — sweet is allowed either way.",
    steps: [
      { id: "when", title: "When did you last eat?", body: "Be honest, not perfect.",
        options: [{ label: "Within the last 2 hours", to: "pause" }, { label: "3 or more hours ago", to: "real" }] },
      { id: "real", title: "That's real hunger asking for fuel", body: "Have your next planned meal or snack now, with protein in it. Sweet things land softer after a proper bite.", rescue: true,
        options: [{ label: "I'll eat properly first", to: "end" }, { label: "I still want something sweet", to: "protein" }] },
      { id: "pause", title: "Glass of water + a 10-minute pause", body: "Not a test. Just a pause so you get to choose, instead of autopilot choosing for you.", timer: 10,
        options: [{ label: "It's softer now", to: "end" }, { label: "Still want something sweet", to: "protein" }] },
      { id: "protein", title: "Sweet, with protein", body: "Greek yoghurt with berries and a drizzle of honey, or a banana with a thumb of peanut butter. In a bowl, sitting down.",
        options: [{ label: "That hit the spot", to: "end" }, { label: "I want the real thing", to: "treat" }] },
      { id: "treat", title: "Then have it — properly", body: "A Snack Box portion, on a plate, sitting down, no screen. Taste it. You're allowed.", treat: "choc", end: true },
    ],
  },
  {
    id: "salty", title: "Salty craving", emoji: "🥨", tone: "butter",
    blurb: "Crisps, something savoury",
    intro: "Salty cravings can be thirst, tiredness, or simply fancying something savoury. All valid.",
    steps: [
      { id: "water", title: "Big glass of water first", body: "Thirst very often shows up as a salty craving. Drink it slowly, then check in." },
      { id: "due", title: "Are you due a meal or snack?", body: "Look at the clock and your rhythm.",
        options: [{ label: "Yes, it's been a while", to: "savoury" }, { label: "No, I ate recently", to: "savoury" }] },
      { id: "savoury", title: "Savoury and satisfying", body: "Salted edamame, cottage cheese on rice cakes with black pepper, tuna rice cakes, or hummus with veg sticks.",
        options: [{ label: "Sorted", to: "end" }, { label: "Still want crisps", to: "treat" }] },
      { id: "treat", title: "Crisps — the bowl way", body: "One mini bag tipped into a bowl. Bag goes back in the cupboard. Sit down, no scrolling.", treat: "crisps", end: true },
    ],
  },
  {
    id: "crunchy", title: "Crunchy craving", emoji: "🥕", tone: "peach",
    blurb: "Need something to bite into",
    intro: "Crunch is often stress looking for an outlet — your jaw wants something to do.",
    steps: [
      { id: "jaw", title: "Drop your shoulders, unclench your jaw", body: "Three slow breaths: in for 4, out for 6. Notice where you were holding it." },
      { id: "crunch", title: "Crunch with substance", body: "Apple slices with peanut butter, cucumber + peppers with hummus, rice cakes, or salted edamame.",
        options: [{ label: "That worked", to: "end" }, { label: "I want something more", to: "treat" }] },
      { id: "treat", title: "Popcorn, portioned", body: "One small bowl — loads of crunch per bite. Sit down and enjoy every handful.", treat: "popcorn", end: true },
    ],
  },
  {
    id: "emotional", title: "Feeling a lot", emoji: "🫧", tone: "lavender",
    blurb: "Stressed, sad, lonely, wound up",
    intro: "Food can be comfort — that's human, not a flaw. Let's find out what you actually need.",
    steps: [
      { id: "name", title: "Name it in one word", body: "Naming a feeling turns the volume down a little.",
        options: [{ label: "Stressed", to: "breathe" }, { label: "Sad", to: "breathe" }, { label: "Lonely", to: "breathe" }, { label: "Anxious", to: "breathe" }, { label: "Overwhelmed", to: "breathe" }, { label: "Something else", to: "breathe" }] },
      { id: "breathe", title: "Hand on your chest, four slow breaths", body: "In for 4, out for 6. You're safe right now. This feeling is a wave — it peaks and passes." },
      { id: "need", title: "What would actually help?", body: "All three are okay answers.",
        options: [{ label: "Food — I'm genuinely hungry", to: "food" }, { label: "Comfort — warmth, rest, a person", to: "comfort" }, { label: "To not feel this for a bit", to: "feel" }] },
      { id: "food", title: "Warm + nourishing", body: "Something cosy with protein: porridge with peanut butter, beans on toast, or a jacket potato. Sit down and eat slowly.", rescue: true, end: true },
      { id: "comfort", title: "Comfort that isn't food", body: "Hot shower, blanket + a comfort show, text someone you love, a hot drink in your favourite mug.", link: { label: "Try a calming reset", to: "reset/anxious" }, end: true },
      { id: "feel", title: "That's okay to want", body: "If you do eat, choose it on purpose: a Snack Box portion, in a bowl, sitting down. Then a 10-minute walk or a call. You haven't ruined anything.", treat: "choc", end: true },
    ],
  },
  {
    id: "bored", title: "Bored or restless", emoji: "🥱", tone: "sky",
    blurb: "Not hungry exactly, just… want something",
    intro: "Boredom-hunger is real — your brain wants stimulation, not necessarily food.",
    steps: [
      { id: "apple", title: "Would you eat an apple right now?", body: "If yes, it's probably real hunger. If you'd only want something specific, it's probably your brain asking for a change.",
        options: [{ label: "Yes, honestly", to: "real" }, { label: "No, I want something specific", to: "switch" }] },
      { id: "real", title: "Then it's snack time — on purpose", body: "Have your next snack now: protein + something fresh. Plate it, sit down.", rescue: true, end: true },
      { id: "switch", title: "Change the channel for 10 minutes", body: "Pick one: 5 minutes of a hobby, a short walk, tidy one surface, a shower, or message a friend.", timer: 10, link: { label: "Open a hobby", to: "joy" },
        options: [{ label: "The craving passed", to: "end" }, { label: "Still want something", to: "planned" }] },
      { id: "planned", title: "Then have a planned snack", body: "Pick from your rhythm or the Snack Box — in a bowl, sitting down. Fully allowed.", treat: "popcorn", end: true },
    ],
  },
  {
    id: "already-ate", title: "I'm hungry but I already ate", emoji: "🍽", tone: "sage",
    blurb: "Still hungry after a meal",
    intro: "Hunger after eating is information, not failure. Let's work out which kind it is.",
    steps: [
      { id: "since", title: "How long since you ate?", body: "Roughly is fine.",
        options: [{ label: "Under an hour", to: "wait" }, { label: "1–3 hours", to: "size" }, { label: "3+ hours", to: "real" }] },
      { id: "wait", title: "Give your body 20 minutes", body: "Fullness signals take about 20 minutes to arrive. Have water or a hot drink, then check again.", timer: 10,
        options: [{ label: "Still hungry", to: "size" }, { label: "I'm okay now", to: "end" }] },
      { id: "size", title: "Was the meal big enough?", body: "If it was small or light on protein, being hungry again makes complete sense.",
        options: [{ label: "It was light / little protein", to: "topup" }, { label: "It was a proper meal", to: "other" }] },
      { id: "topup", title: "Top up with protein", body: "150 g Greek yoghurt, cottage cheese on a rice cake, salted edamame or a tuna rice cake. That's not 'extra' — that's finishing your meal.", end: true },
      { id: "other", title: "Check the other hungers", body: "Tired? Thirsty? Stressed? Bored? Name which one. If it's still a yes after a drink and 10 minutes, have a small protein snack — no drama.", timer: 10, end: true },
      { id: "real", title: "That's real hunger — eat", body: "Three hours is a normal gap. Have your next snack or meal now; regular eating is what keeps evenings calm.", rescue: true, end: true },
    ],
  },
  {
    id: "cafe", title: "Starbucks / Costa", emoji: "☕", tone: "peach",
    blurb: "Coffee shop strategy",
    intro: "Coffee shops are designed for impulse. Decide before you queue and it's easy.",
    steps: [
      { id: "why", title: "Why are you here?", body: "No wrong answer.",
        options: [{ label: "Just a drink", to: "drink" }, { label: "I'm actually hungry", to: "food" }, { label: "It's a treat moment", to: "treat" }] },
      { id: "drink", title: "Your default drink", body: "Latte, flat white or cappuccino — the milk brings protein. Iced latte in summer. Want it sweet? A mocha or one syrup is lovely; let it be today's Snack Box.", end: true },
      { id: "food", title: "A protein-led pick", body: "Porridge made with milk + a banana, or a toastie (cheese, ham or chicken) with a latte. Protein + carbs = actually full. Glance at labels for your no-go ingredients.", end: true },
      { id: "treat", title: "Make it one lovely thing", body: "Pick ONE: a sweet drink or a small sweet bite — not both. Sit in, no rush, enjoy it. It counts as today's Snack Box.", treat: "cafe", end: true },
    ],
  },
  {
    id: "work", title: "Work snack structure", emoji: "💼", tone: "sky",
    blurb: "Desk grazing, 4pm slump",
    intro: "Desks make it easy to graze or forget to eat — both lead to the 4pm crash. A little structure fixes it.",
    steps: [
      { id: "pack", title: "Pack two snacks", body: "One protein (Greek yoghurt pot, cheese, edamame, tuna rice cakes, nuts) + one fruit or crunch (apple, banana, rice cakes, veg sticks)." },
      { id: "times", title: "Fixed times, not feelings", body: "Around 11:00 and 16:30 — the same as your rhythm here. A phone reminder helps." },
      { id: "water", title: "Water bottle in sight", body: "Refill it at lunch. At a desk, thirst feels exactly like hunger." },
      { id: "lunch", title: "Lunch away from the screen", body: "Even 10 minutes. Eating while working means your brain misses the meal and asks again at 3pm." },
      { id: "cake", title: "Office cake or biscuits?", body: "Totally fine. Take one portion to your desk on a plate — that's today's Snack Box.", treat: "biscuits", end: true },
    ],
  },
  {
    id: "late-night", title: "Late-night hunger", emoji: "🌙", tone: "lavender",
    blurb: "Kitchen calling after 9pm",
    intro: "Night hunger usually means the day was under-fuelled — or you're tired. Both deserve kindness.",
    steps: [
      { id: "dinner", title: "Did you have dinner and your snack?", body: "Proper portions, not just picking.",
        options: [{ label: "Not really", to: "eat" }, { label: "Yes, I did", to: "tired" }] },
      { id: "eat", title: "Then eat — something simple", body: "Toast with peanut butter, a bowl of porridge, or Greek yoghurt + banana. Real food now prevents a 1am raid.", rescue: true, end: true },
      { id: "tired", title: "Tired or hungry?", body: "After 21:00, tiredness often feels like hunger. Brush your teeth (a lovely 'kitchen closed' signal), herbal tea, lights down.",
        options: [{ label: "Still genuinely hungry", to: "small" }, { label: "Okay, heading to bed", to: "end" }] },
      { id: "small", title: "A small, calm snack", body: "Warm milk or a hot chocolate made with milk, or a banana with a thumb of peanut butter. Sitting down, then lights down.", end: true },
    ],
  },
];

export const cravingTree = (id) => CRAVING_TREES.find((t) => t.id === id) || null;

/** Lines that close every flow. */
export const CRAVING_CLOSERS = [
  "You haven't ruined anything. The next meal is just the next meal.",
  "Whatever you chose, you chose it on purpose. That's the whole skill.",
  "One moment changes nothing. Your rhythm is still right here.",
];
