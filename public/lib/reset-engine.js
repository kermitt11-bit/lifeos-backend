// Reset engines: "when the user is overwhelmed or off track, simplify the day
// and provide the easiest next step". Pure functions + grounding data, no UI.
// Re-exported from lib/reset-data.js.

import { MEAL_SLOTS } from "./profile.js";
import { hhmmToMinutes } from "./utils.js";

/** Breathing patterns + 5-4-3-2-1. `size` is the circle's scale at the end of a phase. */
export const GROUNDING = {
  box: {
    id: "box", label: "Box breathing", short: "Box 4·4·4·4", sub: "In 4 · hold 4 · out 4 · hold 4",
    why: "Even, square breathing tells your nervous system there's no emergency.",
    cycles: 4,
    phases: [
      { id: "in", label: "Breathe in", secs: 4, size: 1 },
      { id: "hold-in", label: "Hold", secs: 4, size: 1 },
      { id: "out", label: "Breathe out", secs: 4, size: 0.52 },
      { id: "hold-out", label: "Hold", secs: 4, size: 0.52 },
    ],
  },
  sigh: {
    id: "sigh", label: "Physiological sigh", short: "Sigh", sub: "In · top-up · long out",
    why: "The fastest way to calm down in real time: a double breath in through the nose, then a long, slow breath out.",
    cycles: 3,
    phases: [
      { id: "in", label: "Breathe in through your nose", secs: 3, size: 0.88 },
      { id: "top", label: "Little top-up breath", secs: 1, size: 1 },
      { id: "out", label: "Long breath out", secs: 6, size: 0.52 },
      { id: "rest", label: "Rest", secs: 2, size: 0.52 },
    ],
  },
  senses: [
    { n: 5, sense: "see", label: "things you can see", emoji: "👀", hint: "A colour, a shape, something tiny you hadn't noticed." },
    { n: 4, sense: "touch", label: "things you can touch", emoji: "🤲", hint: "Your sleeve, the floor under your feet, something cool." },
    { n: 3, sense: "hear", label: "things you can hear", emoji: "👂", hint: "Near and far — traffic, your breath, the fridge humming." },
    { n: 2, sense: "smell", label: "things you can smell", emoji: "🌿", hint: "Or two smells you love, if the room smells of nothing." },
    { n: 1, sense: "taste", label: "thing you can taste", emoji: "💧", hint: "A sip of water, tea, toothpaste — or just notice your mouth." },
  ],
  feet: "Feet flat on the floor. You're here, and you're okay.",
};

/** Egg-free, normal-sized, protein + plant ideas (approved categories only). */
export const MEAL_IDEAS = {
  breakfast: [
    "Greek yoghurt, berries + granola",
    "Overnight oats with milk + a banana",
    "Peanut butter on toast + a glass of milk",
    "Smoothie: banana, oats, milk + yoghurt",
  ],
  meal: [
    "Chicken, rice + a big handful of salad",
    "Tuna pasta with sweetcorn + spinach",
    "Turkey mince wrap with peppers + yoghurt dip",
    "Salmon, potatoes + green beans",
    "Chickpea curry with rice + spinach",
    "Leftovers + extra veg on the side",
  ],
  snack: [
    "Greek yoghurt + berries",
    "Apple + a spoon of peanut butter",
    "Cheese, crackers + cucumber",
    "Houmous, pitta + carrot sticks",
  ],
};

const minsOf = (d) => d.getHours() * 60 + d.getMinutes();

/**
 * The next regular eating moment (Snack Box excluded — it stays on, it's just
 * not the "next normal meal"). After the last slot it's breakfast tomorrow.
 */
export function nextMealSlot(now = new Date()) {
  const m = minsOf(now);
  const slots = MEAL_SLOTS.filter((s) => s.kind !== "treat");
  const slot = slots.find((s) => hhmmToMinutes(s.time) >= m - 30);
  const pick = slot || slots[0];
  const kind = pick.id === "breakfast" ? "breakfast" : pick.kind === "snack" ? "snack" : "meal";
  return { slot: pick, tomorrow: !slot, ideas: MEAL_IDEAS[kind] };
}

/** Is it roughly a main-meal time (within -45..+75 min of breakfast/lunch/dinner)? */
function mealTime(now) {
  const m = minsOf(now);
  return MEAL_SLOTS.find((s) => s.kind === "meal" && m >= hhmmToMinutes(s.time) - 45 && m <= hhmmToMinutes(s.time) + 75) || null;
}

const STEP = {
  night:   { id: "night", emoji: "🌙", title: "Lamp on, big light off, phone across the room.", sub: "Then into bed with a glass of water. Nothing else is needed tonight.", est: "3 min", to: "reset/room/night", cta: "Night lighting" },
  lie:     { id: "lie-down", emoji: "🛏", title: "Lie down for 10 minutes, eyes closed.", sub: "Not scrolling — resting on purpose. That's the whole step.", est: "10 min", to: "reset/exhausted", cta: "Exhausted path" },
  sigh:    { id: "sigh", emoji: "🫧", title: "Three long sighs: two breaths in, one slow breath out.", sub: "Your body calms before your mind does. Let it go first.", est: "1 min", to: "reset/breathe", query: { p: "sigh" }, cta: "Breathe with me" },
  window:  { id: "window", emoji: "🪟", title: "Open the curtains and drink a glass of water.", sub: "Light, air, water. Small and kind.", est: "2 min", action: "water", to: "reset/low", cta: "Low-day path" },
  fog:     { id: "cold-face", emoji: "💦", title: "Cold water on your face, then two minutes by a window.", sub: "A quick reset for a foggy head.", est: "3 min", to: "reset/ground", cta: "Ground me" },
  water:   { id: "water", emoji: "💧", title: "Drink one glass of water, slowly.", sub: "That's it. That's the whole step.", est: "1 min", action: "water" },
  surface: { id: "surface", emoji: "🕯", title: "Clear one surface. Just one.", sub: "Desk, bedside table or the chair. Two minutes changes the whole room.", est: "3 min", to: "reset/room/reset-10", cta: "10-minute reset" },
  breathe: { id: "breathe", emoji: "🌬", title: "Four slow box breaths.", sub: "In 4, hold 4, out 4, hold 4. Shoulders down.", est: "1 min", to: "reset/breathe", cta: "Breathe with me" },
  outside: { id: "outside", emoji: "🌿", title: "Step outside for five minutes.", sub: "No destination. Just air, sky and your feet on the ground.", est: "5 min", to: "move", cta: "Open Move" },
  dump:    { id: "dump", emoji: "📝", title: "Write down the one thing bothering you most.", sub: "Out of your head, onto paper. You don't have to solve it yet.", est: "2 min", to: "reset/overwhelmed", cta: "Overwhelm path" },
};

