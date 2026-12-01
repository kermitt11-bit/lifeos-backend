// Reset — the Failure Recovery System, plus "your room is part of your
// nervous system". Not punishment: "Okay. We are now in Recovery Mode."
//
// Pure data + two tiny engines (no UI). Pathway and room-flow ids are a
// cross-module contract (docs/ARCHITECTURE.md): other screens deep-link to
// #/reset/<pathwayId> and #/reset/room/<flowId>, so never rename them.
//
// Step widgets (rendered inline under the step in views/reset.js):
//   "water"    +1 glass → bumpDay("waterMl", glassMl)
//   "breathe"  inline breathing circle   (step.pattern "box"|"sigh", step.cycles)
//   "timer:N"  N-minute timer that survives locking the phone
//   "note"     one-sentence note saved on the recovery (step.placeholder)
//   "walk"     gentle walk timer + link to Move (step.minutes)
//   "meal"     your next normal meal + egg-free protein/plant ideas, link to Food
//   "room"     link to a room flow (step.flow)
//   "mode"     switch today's mode (step.mode "mvd"|"soft"|"battery")
// Any step may also carry link: {to, label} for a gentle "go there" button.

export { ROOM_FLOWS, ROOM_TIPS, roomFlowFor } from "./reset-room.js";
export { GROUNDING, MEAL_IDEAS, easiestNextStep, next30, nextMealSlot } from "./reset-engine.js";

