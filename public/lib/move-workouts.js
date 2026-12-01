// Move — workout library, part 1: walks, lazy gym, incline, Pilates, mobility.
// Part 2 (strength, period / crash, emergency, dance, rest) is in move-workouts-2.js.
// Everything is re-exported as WORKOUTS from move-data.js.
//
// Shape: { id, name, emoji, mode, energy, minutes, equipment:[EQUIPMENT ids], where,
//          sweat, focus:[…], exercises:[{name, dose, cue}], why }
// Her energy rule decides durations: low ≤ 20 min (gentle), medium 15–20, high 30–45.
// Toning language only: strength + protein + posture. Never "burn it off".

const ex = (name, dose, cue = "") => ({ name, dose, cue });

export const WORKOUTS_A = [
  /* ───────────── walks ───────────── */
  {
    id: "walk-reset-10", name: "Fresh-air reset walk", emoji: "🍃", mode: "walk",
    energy: "low", minutes: 10, equipment: ["none"], where: "either", sweat: "low", focus: ["full body", "posture"],
    exercises: [
      ex("Shoes on, out the door", "1 min", "No outfit change needed. Keys, phone, go."),
      ex("Easy walk, eyes up", "8 min", "Look at the sky and the trees, not your phone. Shoulders soft."),
      ex("Three slow breaths", "1 min", "Before you head back in: breathe in for 4, out for 6."),
    ],
    why: "Ten minutes of daylight and gentle movement steadies your mood and your appetite signals. It counts as movement, fully.",
  },
  {
    id: "walk-golden-15", name: "Golden-hour stroll", emoji: "🌇", mode: "walk",
    energy: "low", minutes: 15, equipment: ["none"], where: "either", sweat: "low", focus: ["posture"],
    exercises: [
      ex("Walk somewhere with a view", "12 min", "Slow enough to notice things. That's the point."),
      ex("Posture check", "1 min", "Ears over shoulders, shoulders over hips, crown of your head tall."),
      ex("Bench stretch", "2 min", "Calf stretch against a bench, 30s per side, then a gentle chest opener."),
    ],
    why: "A slow walk at the softest time of day: light movement, light on your nervous system, and a natural full stop to the workday.",
  },
  {
    id: "walk-easy-20", name: "Marshes loop walk", emoji: "🚶🏽‍♀️", mode: "walk",
    energy: "low", minutes: 20, equipment: ["none"], where: "either", sweat: "low", focus: ["full body"],
    exercises: [
      ex("Warm-up stroll", "3 min", "Start slower than you think. Let your body catch up."),
      ex("Comfortable pace", "14 min", "You could chat, but you'd rather not. Arms swinging naturally."),
      ex("Easy cool-down", "3 min", "Slow right down and roll your shoulders back and down."),
    ],
    why: "Walking is the most underrated toning tool: daily movement without spiking hunger or stress. Tottenham Marshes, the Lee Valley or round the block all count.",
  },
  {
    id: "walk-brisk-20", name: "Brisk walk with hills", emoji: "⛰", mode: "walk",
    energy: "medium", minutes: 20, equipment: ["none"], where: "either", sweat: "medium", focus: ["glutes", "full body"],
    exercises: [
      ex("Warm-up", "3 min", "Easy pace, loosen your hips."),
      ex("Brisk pace", "5 min", "Short, quick steps. Arms bent to about 90° and swinging."),
      ex("Hill or stairs", "6 min", "Lean slightly forward from your ankles and push through your whole foot. Glutes do the work."),
      ex("Brisk on the flat", "4 min", "Keep the rhythm; tall chest."),
      ex("Cool-down", "2 min", "Slow it down and let your breathing settle."),
    ],
    why: "Hills turn a walk into lower-body strength work, gently. Twenty minutes is enough to feel properly awake afterwards.",
  },
  {
    id: "walk-power-40", name: "Power walk intervals", emoji: "⚡", mode: "walk",
    energy: "high", minutes: 40, equipment: ["none"], where: "either", sweat: "medium", focus: ["glutes", "full body", "toning"],
    exercises: [
      ex("Warm-up walk", "5 min", "Easy pace, roll your ankles and shoulders as you go."),
      ex("Intervals: 2 min power, 1 min easy", "24 min · 8 rounds", "Power = walking like you're late for a train. Easy = catch your breath."),
      ex("Steady pace", "6 min", "Comfortable but purposeful."),
      ex("Cool-down + stretch", "5 min", "Slow walk, then calves and hip flexors, 30s each side."),
    ],
    why: "Intervals lift your heart rate without the impact of running, and your legs and glutes work hard on every power stretch. Great music required.",
  },

  /* ───────────── lazy gym ───────────── */
  {
    id: "lazy-gym-20", name: "Lazy gym (the soft version)", emoji: "🛋", mode: "lazy-gym",
    energy: "low", minutes: 20, equipment: ["treadmill"], where: "gym", sweat: "low", focus: ["glutes", "posture"],
    exercises: [
      ex("Incline walk", "12 min @ 6% · 4.5 km/h", "Hands off the rails. Podcast on, zero pressure."),
      ex("Stretch on the mats", "5 min", "Hip flexors, hamstrings, chest — whatever feels nice."),
      ex("Optional: sauna or steam", "5 min", "Hair up in a satin scrunchie and water with you. Skip it if your curls are freshly done."),
    ],
    why: "On lazy days, showing up is the workout. You get gentle movement, a change of scene and the identity win of “I went”.",
  },
  {
    id: "lazy-gym-circuit-20", name: "Lazy machine circuit", emoji: "🪑", mode: "lazy-gym",
    energy: "medium", minutes: 20, equipment: ["gym"], where: "gym", sweat: "low", focus: ["glutes", "arms", "posture"],
    exercises: [
      ex("Incline walk warm-up", "6 min @ 8% · 4.5 km/h", "Easy pace — this just wakes your legs up."),
      ex("Leg press", "2 × 12", "Feet hip-width in the middle of the platform. Lower until knees are about 90°, push through your heels, don't lock your knees."),
      ex("Seated cable row", "2 × 12", "Sit tall, pull the handle to your lower ribs, squeeze your shoulder blades, slow return."),
      ex("Hip abduction machine", "2 × 15", "Lean slightly forward for more glute. Control the way back in."),
      ex("Lat pulldown", "2 × 10", "Pull the bar to your upper chest, elbows down and back. No swinging."),
      ex("Stretch", "3 min", "Hamstrings and chest, slow breathing."),
    ],
    why: "Machines guide the movement, so you can switch your brain off and still build strength. Seated, simple, low drama.",
  },
  {
    id: "lazy-gym-deluxe-35", name: "Lazy gym deluxe", emoji: "🧖🏽‍♀️", mode: "lazy-gym",
    energy: "high", minutes: 35, equipment: ["gym", "treadmill"], where: "gym", sweat: "medium", focus: ["glutes", "full body", "posture"],
    exercises: [
      ex("Incline walk", "20 min @ 10% · 4.8 km/h", "Hands off the rails, tall posture. Lower the incline before you reach for the handles."),
      ex("Hip thrust machine (or glute bridge)", "3 × 12", "Chin tucked, ribs down, drive through your heels and pause at the top."),
      ex("Lat pulldown", "3 × 10", "Elbows down towards your back pockets. Slow on the way up."),
      ex("Long stretch", "5 min", "Figure-4 for glutes, doorway chest stretch, slow breaths."),
      ex("Optional: sauna", "10 min", "Hair up and protected; drink a big glass of water after."),
    ],
    why: "A proper session with almost none of the mental load: steady incline for your legs and heart, two strength moves for shape, and a reward at the end.",
  },

  /* ───────────── incline (treadmill) ───────────── */
  {
    id: "incline-gentle-15", name: "Gentle incline 15", emoji: "🌤", mode: "incline",
    energy: "low", minutes: 15, equipment: ["treadmill"], where: "either", sweat: "low", focus: ["glutes", "posture"],
    exercises: [
      ex("Flat warm-up", "3 min @ 1% · 4 km/h", "Find your rhythm."),
      ex("Gentle hill", "10 min @ 5% · 4.2 km/h", "A slope, not a climb. Breathe through your nose if you can."),
      ex("Cool-down", "2 min @ 0% · 3.5 km/h", "Slow, loose shoulders."),
    ],
    why: "A low hill wakes up your glutes and gets your blood moving without asking much of you. Ideal on a flat-battery gym day.",
  },
  {
    id: "incline-20", name: "Incline 20", emoji: "🏔", mode: "incline",
    energy: "medium", minutes: 20, equipment: ["treadmill"], where: "either", sweat: "medium", focus: ["glutes", "full body"],
    exercises: [
      ex("Warm-up", "2 min @ 2% · 4.5 km/h", "Easy pace, arms relaxed."),
      ex("Climb", "15 min @ 10% · 4.8 km/h", "Hands off the rails, slight forward lean from your ankles, push through your whole foot."),
      ex("Cool-down", "3 min @ 0% · 4 km/h", "Let your heart rate settle before you step off."),
    ],
    why: "Incline walking builds your glutes and hamstrings with almost no impact on your joints. Short, steady and very repeatable.",
  },
  {
    id: "incline-12-30", name: "12% incline walk", emoji: "🗻", mode: "incline",
    energy: "high", minutes: 30, equipment: ["treadmill"], where: "either", sweat: "high", focus: ["glutes", "full body", "toning"],
    exercises: [
      ex("Warm-up", "3 min @ 3% · 4.5 km/h", "Ease in. Shoulders down."),
      ex("Main climb", "24 min @ 12% · 5 km/h", "Hands off the rails. If you need to hold on, drop to 9–10% — that's still brilliant."),
      ex("Cool-down", "3 min @ 0% · 4 km/h", "Then calf and hip-flexor stretches, 30s each side."),
    ],
    why: "The classic. Thirty minutes at 12% and 5 km/h works your glutes, legs and heart together, and it's kind to your knees.",
  },
  {
    id: "incline-pyramid-40", name: "Incline pyramid", emoji: "🔺", mode: "incline",
    energy: "high", minutes: 40, equipment: ["treadmill"], where: "either", sweat: "high", focus: ["glutes", "full body"],
    exercises: [
      ex("Warm-up", "4 min @ 2% · 4.5 km/h", "Easy pace."),
      ex("Step 1", "6 min @ 6% · 5 km/h", "Settle into a rhythm."),
      ex("Step 2", "6 min @ 9% · 5 km/h", "Lean from your ankles, not your waist."),
      ex("The summit", "8 min @ 12% · 5 km/h", "Hands off the rails, tall chest. This is the top."),
      ex("Step down", "6 min @ 9% · 5 km/h", "Enjoy it getting easier."),
      ex("Step down again", "6 min @ 6% · 5 km/h", "Long, easy strides."),
      ex("Cool-down", "4 min @ 0% · 4 km/h", "Slow walk, then stretch your calves."),
    ],
    why: "Climbing up and back down keeps forty minutes interesting. Your legs and glutes do a lot of work while your joints stay happy.",
  },
  {
    id: "incline-sculpt-45", name: "Walk & sculpt", emoji: "🍑", mode: "incline",
    energy: "high", minutes: 45, equipment: ["treadmill", "dumbbells"], where: "gym", sweat: "high", focus: ["glutes", "toning", "full body"],
    exercises: [
      ex("Incline walk", "20 min @ 12% · 5 km/h", "Hands off the rails; lower the incline rather than holding on."),
      ex("Dumbbell Romanian deadlift", "3 × 10", "Soft knees, push your hips back, weights slide down your thighs, flat back. Stop when you feel your hamstrings."),
      ex("Dumbbell hip thrust", "3 × 12", "Shoulder blades on the bench, dumbbell on your hips, chin tucked. Drive through your heels and squeeze at the top."),
      ex("Split squat", "3 × 8 per leg", "Long stance, back knee lowers straight down, front heel stays planted."),
      ex("Stretch", "5 min", "Hip flexors, hamstrings and glutes."),
    ],
    why: "Cardio on the hill, then strength for shape. Building muscle under the skin is what makes things look firmer and more lifted — have protein at your next meal to help it along.",
  },

  /* ───────────── Pilates (mat + wall) ───────────── */
  {
    id: "pilates-basics-10", name: "Gentle Pilates basics", emoji: "🕊", mode: "pilates",
    energy: "low", minutes: 10, equipment: ["mat"], where: "home", sweat: "low", focus: ["core", "posture"],
    exercises: [
      ex("Breathing into your ribs", "1 min", "Hands on your ribs, breathe wide into your sides, exhale fully."),
      ex("Pelvic tilts", "10 slow", "On your back, knees bent. Gently flatten and arch your lower back."),
      ex("Toe taps", "8 per side", "Knees at tabletop, lower back gently heavy, tap one toe down at a time."),
      ex("Glute bridge", "10", "Peel up one vertebra at a time, squeeze your glutes at the top, roll down slowly."),
      ex("Cat–cow", "8 slow", "On hands and knees, move with your breath."),
      ex("Child's pose", "1 min", "Knees wide, arms long, let your belly soften."),
    ],
    why: "Small, slow movements that wake up your deep core and take the stiffness out of your back. Low effort, real benefit.",
  },
  {
    id: "pilates-glutes-15", name: "Glute Pilates sculpt", emoji: "🌷", mode: "pilates",
    energy: "medium", minutes: 15, equipment: ["mat"], where: "home", sweat: "low", focus: ["glutes", "toning"],
    exercises: [
      ex("Glute bridge", "3 × 12", "Feet hip-width, drive through your heels, ribs down. Squeeze at the top for a beat."),
      ex("Clamshells", "2 × 15 per side", "Hips stacked, heels together, lift the top knee without rolling back."),
      ex("Donkey kicks", "2 × 12 per side", "Knee bent at 90°, press your heel to the ceiling, don't arch your back."),
      ex("Fire hydrants", "2 × 12 per side", "Lift your knee out to the side, keep your hips level."),
      ex("Single-leg bridge", "2 × 8 per side", "Hips stay level; drop to two legs any time."),
      ex("Figure-4 stretch", "30s per side", "Ankle over the opposite knee, gently draw your legs in."),
    ],
    why: "Targeted glute work with no sweat to speak of — your curls stay intact. Slow reps with a squeeze at the top build shape over time.",
  },
  {
    id: "pilates-posture-15", name: "Desk-day posture Pilates", emoji: "🪷", mode: "pilates",
    energy: "medium", minutes: 15, equipment: ["mat"], where: "home", sweat: "low", focus: ["posture", "core"],
    exercises: [
      ex("Wall angels", "2 × 10", "Back, head and bum against the wall; slide your arms up only as far as they stay touching."),
      ex("Swan prep", "8 slow", "Face down, hands under shoulders. Lift your chest using your upper back, not your hands."),
      ex("Bird dog", "2 × 8 per side", "Reach opposite arm and leg long, hips level — imagine a cup of tea on your back."),
      ex("Side plank (knees down)", "2 × 20s per side", "Hips lifted, shoulder stacked over your elbow."),
      ex("Thread the needle", "5 per side", "Slow rotation through your upper back."),
      ex("Chest opener", "1 min", "Hands clasped behind you or in a doorway; breathe into the front of your shoulders."),
    ],
    why: "Undoes the laptop hunch. Strong upper back and core muscles lift your posture, which changes how you look and feel more than almost anything.",
  },
  {
    id: "pilates-core-20", name: "Core & posture Pilates", emoji: "🌙", mode: "pilates",
    energy: "medium", minutes: 20, equipment: ["mat"], where: "home", sweat: "low", focus: ["core", "posture"],
    exercises: [
      ex("The Hundred (modified)", "10 rounds of 5 breaths", "Knees at tabletop; keep your head down if your neck strains. Small, quick arm pumps."),
      ex("Single-leg stretch", "2 × 10", "Lower back stays heavy on the mat; reach long through the extended leg."),
      ex("Dead bug", "3 × 8 per side", "Lower back gently pressed down. Exhale as the opposite arm and leg reach away."),
      ex("Swimming", "3 × 20s", "Face down, lift your chest a little and flutter your arms and legs. Long neck."),
      ex("Side-lying leg series", "12 per side", "Lifts, small circles, front–back kicks. Hips stacked."),
      ex("Spine stretch forward", "5 slow", "Sit tall, legs apart, round forward one vertebra at a time, then restack."),
    ],
    why: "A strong deep core supports your back and posture and gives your middle a firmer, lifted look over time. Calm and low-sweat.",
  },
  {
    id: "pilates-wall-20", name: "Wall Pilates", emoji: "🧱", mode: "pilates",
    energy: "medium", minutes: 20, equipment: ["none"], where: "home", sweat: "low", focus: ["glutes", "core", "toning"],
    exercises: [
      ex("Wall sit", "3 × 30s", "Back flat against the wall, knees over ankles, thighs only as low as feels okay."),
      ex("Wall bridge", "3 × 12", "Lie down with your feet on the wall at knee height; press through your feet and lift your hips."),
      ex("Wall bridge march", "2 × 8 per side", "Hold the bridge and lift one foot off the wall at a time. Hips stay level."),
      ex("Wall push-up", "2 × 10", "Body in one long line, elbows at about 45°."),
      ex("Standing leg lift at the wall", "2 × 12 per side", "Hand on the wall, lift your leg to the side, toes facing forward."),
      ex("Legs up the wall", "2 min", "Breathe. You did it."),
    ],
    why: "The JustFit favourite, no mat or kit needed. The wall gives you feedback on alignment so every rep counts.",
  },
  {
    id: "pilates-flow-30", name: "Full mat Pilates flow", emoji: "🌸", mode: "pilates",
    energy: "high", minutes: 30, equipment: ["mat"], where: "home", sweat: "medium", focus: ["core", "glutes", "posture", "toning"],
    exercises: [
      ex("Breathing + pelvic tilts", "2 min", "Arrive. Ribs soften, back settles."),
      ex("The Hundred", "100 pumps", "Legs at tabletop or extended; chin lightly tucked."),
      ex("Roll-up (or half roll-back)", "2 × 6", "Hands behind your thighs if needed — control matters more than range."),
      ex("Single-leg circles", "8 each way, per leg", "Small circles, hips still."),
      ex("Criss-cross", "2 × 10 per side", "Elbows wide, rotate from your ribs, not your neck."),
      ex("Side-lying leg series", "15 per side", "Lifts, circles, kicks. Long through the top leg."),
      ex("Glute bridge march", "2 × 10", "Hips high and level as you lift each foot."),
      ex("Swimming", "3 × 30s", "Long neck, small fast flutters."),
      ex("Plank to down dog", "2 × 8", "Push the floor away; heels reach down in down dog."),
      ex("Child's pose + spine twist", "3 min", "Slow breaths. Lovely work."),
    ],
    why: "A complete Pilates class at home: deep core, glutes, posture and control. Strength you can see and feel, without high impact.",
  },
  {
    id: "pilates-band-40", name: "Band Pilates sculpt", emoji: "🎀", mode: "pilates",
    energy: "high", minutes: 40, equipment: ["mat", "band"], where: "home", sweat: "medium", focus: ["glutes", "arms", "core", "toning"],
    exercises: [
      ex("Warm-up flow", "4 min", "Cat–cow, pelvic tilts, gentle bridges."),
      ex("Banded glute bridge", "3 × 15", "Band just above your knees; press your knees out against it."),
      ex("Banded clamshells", "3 × 15 per side", "Hips stacked; slow lift, slower lower."),
      ex("Banded side-lying leg lift", "3 × 12 per side", "Toes forward, lead with your heel."),
      ex("Band pull-aparts", "3 × 15", "Arms straight, squeeze your shoulder blades together — posture gold."),
      ex("Banded bicep curl", "3 × 12", "Stand on the band, elbows pinned to your sides."),
      ex("Dead bug with band overhead", "3 × 8 per side", "Pull the band apart overhead; lower back stays heavy."),
      ex("Stretch", "4 min", "Glutes, hips and chest."),
    ],
    why: "Bands add gentle progressive resistance, which is what tones. Glutes, arms and core in one calm, low-impact session.",
  },

  /* ───────────── mobility ───────────── */
  {
    id: "mobility-wake-5", name: "5-minute body wake-up", emoji: "☀️", mode: "mobility",
    energy: "low", minutes: 5, equipment: ["none"], where: "either", sweat: "low", focus: ["posture", "full body"],
    exercises: [
      ex("Neck half-circles", "30s", "Ear to shoulder, chin down, ear to the other shoulder. No full backwards rolls."),
      ex("Shoulder rolls", "30s", "Big, slow circles backwards."),
      ex("Standing cat–cow", "1 min", "Hands on your thighs; round and arch with your breath."),
      ex("Slow squats", "10", "Sit back into your heels, only as deep as is comfy."),
      ex("Reach up & side bend", "1 min", "Long through your fingertips, alternate sides."),
      ex("Shake it out", "1 min", "Literally shake your arms and legs. It helps."),
    ],
    why: "Five minutes that tell your body the day has started. Perfect when everything else feels like too much.",
  },
  {
    id: "mobility-desk-10", name: "Desk-day unknot", emoji: "💻", mode: "mobility",
    energy: "low", minutes: 10, equipment: ["none"], where: "either", sweat: "low", focus: ["posture"],
    exercises: [
      ex("Chin tucks", "10", "Draw your chin straight back (hello, double chin), then release."),
      ex("Doorway chest stretch", "1 min", "Forearms on the frame, step through gently."),
      ex("Thoracic rotations", "8 per side", "Seated or side-lying, rotate through your upper back."),
      ex("Kneeling hip-flexor stretch", "1 min per side", "Tuck your tailbone under first — you'll feel it at the front of your hip."),
      ex("Wall angels", "10", "Slide your arms up the wall only as far as they stay touching."),
      ex("Forward fold", "1 min", "Soft knees, let your head hang heavy."),
    ],
    why: "Hours of sitting tighten your hips and round your shoulders. This undoes the worst of it in ten minutes.",
  },
  {
    id: "mobility-wind-down-10", name: "Wind-down stretch", emoji: "🌙", mode: "mobility",
    energy: "low", minutes: 10, equipment: ["mat"], where: "home", sweat: "low", focus: ["posture"],
    exercises: [
      ex("Seated forward fold", "1 min", "Bend your knees as much as you like."),
      ex("Butterfly", "1 min", "Soles together, gently lean forward."),
      ex("Supine twist", "1 min per side", "Knees fall to one side, shoulders stay heavy."),
      ex("Happy baby", "1 min", "Rock gently side to side."),
      ex("Legs up the wall", "3 min", "Phone away. Long exhales."),
      ex("4–7–8 breathing", "4 rounds", "In for 4, hold for 7, out for 8."),
    ],
    why: "Signals to your body that the day is done. Better sleep is one of the biggest things you can do for your body and your mood.",
  },
  {
    id: "mobility-hips-15", name: "Hips & lower back release", emoji: "🌿", mode: "mobility",
    energy: "low", minutes: 15, equipment: ["mat"], where: "home", sweat: "low", focus: ["posture", "glutes"],
    exercises: [
      ex("Cat–cow", "1 min", "Slow, with your breath."),
      ex("90/90 hip switches", "8 per side", "Sit tall with hands behind you; rotate both knees side to side."),
      ex("Low lunge", "1 min per side", "Back knee down on something soft, hips sink forward."),
      ex("Pigeon (or figure-4 on your back)", "90s per side", "Figure-4 is kinder on your knees."),
      ex("Happy baby", "1 min", "Hold your feet or the backs of your thighs."),
      ex("Supine twist", "1 min per side", "Let gravity do it."),
      ex("Knees to chest", "1 min", "Gently rock to massage your lower back."),
    ],
    why: "Loose hips mean a happier lower back and stronger glute work on your strength days.",
  },
  {
    id: "mobility-full-20", name: "Full-body mobility flow", emoji: "🌊", mode: "mobility",
    energy: "low", minutes: 20, equipment: ["mat"], where: "home", sweat: "low", focus: ["posture", "full body"],
    exercises: [
      ex("Breathing in child's pose", "2 min", "Breathe into your back ribs."),
      ex("Cat–cow + thread the needle", "3 min", "Flow between them, slowly."),
      ex("Down dog, pedal your feet", "1 min", "Bend your knees generously."),
      ex("World's greatest stretch", "5 per side", "Lunge, hand down, rotate your top arm to the sky."),
      ex("Deep squat hold", "1 min", "Hold onto something; heels on a book if needed."),
      ex("Pigeon or figure-4", "90s per side", "Breathe into the stretch."),
      ex("Bridge + reach", "8", "Lift your hips and reach your arms overhead."),
      ex("Supine twist + rest", "4 min", "Melt."),
    ],
    why: "Moves every joint through its full range. You'll feel taller and lighter afterwards, and your strength days will feel smoother.",
  },
];
