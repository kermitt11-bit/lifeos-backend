# Life Bloom 🌸

A calm, adaptive life system that lives on your iPhone: **plan, nourish, move, play, recover and bloom.**
No accounts, no setup. It saves and remembers everything on your phone, and works offline.

> This app brings together every Life OS idea from earlier sessions (the planner journal,
> the six-system dashboard, the meals tool, the 10-module master prompt and the family
> cookbook) into **one** app. New work should build on it. See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Put it on your iPhone (once, about 30 seconds)

1. Open the app's link in **Safari**.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open it from your home screen. It runs full-screen, works offline and keeps your data.

## What's inside

| Tab | What it does |
|---|---|
| **Home** | Daily Flow. *"What version of today are we running?"* Full Flow, Soft Day, Battery Saver or Minimum Viable Day. Mood and energy check-in, sleep/steps/water rings, weather, **"Right now"** (the next best step), today's focus, morning reset / evening wind-down, next meal, move, joy, habits, Bloom level. |
| **Plan** | Preset vs actual. Your original plan always stays visible. Move, skip, replace, reschedule or add notes without deleting anything. Day templates for work, WFH, weekend, gym and rest days, plus to-dos. |
| **Food** | Structure, not restriction. A regular eating rhythm built from what you already have (no shopping needed), **no eggs**, explicit portions, closest-meal fallbacks, hunger and fullness check-ins, the Snack Box (treats live here, on purpose), Craving SOS and the portion guide. |
| **Food → Family Kitchen** | The family cookbook: cooking basics, seasoning cheat sheets, 85+ dinners (chicken, beef, lamb, steak, tuna) for four, a 4-week rotation with shopping lists, and Mix & Match. Onion and garlic powder only, no alcohol, printable. |
| **Move** | Workouts matched to energy, time and equipment (low → gentle walk, medium → 15–20 min, high → 30–45 min). Lazy gym, incline walks, Pilates, dumbbell strength, period/crash mode, 15-minute emergency sessions, guided mode, and a curly-hair wash-day planner. |
| **Joy** | Hobbies as a real pillar. Suggestions by mood, energy and time, each with a 5-minute start, a practice session and a deep session, plus progression paths. |
| **Me** | **Bloom** (XP, levels, Seedling → Sanctuary, soft streaks, recovery wins, glow check-ins, achievements), weekly/monthly **Reviews**, **Health** (water, sleep, steps, supplements), **Habits** (soft streaks, planned vs actual), **Journal**, **Goals**, **Settings**. |
| **Reset** (top bar) | Recovery Mode for "I binged", "I skipped gym", "My room exploded", "I feel ugly", "I'm exhausted", "I wasted the day", overwhelmed, anxious, low and period days. Also breathing, grounding and 10-minute room resets. Recovering earns the most XP. |
| **Ask** (top bar) | Coach. Built-in answers work offline. One tap opens **ChatGPT** or **Claude** with a prompt that already knows your rules. |

## Connecting your apps

- **Apple Health**: Settings → Integrations has a step-by-step iOS Shortcut. It opens
  `…/#/import?steps=…&sleep=…&water=…` and the app logs it.
- **JustFit / MyNetDiary**: paste a session or daily summary in Settings → Integrations.
- **ChatGPT / Claude**: every AI button opens your own app with a ready-made prompt. No keys.
- **Optional in-app coach**: add `ANTHROPIC_API_KEY` in Vercel → Project → Settings →
  Environment Variables. Everything works without it.

## Tech

- Static PWA in `public/`: Preact + htm (vendored, so there's no CDN at runtime and no build step), IndexedDB, service worker.
- Deployed by Vercel (`vercel.json` → `outputDirectory: public`). `api/aura.js` is the optional coach; `api/index.js` is the legacy optional Supabase sync API.
- After adding or removing files in `public/`, run `node scripts/build-precache.mjs` (it updates the offline cache list).
- `ios/` holds the earlier native SwiftUI project (needs a Mac and Xcode). The PWA is the primary app.

```bash
cd public && python3 -m http.server 8765   # then open http://localhost:8765
```
