// Move — workout library, part 2: strength, period / crash mode, 15-minute emergency,
// dance, and rest. Same shape and energy bands as move-workouts.js.

const ex = (name, dose, cue = "") => ({ name, dose, cue });

export const WORKOUTS_B = [
  /* ───────────── strength (dumbbells, gym, bodyweight) ───────────── */
  {
    id: "db-arms-15", name: "Arms & shoulders tone", emoji: "💪🏽", mode: "strength",
    energy: "medium", minutes: 15, equipment: ["dumbbells"], where: "home", sweat: "low", focus: ["arms", "posture", "toning"],
    exercises: [
      ex("Bicep curl", "3 × 12", "Elbows pinned to your sides; take 3 seconds on the way down."),
      ex("Overhead triceps extension", "3 × 12", "One dumbbell in both hands, elbows pointing forward, ribs down."),
      ex("Lateral raise", "3 × 12", "Light weights, slight bend in your elbows, lift to shoulder height leading with your elbows."),
      ex("Bent-over row", "3 × 10", "Hinge forward with a flat back and pull your elbows towards your hips."),
      ex("Incline push-up", "2 × 8", "Hands on the sofa arm or kitchen counter, body in one straight line."),
    ],
    why: "Upper-arm and shoulder muscle is what gives arms a firmer, more defined look. Slow lowering is where the toning happens. Low sweat, too.",
  },
  {
    id: "db-express-20", name: "Dumbbell express", emoji: "⏱", mode: "strength",
    energy: "medium", minutes: 20, equipment: ["dumbbells"], where: "home", sweat: "medium", focus: ["full body", "toning"],
    exercises: [
      ex("Goblet squat", "3 × 10", "Dumbbell at your chest, sit between your heels, knees track over your toes, chest proud."),
      ex("One-arm row", "3 × 10 per side", "Hand on the sofa or a chair, flat back, pull your elbow to your hip. Don't twist."),
      ex("Romanian deadlift", "3 × 10", "Soft knees, push your hips back, weights slide down your thighs, flat back."),
      ex("Shoulder press", "3 × 10", "Ribs down, glutes squeezed; press up without arching your back."),
      ex("Dead bug", "3 × 8 per side", "Lower back gently pressed down, slow reach."),
    ],
    why: "Do it as a circuit — one set of each, then repeat. Five big moves hit everything in twenty minutes, and full-body strength is the foundation of a toned look.",
  },
  {
    id: "db-glute-20", name: "Glute focus express", emoji: "🍑", mode: "strength",
    energy: "medium", minutes: 20, equipment: ["dumbbells", "mat"], where: "home", sweat: "medium", focus: ["glutes", "toning"],
    exercises: [
      ex("Dumbbell hip thrust", "3 × 12", "Shoulder blades on the sofa edge, dumbbell on your hips, chin tucked. Drive through your heels and squeeze at the top."),
      ex("Sumo squat", "3 × 12", "Wide stance, toes out, dumbbell hanging between your legs. Knees push out over your toes."),
      ex("Reverse lunge", "3 × 8 per leg", "Step back, both knees to about 90°, front heel planted, torso tall."),
      ex("Frog pumps", "2 × 20", "On your back, soles together, knees out. Short, quick hip lifts."),
      ex("Side-lying abduction", "2 × 15 per side", "Hips stacked, toes forward, lift from your hip."),
    ],
    why: "Glute strength lifts and shapes, and supports your lower back. Progressive weight over the weeks is the secret — add a little when 12 reps feel easy.",
  },
  {
    id: "db-full-30", name: "Full-body dumbbell strength", emoji: "🏋🏽‍♀️", mode: "strength",
    energy: "high", minutes: 30, equipment: ["dumbbells"], where: "home", sweat: "medium", focus: ["full body", "toning", "posture"],
    exercises: [
      ex("Goblet squat", "3 × 10", "Sit between your heels, chest proud, knees over toes."),
      ex("One-arm row", "3 × 10 per side", "Flat back, pull your elbow to your hip, pause at the top."),
      ex("Romanian deadlift", "3 × 10", "Hinge at your hips, soft knees, flat back, weights close to your legs."),
      ex("Floor press", "3 × 10", "Lying down, elbows at about 45°, lower until your upper arms touch the floor."),
      ex("Hip thrust", "3 × 12", "Ribs down, squeeze your glutes at the top for a beat."),
      ex("Farmer carry", "3 × 30s", "Heavy-ish dumbbells, walk tall, shoulders down and back."),
    ],
    why: "Six moves, every major muscle. Building muscle under the skin is what makes everything look firmer — pair it with protein at your next meal.",
  },
  {
    id: "bw-sculpt-30", name: "Living-room sculpt", emoji: "🧘🏽‍♀️", mode: "strength",
    energy: "high", minutes: 30, equipment: ["none"], where: "home", sweat: "medium", focus: ["full body", "glutes", "core", "toning"],
    exercises: [
      ex("Warm-up: march, arm circles, hip circles", "3 min", "Get warm before you get strong."),
      ex("Squats", "40s on / 20s off · 3 rounds", "Sit back, chest proud, push the floor away."),
      ex("Reverse lunges", "40s on / 20s off · 3 rounds", "Alternate legs. Hold a wall for balance if you like."),
      ex("Incline push-ups", "40s on / 20s off · 3 rounds", "Hands on the sofa or counter, one straight line."),
      ex("Glute bridge", "40s on / 20s off · 3 rounds", "Squeeze at the top for a beat."),
      ex("Plank shoulder taps", "40s on / 20s off · 3 rounds", "Feet wide, hips still. Knees down is fine."),
      ex("Cool-down stretch", "3 min", "Quads, hamstrings, chest. Lovely."),
    ],
    why: "No kit needed, just your living-room floor. Steady bodyweight strength builds tone and confidence, and it's always available.",
  },
  {
    id: "db-upper-35", name: "Upper body & posture", emoji: "🌷", mode: "strength",
    energy: "high", minutes: 35, equipment: ["dumbbells"], where: "home", sweat: "medium", focus: ["arms", "posture", "toning"],
    exercises: [
      ex("Floor press", "3 × 10", "Elbows at about 45°, press up and slightly in."),
      ex("One-arm row", "3 × 10 per side", "Pull your elbow to your hip; don't twist."),
      ex("Seated shoulder press", "3 × 10", "Ribs down, press straight up."),
      ex("Lateral raise", "3 × 12", "Light weights, lead with your elbows, stop at shoulder height."),
      ex("Rear-delt fly", "3 × 12", "Hinge forward, arms slightly bent, open wide — great for posture."),
      ex("Bicep curl", "3 × 12", "Slow on the way down."),
      ex("Overhead triceps extension", "3 × 12", "Elbows forward, ribs down."),
    ],
    why: "A strong upper back pulls your shoulders back and lifts your whole silhouette. Arms get firmer as the muscles underneath grow.",
  },
  {
    id: "db-lower-40", name: "Lower body strength", emoji: "🦵🏽", mode: "strength",
    energy: "high", minutes: 40, equipment: ["dumbbells"], where: "home", sweat: "high", focus: ["glutes", "toning"],
    exercises: [
      ex("Warm-up: squats + glute bridges", "4 min", "Bodyweight, easy pace."),
      ex("Goblet squat", "3 × 10", "Dumbbell at your chest, sit between your heels, chest proud."),
      ex("Romanian deadlift", "3 × 10", "Hips back, soft knees, flat back, weights slide down your thighs."),
      ex("Reverse lunge", "3 × 8 per leg", "Step back, both knees to about 90°, torso tall."),
      ex("Dumbbell hip thrust", "3 × 12", "Pause for 2 seconds at the top."),
      ex("Calf raise", "3 × 15", "Slow up, slower down. Hold a wall."),
      ex("Stretch", "4 min", "Quads, hamstrings, glutes."),
    ],
    why: "The classic lower-body session. Progressive strength here shapes your legs and glutes — log your weights and add a little every couple of weeks.",
  },
  {
    id: "gym-upper-40", name: "Gym upper & posture", emoji: "🏟", mode: "strength",
    energy: "high", minutes: 40, equipment: ["gym"], where: "gym", sweat: "medium", focus: ["arms", "posture", "toning"],
    exercises: [
      ex("Lat pulldown", "3 × 10", "Bar to your upper chest, elbows down and back, no swinging."),
      ex("Seated cable row", "3 × 12", "Sit tall, pull to your lower ribs, squeeze your shoulder blades."),
      ex("Chest press machine", "3 × 10", "Handles at chest height; press out without shrugging."),
      ex("Cable face pull", "3 × 15", "Rope at eye level, elbows high, squeeze your upper back."),
      ex("Dumbbell shoulder press", "3 × 10", "Seated, ribs down, press straight up."),
      ex("Plank", "3 × 30s", "Elbows under shoulders, glutes squeezed, breathe."),
    ],
    why: "Machines let you lift a little heavier, safely. A strong back and shoulders are the posture glow-up.",
  },
  {
    id: "gym-lower-45", name: "Gym lower body", emoji: "🍑", mode: "strength",
    energy: "high", minutes: 45, equipment: ["gym"], where: "gym", sweat: "high", focus: ["glutes", "toning"],
    exercises: [
      ex("Incline walk warm-up", "5 min @ 8% · 4.5 km/h", "Easy pace to warm your legs."),
      ex("Leg press", "4 × 10", "Feet hip-width, lower to about 90°, push through your heels, don't lock your knees."),
      ex("Hip thrust (machine or barbell)", "4 × 10", "Chin tucked, ribs down, pause at the top."),
      ex("Seated leg curl", "3 × 12", "Slow on the way back up."),
      ex("Cable kickback", "3 × 12 per side", "Slight lean forward, kick back and up, don't arch your lower back."),
      ex("Hip abduction machine", "3 × 15", "Lean slightly forward; control the return."),
      ex("Stretch", "3 min", "Glutes and hip flexors."),
    ],
    why: "Your full gym glute day. Heavier, controlled lifts build the shape you're after; protein afterwards helps the muscle rebuild.",
  },
  {
    id: "db-glutes-45", name: "Glute day", emoji: "✨", mode: "strength",
    energy: "high", minutes: 45, equipment: ["dumbbells", "mat"], where: "home", sweat: "high", focus: ["glutes", "toning", "core"],
    exercises: [
      ex("Warm-up: bridges + clamshells", "5 min", "Wake your glutes up first."),
      ex("Dumbbell hip thrust", "4 × 10", "Shoulder blades on the sofa, chin tucked, squeeze at the top."),
      ex("Bulgarian split squat", "3 × 8 per leg", "Back foot on the sofa, lean forward slightly for more glute. Front heel planted."),
      ex("Sumo squat", "3 × 12", "Wide stance, knees out over your toes."),
      ex("Single-leg Romanian deadlift", "3 × 8 per side", "Hold a wall or chair for balance so your glutes can do the work."),
      ex("Frog pumps", "2 × 20", "Quick, short squeezes."),
      ex("Plank", "3 × 30s", "Ribs down, breathe."),
      ex("Stretch", "4 min", "Figure-4, hip flexors, hamstrings."),
    ],
    why: "Your big glute session. Progressive overload — slightly more weight or reps over the weeks — is how glutes grow and lift.",
  },

  /* ───────────── period / crash mode ───────────── */
  {
    id: "period-bed-10", name: "Crash mode: in-bed stretch", emoji: "🛏", mode: "period",
    energy: "low", minutes: 10, equipment: ["none"], where: "home", sweat: "low", focus: ["posture"],
    exercises: [
      ex("Knees to chest", "1 min", "Gentle rocking side to side."),
      ex("Figure-4 on your back", "1 min per side", "Ankle over the opposite knee; let gravity do it."),
      ex("Side-lying belly breathing", "2 min", "Pillow between your knees, breathe into your lower belly."),
      ex("Ankle & wrist circles", "1 min", "Tiny movements count."),
      ex("Big full-body stretch", "1 min", "Reach your arms and toes long, yawn if you need to."),
      ex("Rest", "3 min", "Eyes closed. You moved today."),
    ],
    why: "On crash days, moving at all is the win. This one starts and ends under the duvet.",
  },
  {
    id: "period-cramp-15", name: "Cramp-ease flow", emoji: "🌸", mode: "period",
    energy: "low", minutes: 15, equipment: ["mat"], where: "home", sweat: "low", focus: ["core", "posture"],
    exercises: [
      ex("Warmth + slow breathing", "2 min", "Hot water bottle on your belly; breathe slowly into your lower belly."),
      ex("Cat–cow", "10 slow", "Gentle. Move with your breath."),
      ex("Child's pose, knees wide", "2 min", "Pillow under your chest if you like."),
      ex("Supine twist", "1 min per side", "Knees fall to one side, shoulders stay heavy."),
      ex("Reclined butterfly", "2 min", "Soles together, knees open, cushions under your knees."),
      ex("Legs up the wall", "3 min", "Or on the sofa. Let everything soften."),
    ],
    why: "Gentle movement and warmth can ease cramps and lower-back tension. No pushing, no sweat — all comfort.",
  },
  {
    id: "period-walk-20", name: "Warm, gentle walk", emoji: "🧣", mode: "period",
    energy: "low", minutes: 20, equipment: ["none"], where: "either", sweat: "low", focus: ["full body"],
    exercises: [
      ex("Wrap up warm", "1 min", "Cosy layers. Water and a snack with you."),
      ex("Slow stroll", "15 min", "Slow is the speed today."),
      ex("Gentle stretch at home", "4 min", "Child's pose and a supine twist."),
    ],
    why: "Light walking helps with bloating and mood on period days. Fresh air, slow pace, home again for something warm.",
  },
  {
    id: "period-restore-20", name: "Restorative floor flow", emoji: "🕯", mode: "period",
    energy: "low", minutes: 20, equipment: ["mat"], where: "home", sweat: "low", focus: ["posture", "core"],
    exercises: [
      ex("Supported child's pose", "3 min", "Pillow under your chest and hips."),
      ex("Gentle cat–cow", "2 min", "Tiny movements are enough."),
      ex("Reclined butterfly", "3 min", "Cushions under your knees."),
      ex("Supine twist", "2 min per side", "Breathe into the stretch."),
      ex("Legs up the wall", "4 min", "Blanket over you."),
      ex("Rest", "4 min", "Hand on your heart, hand on your belly."),
    ],
    why: "Long, supported stretches that calm your nervous system. Your body is doing a lot this week; this is how you back it.",
  },
  {
    id: "period-soft-strength-20", name: "Soft strength", emoji: "🤍", mode: "period",
    energy: "medium", minutes: 20, equipment: ["mat"], where: "home", sweat: "low", focus: ["glutes", "core"],
    exercises: [
      ex("Slow glute bridge", "3 × 10", "Three seconds up, three seconds down."),
      ex("Side-lying leg lift", "2 × 12 per side", "Hips stacked; slow and controlled."),
      ex("Bird dog", "2 × 8 per side", "Long reach, hips level."),
      ex("Wall sit", "3 × 20s", "Only as low as feels comfortable."),
      ex("Heel slides", "2 × 8 per side", "On your back, slide one heel out and back, lower back gently heavy."),
      ex("Child's pose", "1 min", "Breathe."),
    ],
    why: "For period days when you feel okay-ish: keeps your strength rhythm going without the intensity. Stop if anything cramps.",
  },

  /* ───────────── 15-minute emergency (anywhere, no kit) ───────────── */
  {
    id: "emergency-10-sculpt", name: "10-minute anywhere sculpt", emoji: "⚡", mode: "emergency",
    energy: "medium", minutes: 10, equipment: ["none"], where: "either", sweat: "medium", focus: ["glutes", "core"],
    exercises: [
      ex("Squat pulses", "40s on / 20s off · 2 rounds", "Stay low-ish and pulse; chest proud."),
      ex("Glute bridge", "40s on / 20s off · 2 rounds", "Squeeze at the top."),
      ex("Side lunges", "40s on / 20s off · 2 rounds", "Sit into one hip, other leg straight. Alternate."),
      ex("Plank", "40s on / 20s off · 2 rounds", "Knees down is still a plank."),
      ex("Dead bug", "40s on / 20s off · 2 rounds", "Slow, lower back heavy."),
    ],
    why: "Ten minutes, two rounds, done. The habit matters more than the length, and this keeps the habit alive.",
  },
  {
    id: "emergency-15-full", name: "15-minute emergency workout", emoji: "🚨", mode: "emergency",
    energy: "medium", minutes: 15, equipment: ["none"], where: "either", sweat: "medium", focus: ["full body", "toning"],
    exercises: [
      ex("Squats", "40s on / 20s off · 3 rounds", "Sit back into your heels, chest proud."),
      ex("Incline push-ups", "40s on / 20s off · 3 rounds", "Hands on a sofa or counter; body in one straight line."),
      ex("Glute bridge", "40s on / 20s off · 3 rounds", "Squeeze at the top for a beat."),
      ex("Reverse lunges", "40s on / 20s off · 3 rounds", "Alternate legs; hold a wall for balance if you like."),
      ex("Plank", "40s on / 20s off · 3 rounds", "Knees down is still a plank. Ribs down, breathe."),
    ],
    why: "No kit, no changing, no travel. Fifteen honest minutes keeps the rhythm going on chaotic days — and the rhythm is what changes your body.",
  },
  {
    id: "emergency-15-lower", name: "15-minute glutes & legs", emoji: "🔥", mode: "emergency",
    energy: "medium", minutes: 15, equipment: ["none"], where: "home", sweat: "medium", focus: ["glutes", "toning"],
    exercises: [
      ex("Sumo squats", "40s on / 20s off · 3 rounds", "Wide stance, knees out."),
      ex("Single-leg glute bridge", "40s on / 20s off · 3 rounds", "Switch legs each round."),
      ex("Curtsy lunges", "40s on / 20s off · 3 rounds", "Step back and across; front knee tracks over your toes."),
      ex("Donkey kicks", "40s on / 20s off · 3 rounds", "Flat back, heel to the ceiling."),
      ex("Wall sit", "40s on / 20s off · 3 rounds", "Breathe through it."),
    ],
    why: "Every second goes to your legs and glutes. Short, focused and very doable on a busy evening.",
  },
  {
    id: "emergency-15-core", name: "15-minute core & posture", emoji: "🧭", mode: "emergency",
    energy: "medium", minutes: 15, equipment: ["mat"], where: "home", sweat: "low", focus: ["core", "posture"],
    exercises: [
      ex("Dead bug", "40s on / 20s off · 3 rounds", "Lower back gently pressed down."),
      ex("Bird dog", "40s on / 20s off · 3 rounds", "Opposite arm and leg, hips level."),
      ex("Side plank (knees down)", "40s on / 20s off · 3 rounds", "Switch sides each round."),
      ex("Swimming", "40s on / 20s off · 3 rounds", "Long neck, small flutters."),
      ex("Glute bridge", "40s on / 20s off · 3 rounds", "Ribs down, squeeze at the top."),
    ],
    why: "Low sweat, high payoff: a strong core and upper back improve your posture all day.",
  },
  {
    id: "emergency-db-15", name: "15-minute dumbbell blast", emoji: "🏋🏽‍♀️", mode: "emergency",
    energy: "medium", minutes: 15, equipment: ["dumbbells"], where: "home", sweat: "medium", focus: ["full body", "toning"],
    exercises: [
      ex("Goblet squat", "40s on / 20s off · 3 rounds", "Sit between your heels, chest proud."),
      ex("Bent-over row", "40s on / 20s off · 3 rounds", "Flat back, elbows to your hips."),
      ex("Romanian deadlift", "40s on / 20s off · 3 rounds", "Hips back, soft knees."),
      ex("Squat to press", "40s on / 20s off · 3 rounds", "Stand up and press overhead in one smooth move. Ribs down."),
      ex("Reverse lunge", "40s on / 20s off · 3 rounds", "Alternate legs, torso tall."),
    ],
    why: "Grab the dumbbells by the sofa and go. Strength in fifteen minutes still builds strength.",
  },

  /* ───────────── dance ───────────── */
  {
    id: "dance-3songs-10", name: "Three-song mood lift", emoji: "🎶", mode: "dance",
    energy: "low", minutes: 10, equipment: ["none"], where: "home", sweat: "low", focus: ["full body"],
    exercises: [
      ex("Song 1: sway & stretch", "3 min", "Roll your shoulders, sway your hips, no choreography."),
      ex("Song 2: bigger moves", "3 min", "Step-touch, arms up, let yourself be silly."),
      ex("Song 3: the anthem", "4 min", "Dance like nobody's watching (they're not)."),
    ],
    why: "Three songs is the smallest workout that reliably lifts a low mood. Joy counts as movement.",
  },
  {
    id: "dance-20", name: "Kitchen disco cardio", emoji: "💃🏽", mode: "dance",
    energy: "medium", minutes: 20, equipment: ["none"], where: "home", sweat: "medium", focus: ["full body"],
    exercises: [
      ex("Warm-up groove", "3 min", "Step-touch, shoulder rolls, find the beat."),
      ex("Low-impact party", "14 min", "Grapevines, knee lifts, hip circles, arm waves. Keep moving between songs."),
      ex("Cool-down sway", "3 min", "Slow song, slow stretch."),
    ],
    why: "Cardio that doesn't feel like cardio. Twenty minutes of dancing gets your heart going and leaves you smiling.",
  },
  {
    id: "dance-30", name: "Dance cardio party", emoji: "🪩", mode: "dance",
    energy: "high", minutes: 30, equipment: ["none"], where: "home", sweat: "high", focus: ["full body", "toning"],
    exercises: [
      ex("Warm-up", "4 min", "March, step-touch, arm circles."),
      ex("Block 1: groove", "8 min", "Grapevines, hip rolls, body waves."),
      ex("Block 2: bounce", "8 min", "Jumping jacks or step-jacks, skips, high knees — low impact any time."),
      ex("Block 3: your playlist, your rules", "6 min", "Freestyle. Big arms."),
      ex("Cool-down stretch", "4 min", "Quads, calves, chest."),
    ],
    why: "A proper sweat disguised as a party. Best on or right before wash day.",
  },

  /* ───────────── rest (used for unwell days) ───────────── */
  {
    id: "rest-restore", name: "Rest & restore", emoji: "🫖", mode: "mobility", rest: true,
    energy: "low", minutes: 5, equipment: ["none"], where: "home", sweat: "low", focus: ["posture"],
    exercises: [
      ex("Something warm to drink", "2 min", "Tea, water, broth — whatever feels kind."),
      ex("Lie down, legs up", "2 min", "On the sofa or bed. Blanket on."),
      ex("Five slow breaths", "1 min", "In through your nose, long sigh out."),
    ],
    why: "Rest is training too. Your body repairs and gets stronger while you recover — today, that's the whole assignment.",
  },
];