/**
 * One tiny step + where to go. Ranked by context; `skip` walks to the next
 * idea ("something else"). Returns {…step, because:[…], index, total}.
 */
export function easiestNextStep({ hour = new Date().getHours(), energy, mood, waterMl = 0, waterTarget = 2000, ateRecently = false, skip = 0, now } = {}) {
  const at = now || (() => { const d = new Date(); d.setHours(hour, 30, 0, 0); return d; })();
  const night = hour >= 22 || hour < 5;
  const meal = mealTime(at);
  const because = [];
  const list = [];

  if (night) { list.push(STEP.night); because.push("it's late"); }
  if (energy === "depleted") { list.push(STEP.lie); because.push("you're running on empty"); }
  if (mood === "anxious") { list.push(STEP.sigh); because.push("you're feeling anxious"); }
  if (mood === "low") { list.push(STEP.window); because.push("you're feeling low"); }
  if (mood === "foggy") { list.push(STEP.fog); because.push("your head feels foggy"); }
  if (meal && !ateRecently && !night) {
    list.push({ id: "eat", emoji: "🍽", title: `Eat something normal — it's ${meal.label.toLowerCase()} time.`, sub: "Protein + something plant-y. Fuel first; everything feels harder hungry.", est: "15 min", to: "food", cta: "Open Food" });
    because.push(`it's around ${meal.label.toLowerCase()}`);
  }
  if (waterMl < waterTarget / 2) list.push(STEP.water);
  if (energy === "low") list.push(STEP.outside);
  list.push(STEP.surface, STEP.breathe, STEP.water, STEP.outside, STEP.dump);

  const seen = new Set();
  const ranked = list.filter((s) => (seen.has(s.id) ? false : seen.add(s.id)));
  const i = ((skip % ranked.length) + ranked.length) % ranked.length;
  return { ...ranked[i], because: i === 0 ? because : [], index: i, total: ranked.length };
}

/**
 * A 3-step "next 30 minutes" path for today: body → one small thing → anchor.
 * day = today's day record. Step ids are stable so ticks can be remembered.
 */
export function next30(day = {}, { now = new Date(), ateRecently = false } = {}) {
  const hour = now.getHours();
  const night = hour >= 21 || hour < 5;
  const water = Number(day.waterMl) || 0;
  const { energy, mood } = day;
  const tired = energy === "depleted" || energy === "low";
  const steps = [];

  if (mood === "anxious") steps.push({ id: "sigh", when: "Now", mins: 2, emoji: "🫧", label: "Three long sighs", sub: "Two breaths in through your nose, one slow breath out.", to: "reset/breathe", query: { p: "sigh" } });
  else if (water < 1000) steps.push({ id: "water", when: "Now", mins: 2, emoji: "💧", label: "A glass of water + one slow breath", sub: "Sip it slowly. Let your shoulders drop.", action: "water" });
  else steps.push({ id: "breath", when: "Now", mins: 2, emoji: "🌬", label: "Three slow breaths by a window", sub: "Look at the sky for a moment. Nothing to do yet.", to: "reset/breathe" });

  if (night) steps.push({ id: "night-light", when: "Next", mins: 10, emoji: "🌙", label: "Night lighting, phone across the room", sub: "Lamps on, big light off. Bed is the next stop.", to: "reset/room/night" });
  else if (mealTime(now) && !ateRecently) steps.push({ id: "eat", when: "Next", mins: 15, emoji: "🍽", label: "Eat something normal with protein", sub: "Fuel first — everything feels harder hungry.", to: "food" });
  else if (energy === "depleted") steps.push({ id: "rest", when: "Next", mins: 10, emoji: "🛏", label: "10 minutes horizontal, eyes closed", sub: "Rest on purpose. Not scrolling.", to: "reset/exhausted" });
  else steps.push({ id: "surface", when: "Next", mins: 10, emoji: "🕯", label: "Reset one surface", sub: "Ten minutes, then you stop. Music on.", to: "reset/room/reset-10" });

  if (hour >= 19 || hour < 5) steps.push({ id: "tomorrow", when: "Then", mins: 10, emoji: "🧺", label: "Tomorrow prep: clothes out, water by the bed", sub: "One kindness for tomorrow-you.", to: "plan" });
  else if (mood === "low" || tired) steps.push({ id: "joy", when: "Then", mins: 10, emoji: "🎨", label: "Five minutes of something you like", sub: "A song, a few pages, a few rows of crochet.", to: "joy" });
  else steps.push({ id: "walk", when: "Then", mins: 10, emoji: "🌿", label: "A 10-minute walk or stretch", sub: "Easy pace. Fresh air if you can.", to: "move" });

  return steps;
}
