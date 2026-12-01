// Environment as regulation: "your room is part of your nervous system".
// Room flows (ids are a cross-module contract: reset-10, desk, night, rescue)
// and dopamine-safe organisation tips. Re-exported from lib/reset-data.js.

export const ROOM_FLOWS = [
  {
    id: "reset-10",
    title: "Reset the room in 10 mins",
    short: "10-minute reset",
    emoji: "🕯",
    tone: "peach",
    minutes: 10,
    intro: "Not a deep clean — a reset. Start the timer, follow the steps, and when it rings you stop. Done beats perfect.",
    steps: [
      { id: "music", label: "Music on", sub: "A playlist you love, or a comfort podcast.", est: "30 sec" },
      { id: "rubbish", label: "Rubbish bag, two minutes", sub: "Wrappers, receipts, empties. Don't sort, just collect.", est: "2 min" },
      { id: "textiles", label: "Textiles into one pile", sub: "Clothes, towels, blankets. Folding is a different day.", est: "2 min" },
      { id: "surface", label: "Clear ONE surface", sub: "Desk, bedside table or the chair. Fully clear, just that one.", est: "3 min" },
      { id: "bed", label: "Make the bed", sub: "Pull the duvet up, plump the pillows. Instant calm.", est: "2 min" },
      { id: "notice", label: "Stop and notice", sub: "Look around. It already feels different. That's your nervous system thanking you.", est: "30 sec" },
    ],
    done: "Ten minutes, and your room feels like yours again.",
  },
  {
    id: "desk",
    title: "Desk setup for focus",
    short: "Focus desk",
    emoji: "🖥",
    tone: "sage",
    minutes: 10,
    intro: "A desk that asks nothing of you. Clear the noise so the one task can be the only thing in front of you.",
    steps: [
      { id: "clear", label: "Everything off", sub: "Move it all to the bed or a basket for a moment.", est: "2 min" },
      { id: "wipe", label: "Quick wipe", sub: "One cloth, one pass. Clean surfaces feel like a fresh start.", est: "1 min" },
      { id: "today", label: "Only today's things back", sub: "Laptop, notebook, one pen, charger. Everything else lives in the basket.", est: "2 min" },
      { id: "light", label: "Light from the side", sub: "Lamp on, or desk turned towards the window.", est: "1 min" },
      { id: "water", label: "Water within reach", sub: "A full glass or bottle on the desk.", est: "1 min" },
      { id: "phone", label: "Phone out of reach", sub: "In a drawer, another room, or face-down across the room.", est: "30 sec" },
      { id: "joy", label: "One thing that makes you smile", sub: "A plant, a candle, a photo, a little ceramic. Just one.", est: "30 sec" },
      { id: "one-task", label: "Write the ONE task on a sticky note", sub: "Stick it where your eyes land. That's the whole plan.", est: "1 min" },
    ],
    done: "Your desk is ready for one calm, focused block.",
  },
  {
    id: "night",
    title: "Night routine lighting",
    short: "Night lighting",
    emoji: "🌙",
    tone: "lavender",
    minutes: 5,
    intro: "Light tells your body what time it is. From about 9pm, we make the room glow low and warm so sleep can find you.",
    steps: [
      { id: "big-light", label: "Big light off", sub: "Overhead lights are for daytime. Lamps at eye level or lower.", est: "10 sec" },
      { id: "warm", label: "Warm bulbs only", sub: "Warm white (2700K or lower) or a salt lamp. No cool blue-white light.", est: "1 min" },
      { id: "fairy", label: "Fairy lights or a candle", sub: "Something soft to look at. Blow candles out before sleep.", est: "1 min" },
      { id: "phone", label: "Phone charging across the room", sub: "So the last scroll isn't in bed with you. Alarm still works from there.", est: "30 sec" },
      { id: "scent", label: "A calming scent", sub: "Pillow spray, a candle, a diffuser — the same one each night becomes a cue.", est: "30 sec" },
      { id: "bedside", label: "Curtains closed, water by the bed", sub: "Close the day. Tomorrow-you gets a glass of water.", est: "1 min" },
    ],
    done: "Your room is in night mode. Your body will follow.",
  },
  {
    id: "rescue",
    title: "Anti-depression room rescue",
    short: "Room rescue",
    emoji: "🌱",
    tone: "blush",
    minutes: 10,
    intro: "For when the room feels heavy and so do you. Five small things that make the space a little kinder. You can stop after any one of them.",
    steps: [
      { id: "window", label: "Window open", sub: "Even a crack. Fresh air changes the whole feel of a room.", est: "10 sec" },
      { id: "dish", label: "One dish to the kitchen", sub: "Just one. If you carry more, that's a bonus.", est: "1 min" },
      { id: "pillowcase", label: "Fresh pillowcase", sub: "Clean cotton against your face tonight. Small luxury.", est: "2 min" },
      { id: "water", label: "Water by the bed", sub: "A full glass for later, without having to get up.", est: "1 min" },
      { id: "beautiful", label: "One beautiful thing visible", sub: "A candle, a plant, a postcard, a book you love — somewhere your eyes rest.", est: "1 min" },
    ],
    done: "Five small kindnesses. The room is softer, and so are you.",
  },
];

export const roomFlowFor = (id) => ROOM_FLOWS.find((f) => f.id === id) || null;

/** Dopamine-safe organisation: systems that work with your brain, not against it. */
export const ROOM_TIPS = [
  { id: "landing", emoji: "🪺", title: "Landing zones", body: "A tray or bowl wherever things naturally land — keys, cards, earrings, hair ties. If it has a landing spot, it isn't mess." },
  { id: "baskets", emoji: "🧺", title: "Baskets, not systems", body: "One basket per category. Throw things in; no folding, no labels required. Easy to keep beats perfect to look at." },
  { id: "visible", emoji: "🧶", title: "Visible joy", body: "Keep hobbies out where you can see them — yarn in an open basket, sketchbook on the desk, guitar on a stand. Out of sight is out of mind." },
  { id: "one-in", emoji: "🔁", title: "One in, one out", body: "Something new comes in, one thing leaves. The room stays the same size as your energy." },
  { id: "chair", emoji: "🪝", title: "A home for 'worn once'", body: "A hook or basket for clothes that aren't dirty but aren't clean. The chair can go back to being a chair." },
  { id: "surface", emoji: "✨", title: "One always-clear surface", body: "Pick one surface that's never a dumping spot. It becomes your calm anchor — the first thing you see." },
  { id: "one-step", emoji: "👣", title: "Everything one step from home", body: "Store things where you use them, not where they 'should' go. If putting it away takes one move, it gets put away." },
  { id: "light", emoji: "💡", title: "Light by the hour", body: "Bright and cool in the morning, lamps and warm light after dark. Your room can tell your body the time." },
  { id: "bed", emoji: "🛏", title: "The bed is the first win", body: "A made bed makes the whole room read as tidy, even when it isn't. Thirty seconds, every morning." },
];