export const PATHWAYS = [
  {
    id: "binge",
    label: "I binged",
    emoji: "🌊",
    tone: "lavender",
    hint: "Steady the ship",
    win: "Steadied the ship after a binge",
    intro: "This is information, not failure. We're not running punishment protocol — we're running steady-the-ship protocol. Your body is safe, and so are you.",
    steps: [
      { id: "keep-meal", label: "Keep your next meal", sub: "Please don't skip it. Restriction is what sets up the next binge — regular eating is the way out.", est: "" },
      { id: "water", label: "A glass of water, slowly", sub: "Sips, not chugging. Warm water or tea counts too.", est: "2 min", widget: "water" },
      { id: "walk", label: "A gentle 10-minute walk", sub: "Slow pace, fresh air. Just to settle your body and clear your head. Phone optional.", est: "10 min", widget: "walk", minutes: 10 },
      { id: "next-meal", label: "Plan your next normal-sized meal", sub: "Protein + something plant-y, at the usual time. A normal plate — not a smaller one.", est: "2 min", widget: "meal" },
      { id: "before", label: "One sentence: what was happening before?", sub: "Hungry? A feeling? Where you were? The time? Curious, not critical.", est: "1 min", widget: "note", placeholder: "e.g. Hadn't eaten since 11, long day, phone in bed…" },
      { id: "tomorrow", label: "Tomorrow is a normal day", sub: "Normal breakfast, normal meals, Snack Box still on. No making up for it — that's the cycle, and we're stepping out of it.", est: "" },
    ],
    closing: "You just did the hardest part of breaking a binge cycle: you didn't spiral. That's the whole skill.",
    support: "If binges feel frequent or out of your control, you deserve support — Beat (UK eating-disorder charity) helpline 0808 801 0677.",
    suggestMode: "soft",
    tomorrow: [
      "A normal breakfast within an hour or so of waking",
      "Three meals and two snacks in the plan — Snack Box included",
      "Water by your bed tonight",
      "One small tweak from today's note (e.g. lunch before 2pm)",
    ],
  },
  {
    id: "skipped-gym",
    label: "I skipped gym",
    emoji: "👟",
    tone: "sage",
    hint: "Pick the next one",
    win: "Came back after a skipped session",
    intro: "Skipping one session doesn't undo anything. Skipping a week because you skipped once would — so we're not going to do that. We just pick the next one.",
    steps: [
      { id: "next-session", label: "Decide the next session: day + time", sub: "Write it down. That's the real commitment, not today.", est: "1 min", widget: "note", placeholder: "e.g. Thursday 7pm, lazy gym + incline walk" },
      { id: "tiny", label: "Something tiny, right now", sub: "A 5-minute walk, 10 squats, or a stretch on the floor. It keeps the thread unbroken.", est: "5 min", widget: "walk", minutes: 5 },
      { id: "kit", label: "Lay out your kit", sub: "Clothes, trainers, bottle, headphones — by the door or on the chair.", est: "3 min" },
      { id: "friction", label: "Remove one friction", sub: "Pack the bag, set the alarm, plan the route, or pick the workout now.", est: "2 min", link: { to: "move", label: "Pick a workout" } },
    ],
    closing: "The streak was never the point. Coming back is. You just came back.",
    suggestMode: "soft",
    tomorrow: [
      "Kit by the door",
      "Next session in the plan, with a time",
      "A lighter 'lazy gym' version ready in case energy is low",
      "Water bottle filled",
    ],
  },
  {
    id: "room",
    label: "My room exploded",
    emoji: "🧺",
    tone: "peach",
    hint: "Ten minutes, then stop",
    win: "Reset my room after it exploded",
    intro: "Your room is part of your nervous system. We're resetting, not deep cleaning — ten minutes, and then we stop. Mess is not a moral failing.",
    steps: [
      { id: "music", label: "Music or a podcast on", sub: "Something you actually like. This is the fun part.", est: "1 min" },
      { id: "timer", label: "Start a 10-minute timer", sub: "When it rings, you're allowed to stop. Really.", est: "10 min", widget: "timer:10" },
      { id: "rubbish", label: "Rubbish into one bag", sub: "Two minutes. Don't sort, just collect.", est: "2 min" },
      { id: "textiles", label: "Every textile into one pile", sub: "Clothes, towels, blankets. Don't fold yet.", est: "2 min" },
      { id: "surface", label: "Clear ONE surface completely", sub: "Desk, bedside table or a patch of floor. Just one.", est: "3 min" },
      { id: "bed", label: "Make the bed", sub: "The biggest visual win for the least effort.", est: "2 min" },
      { id: "notice", label: "Stop and notice", sub: "It already feels different. Sit on that made bed for a minute.", est: "1 min" },
    ],
    closing: "Look at that. A calmer room is a calmer you — and you did it in ten minutes.",
    suggestMode: "soft",
    tomorrow: [
      "A two-minute 'landing zone' tidy before bed",
      "Laundry pile → one wash",
      "Window open first thing",
      "Keep that one surface clear — that's the only rule",
    ],
  },
  {
    id: "ugly",
    label: "I feel ugly",
    emoji: "🪞",
    tone: "blush",
    hint: "Basics before beliefs",
    win: "Was kind to the person in the mirror",
    intro: "This is almost never about your face. It's usually sleep, hormones, lighting, hunger or a comparison loop. Let's check the basics before we believe the thought.",
    steps: [
      { id: "basics", label: "Basics check", sub: "When did you last eat? Drink water? Sleep? Step outside? Start with a glass of water.", est: "1 min", widget: "water" },
      { id: "apps", label: "Close social apps", sub: "For the next two hours, at least. Comparison is a filter, not a mirror.", est: "30 sec" },
      { id: "face", label: "Cold water on your face", sub: "Then moisturiser and lip balm. Small care, big signal.", est: "2 min" },
      { id: "curls", label: "Refresh your curls", sub: "A little water or leave-in, scrunch, and leave them be.", est: "3 min" },
      { id: "clothes", label: "Clean clothes that fit", sub: "Even if you're not going anywhere. Soft and comfy absolutely counts.", est: "3 min" },
      { id: "daylight", label: "Find daylight", sub: "Stand by a window or step outside. Daylight changes how you see yourself — literally.", est: "2 min" },
      { id: "body", label: "One thing your body did today", sub: "Carried you, hugged someone, digested lunch, breathed all day.", est: "1 min", widget: "note", placeholder: "Today my body…" },
    ],
    closing: "You don't have to love how you look today. You just have to be kind to the person in the mirror — and you were.",
    suggestMode: "soft",
    tomorrow: [
      "An outfit laid out that you feel good in",
      "Curl routine planned around wash day",
      "Morning daylight before your phone",
      "Mute one account that makes you feel worse",
    ],
  },
  {
    id: "exhausted",
    label: "I'm exhausted",
    emoji: "🪫",
    tone: "sky",
    hint: "The smallest version of today",
    win: "Rested instead of pushing",
    intro: "Exhaustion is a signal, not a character flaw. We're switching to the smallest version of today — on purpose, not as a failure.",
    steps: [
      { id: "mvd", label: "Switch today to Minimum Viable Day", sub: "Five tiny things. That's a full day today.", est: "10 sec", widget: "mode", mode: "mvd" },
      { id: "cancel", label: "Cancel what's optional", sub: "No new commitments. A kind \"can we move this?\" text is plenty.", est: "2 min" },
      { id: "protein", label: "Eat something easy with protein", sub: "Ready meals, toast with peanut butter, yoghurt, leftovers — easy counts.", est: "5 min", widget: "meal" },
      { id: "water", label: "A glass of water", sub: "Tiredness and thirst feel surprisingly alike.", est: "1 min", widget: "water" },
      { id: "horizontal", label: "10 minutes horizontal", sub: "Lie down, eyes closed. Not scrolling.", est: "10 min", widget: "timer:10" },
      { id: "bedtime", label: "Decide bedtime now", sub: "Phone charging across the room. An earlier night is a gift to tomorrow-you.", est: "1 min" },
    ],
    closing: "Rest is part of the plan, not a break from it.",
    suggestMode: "mvd",
    tomorrow: [
      "Bedtime alarm set",
      "An easy breakfast ready to grab",
      "Only one priority in tomorrow's plan",
      "Movement = a short walk, nothing more",
    ],
  },
  {
    id: "wasted-day",
    label: "I wasted the day",
    emoji: "🕰",
    tone: "butter",
    hint: "Salvage the last hours",
    win: "Salvaged the day",
    intro: "A day isn't wasted while you're still in it. We're not catching up — we're salvaging the last few hours, gently. Rest you didn't enjoy still counted as rest.",
    steps: [
      { id: "clock", label: "Look at the clock", sub: "How many hours until bed? That's your window — and it's enough.", est: "10 sec" },
      { id: "eat", label: "Eat something normal", sub: "Low fuel makes everything feel pointless. Have a proper meal or snack first.", est: "10 min", widget: "meal" },
      { id: "one-thing", label: "Pick ONE thing that makes tomorrow easier", sub: "Shower, lay out clothes, prep food, clear the desk. Just one.", est: "1 min", widget: "note", placeholder: "The one thing: …" },
      { id: "do-it", label: "Do that one thing", sub: "Set a timer if it helps. Stop when it's done.", est: "10 min", widget: "timer:10" },
      { id: "wind-down", label: "Start the wind-down", sub: "Lamps on, big light off, no new tasks, phone out of reach 30 minutes before bed.", est: "5 min", widget: "room", flow: "night" },
    ],
    closing: "You turned 'wasted' into 'rested and reset'. That isn't nothing — that's the whole skill.",
    suggestMode: "battery",
    tomorrow: [
      "Wake-up time decided",
      "First tiny task chosen (under 5 minutes)",
      "Breakfast decided",
      "Curtains open as soon as you're up",
    ],
  },
  {
    id: "overwhelmed",
    label: "I'm overwhelmed",
    emoji: "🌫",
    tone: "lavender",
    hint: "Shrink it to one thing",
    win: "Shrank the overwhelm to one thing",
    intro: "Too much in your head isn't a to-do problem, it's a capacity problem. We're shrinking the world down to one thing.",
    steps: [
      { id: "breathe", label: "Two slow breaths first", sub: "Breathe in for 4, hold, out for 4. Let your shoulders drop.", est: "1 min", widget: "breathe", pattern: "box", cycles: 2 },
      { id: "dump", label: "Brain dump", sub: "Everything looping in your head, out of it. Don't organise — just empty.", est: "3 min", widget: "note", placeholder: "Everything on my mind…" },
      { id: "one", label: "Circle ONE thing", sub: "The one with the smallest first step — not the most important one.", est: "1 min" },
      { id: "focus", label: "25 minutes on just that", sub: "Everything else is parked, not forgotten.", est: "25 min", widget: "timer:25" },
      { id: "water", label: "Water and a stretch", sub: "Stand up, reach up, sip.", est: "1 min", widget: "water" },
      { id: "notice", label: "Stop and notice", sub: "You moved. The pile is smaller than it felt.", est: "30 sec" },
    ],
    closing: "Overwhelm shrinks when you move. You moved.",
    suggestMode: "battery",
    tomorrow: [
      "Only three things on tomorrow's list (the rest is 'later')",
      "First task decided tonight",
      "Desk cleared",
      "One protected 25-minute block",
    ],
  },
  {
    id: "anxious",
    label: "I'm anxious",
    emoji: "🫧",
    tone: "sky",
    hint: "Tell your body it's safe",
    win: "Calmed my nervous system",
    intro: "Your nervous system is buzzing — it's trying to protect you. Nothing is wrong with you. We're going to show your body, gently, that it's safe to come down.",
    steps: [
      { id: "sigh", label: "Physiological sigh × 3", sub: "Two breaths in through your nose, one long breath out through your mouth.", est: "1 min", widget: "breathe", pattern: "sigh", cycles: 3 },
      { id: "senses", label: "5-4-3-2-1", sub: "5 things you see, 4 you can touch, 3 you hear, 2 you smell, 1 you taste.", est: "3 min", link: { to: "reset/ground", label: "Walk me through it" } },
      { id: "feet", label: "Feet flat on the floor", sub: "Press down. Notice the floor holding you. Shoulders away from your ears.", est: "30 sec" },
      { id: "cold", label: "Cold water on your wrists", sub: "Or hold something cold. It's a fast reset for your body.", est: "30 sec" },
      { id: "warm", label: "Something warm to sip", sub: "Tea, warm water, hot chocolate. Hold the mug with both hands.", est: "5 min", widget: "water" },
      { id: "text", label: "Text a friend", sub: "Not to explain — just \"thinking of you\". Connection calms.", est: "1 min" },
    ],
    closing: "The feeling rose, and you rode it out. It always passes — and now your body remembers that it does.",
    suggestMode: "soft",
    tomorrow: [
      "Water before coffee",
      "A walk outside in the morning",
      "Tonight's worries written down, so they're not in bed with you",
      "One calm thing planned (a hobby, a bath, a call)",
    ],
  },
  {
    id: "low",
    label: "I feel low",
    emoji: "🌧",
    tone: "blush",
    hint: "One small kindness",
    win: "Looked after myself on a low day",
    intro: "Low days happen, and they pass. Nothing needs fixing right now — we're just looking after you, one small kindness at a time.",
    steps: [
      { id: "window", label: "Open a window or the curtains", sub: "Light and air. That's the whole step.", est: "30 sec" },
      { id: "water", label: "A glass of water", sub: "Small and kind.", est: "1 min", widget: "water" },
      { id: "eat", label: "Something comforting and nourishing", sub: "Warm, with some protein — toast, soup, yoghurt, leftovers.", est: "10 min", widget: "meal" },
      { id: "wash", label: "Warm shower or wash your face", sub: "Then comfy, clean clothes. You're allowed to get back into bed after.", est: "10 min" },
      { id: "message", label: "Send one message", sub: "To anyone. \"Hey\" counts. You don't have to explain.", est: "1 min" },
      { id: "gentle", label: "Five minutes of something gentle you like", sub: "A song, a few pages, a little crochet. No pressure to enjoy it.", est: "5 min", link: { to: "joy", label: "Open Joy" } },
      { id: "true", label: "One true sentence", sub: "How you actually feel. Nothing to fix, just to notice.", est: "1 min", widget: "note", placeholder: "Right now I feel…" },
    ],
    closing: "You looked after yourself on a hard day. That isn't small — it's everything.",
    support: "If you ever feel unsafe, Samaritans are free, any time: 116 123.",
    suggestMode: "mvd",
    tomorrow: [
      "Curtains open first thing",
      "A plan to see or call one person",
      "An easy breakfast ready",
      "One small joy in the plan",
    ],
  },
  {
    id: "period",
    label: "I'm on my period",
    emoji: "🩸",
    tone: "peach",
    hint: "Soften, don't push",
    win: "Softened for my period",
    intro: "Your body is doing a lot right now. Lower energy and bigger appetite are normal and fine. Today is for softening, not pushing.",
    steps: [
      { id: "heat", label: "Heat on", sub: "Hot-water bottle or heat pad on your tummy or lower back.", est: "1 min" },
      { id: "water", label: "Water or warm tea", sub: "Peppermint or ginger can be lovely right now.", est: "2 min", widget: "water" },
      { id: "iron", label: "An iron-rich snack", sub: "Dried apricots and a handful of nuts, houmous with pitta, fortified cereal — or a mince dinner later.", est: "5 min", widget: "meal" },
      { id: "stretch", label: "Gentle stretch", sub: "Child's pose, knees to chest, slow cat-cow. Five minutes.", est: "5 min", link: { to: "move", label: "Gentle movement" } },
      { id: "soften", label: "Permission to soften", sub: "Switch today to a Soft Day. Lower the bar, keep the rhythm.", est: "10 sec", widget: "mode", mode: "soft" },
      { id: "cosy", label: "Comfy layers and an earlier night", sub: "Soft clothes, a blanket, bed a little earlier than usual.", est: "" },
    ],
    closing: "Softening isn't falling behind. It's working with your body instead of against it.",
    suggestMode: "soft",
    tomorrow: [
      "Hot-water bottle or heat pad ready",
      "Painkillers and supplies where you can reach them",
      "Lighter movement planned (a walk or a stretch)",
      "An iron-rich dinner in the plan",
    ],
  },
];

export const PATHWAY_IDS = PATHWAYS.map((p) => p.id);
export const pathwayFor = (id) => PATHWAYS.find((p) => p.id === id) || null;
