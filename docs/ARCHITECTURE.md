# Life Bloom — architecture & contracts

Life Bloom is a calm, adaptive personal life system (PWA) for one person: plan, nourish,
move, play, recover and bloom. **Read this whole file before changing anything.** Future
sessions: build on this, don't start a new app.

## Who it's for (the product brief)

Gathered from the owner's own requests across many build sessions:

- 23, lives in Tottenham, London. iPhone only, **no Mac**. Wants **zero setup work**: "it
  should just save and remember". UK English, metric units, °C, Monday-first weeks.
- **Pinterest aesthetic**: warm cream, sage, blush, lavender, peach; serif headings
  (Fraunces, italic accents); rounded cards, calm spacing, gentle motion only. She
  explicitly rejected dark/cyberpunk/terminal looks. Night mode = warm cocoa.
- Goals: feel good in her body **without obsessing**, break **binge cycles** with
  structure (not restriction), a structured life that **bends instead of breaks**,
  productivity/career, a calm organised room, confidence/glow-up, balancing family,
  work, gym and creative life.
- Core struggles (not knowledge): spiralling, overwhelm, all-or-nothing thinking,
  losing momentum after one bad meal/day.
- Her brain works best with: visual systems, progression (XP, levels, stages),
  low-friction routines, recovery from bad days, structure without rigidity,
  **"what should I do right now?"** next-action guidance, environment as regulation.
- Tone: "a calm RPG instead of a guilt simulator". Never shame. Never diet culture
  (no "cheat", "bad food", "earn it", "burn it off", "guilt-free" is fine only for the
  snack box). One off moment changes nothing. Recovery is progress and earns the most XP.

### Non-negotiables (from her master prompt)
1. The original plan always stays visible. Items can be moved, skipped, replaced or
   rescheduled **without deleting the original**.
2. The system supports recovery after off days.
3. Calm, elegant, iPhone-friendly.
4. **Hobbies are a major pillar, equal to food and workouts.**
5. Never shame. Never rigid or overwhelming.

### Food rules (personal)
**No eggs, ever** (incl. mayo/aioli/meringue/egg wash). Approved food categories only.
Treats only in the **Snack Box** slot, portioned. Explicit portions always. Fallback to
the closest meal when ingredients are incomplete (+ "missing: …"). Short realistic steps.
Regular eating every ~3h — never suggest skipping a meal or "making up for" eating.
She doesn't want to buy new things: "how to use what I have and when".

### Family kitchen rules (the household cookbook)
Family of 4, UK. **No fresh onion of any kind → onion powder. No fresh garlic → garlic
powder.** No alcohol. No eggs. Simple, cheap, non-niche, no cheffy techniques.
Turkish/Mediterranean flavours welcome (pul biber, dried mint, kofta, bulgur).

### Integrations she asked for
MyNetDiary, JustFit, Apple Health, ChatGPT. There are no public web APIs for these, so:
- **Apple Health / JustFit** → iOS Shortcut opens `…/#/import?steps=6400&sleep=7.5&water=1250&workout=Pilates&minutes=30`
  (handled in `app.js`), or paste-import in Settings.
- **MyNetDiary** → paste the daily summary text in Settings → parsed into meal logs.
- **ChatGPT / Claude** → every AI feature has "ChatGPT" / "Claude" buttons that open her
  own app with a fully-written prompt (her rules + today's context). No keys needed.
- Optional in-app coach: `api/aura.js` (Claude) activates only if `ANTHROPIC_API_KEY` is set
  on the Vercel project. The UI auto-detects via `GET /api/aura → {ai:true|false}`.

## Stack

- No build step. Static PWA in `public/`, deployed by Vercel (`vercel.json → outputDirectory: public`).
- Preact + hooks + htm **vendored** at `public/vendor/preact-htm.js` (import via `lib/ui.js`).
  **Never import from a CDN at runtime.** (Google Fonts CSS is the one exception; it's cached by the SW.)
- IndexedDB (`lib/db.js`, DB `lifeos`, v3). Upgrades only add stores; data from v1/v2 survives.
- Service worker `sw.js`: precaches everything in `precache.json` (regenerate with
  `node scripts/build-precache.mjs` after adding/removing files), stale-while-revalidate after.
- Hash router (`lib/router.js`): `#/food/kitchen/recipe/abc?x=1` → `route.value = {path:[...], query:{}}`.

## Files and ownership

```
public/
  app.js                 shell: boot, onboarding, topbar (Reset, Ask), floating tab bar, routing, deep-link import
  index.html styles.css  design system + links every /styles/<module>.css
  sw.js manifest.webmanifest precache.json vendor/ icons/
  lib/
    ui.js        html, render, hooks (useState, useEffect, useMemo, useRef, useCallback, Component…)
    signal.js    tiny reactive value {value, peek(), subscribe()}
    db.js        IndexedDB
    store.js     state + upsert/remove/getDay/updateDay/bumpDay/setPrefs  ← THE data API
    router.js    route signal, go(path, query), back(), href()
    toast.js     toast(text, {tone:"bloom"|"default", icon})
    bloom.js     XP engine: award(kind, opts), levelInfo(), stageFor(), streakOf(kind), …
    profile.js   FOOD_RULES, KITCHEN_RULES, BANNED_INGREDIENTS, hasBannedIngredient(), MEAL_SLOTS, HOME, EQUIPMENT, VOICE, profileText()
    utils.js     dates (dateKey, parseKey, addDays, startOfWeek[Mon]…), MOODS, ENERGY, DAY_TYPES, HEALTH_MODES, DAY_MODES, pickDaily, softStreak, fmt*
    components.js Hero, SubHeader, Section, Card, Ring, Bar, Chip, ChipRow, Seg, Checklist, Sheet, Empty, Stepper, Scale, Toggle, Field, Timer, Stat, MiniBars, Row
    icons.js     icon(name, size) — line icons (home plan food move joy me spark moon plus check x chev back drop bed steps heart leaf clock book chart gear flame pantry timer swap skip note print share search cart sun cloud wind sos link edit trash star bag room brain menu)
    ai.js        AI_TASKS, buildPrompt(kind, context, extra), AiActions component, askAura(), chatGPTUrl(), claudeUrl(), copyText()
    haptic.js install.js
  views/   one file per screen (see routes)
  styles/  one CSS file per module
api/
  index.js   optional Supabase sync API (legacy)
  aura.js    optional Claude coach endpoint
```

| Module | Owns |
|---|---|
| Home / Daily Flow | `views/home.js`, `lib/flow.js`, `styles/home.css` |
| Plan | `views/plan.js`, `lib/plan-data.js`, `styles/plan.css` |
| Food | `views/food.js`, `lib/food-data.js`, `lib/meal-engine.js`, `styles/food.css` |
| Kitchen (family cookbook) | `views/kitchen.js`, `lib/cookbook/{index,basics,seasonings,plans}.js`, `styles/kitchen.css` |
| Kitchen meals data | `lib/cookbook/meals-{chicken,beef,lamb,steak,tuna}.js` |
| Move | `views/move.js`, `lib/move-data.js`, `styles/move.css` |
| Joy (hobbies) | `views/joy.js`, `lib/joy-data.js`, `styles/joy.css` |
| Reset (recovery + room) | `views/reset.js`, `lib/reset-data.js`, `styles/reset.css` |
| Me / Bloom / Reviews | `views/me.js`, `views/bloom.js`, `views/reviews.js`, `lib/insights.js`, `styles/me.css` |
| Body & mind | `views/health.js`, `views/habits.js`, `views/journal.js`, `views/goals.js`, `views/sheets.js`, `styles/body.css` |
| Settings & AI | `views/settings.js`, `views/ask.js`, `api/aura.js`, `package.json`, `styles/settings.css` |
| Foundation (shell) | everything else |

## Routes

| Route | View export | Notes |
|---|---|---|
| `#/home` | `HomeView` | Daily Flow |
| `#/plan?date=YYYY-MM-DD` | `PlanView` | preset vs actual + to-dos |
| `#/food`, `#/food/pantry`, `#/food/craving`, `#/food/craving/<id>` | `FoodView` | reads `path[1..]` |
| `#/food/kitchen…` | `KitchenView` (views/kitchen.js) | `kitchen/recipe/<id>`, `kitchen/basics/<id>`, `kitchen/seasonings`, `kitchen/plan`, `kitchen/mix`, `kitchen/shopping` |
| `#/move`, `#/move/<workoutId>` | `MoveView` | |
| `#/joy`, `#/joy/<hobbyRefId>` | `JoyView` | |
| `#/me` | `MeView` | hub |
| `#/me/bloom` `#/me/reviews` | `BloomView`, `ReviewsView` | |
| `#/me/health` `#/me/habits` `#/me/journal` `#/me/goals` | `HealthView` `HabitsView` `JournalView` `GoalsView` | |
| `#/me/settings` | `SettingsView` | |
| `#/reset`, `#/reset/<pathwayId>`, `#/reset/breathe`, `#/reset/ground`, `#/reset/room`, `#/reset/room/<flowId>` | `ResetView` | |
| `#/ask` | `AskView` | coach |
| `#/import?…` | (app.js) | Shortcut deep link |

Every view is `export function XView({ path, query })`. `path` is the array of segments, e.g. `["food","kitchen","recipe","lemon-chicken"]`.

Recovery pathway ids (used for deep links from anywhere): `binge`, `skipped-gym`,
`room`, `ugly`, `exhausted`, `wasted-day`, `overwhelmed`, `anxious`, `low`, `period`.
Room flow ids: `reset-10`, `desk`, `night`, `rescue`.

## Data API (lib/store.js)

```js
import { state, upsert, upsertMany, remove, byId, getDay, updateDay, bumpDay, setPrefs, setPref } from "../lib/store.js";
state.<collection>.value            // array of records (read in render; the App re-renders on any change)
await upsert("workouts", {...})     // insert/update by id (id auto), adds createdAt/updatedAt
await remove("workouts", id)
getDay()                            // today's day record (or {id}) ; getDay("2026-12-01")
await updateDay({ mood: "calm" })   // merge into today's day record
await bumpDay("waterMl", 250)
state.prefs.value.userName / .targets {waterMl, sleepH, steps, glassMl} / .equipment / .showNumbers / .washDay / .themePref
```

### Collection shapes (cross-module contracts — keep them)

- **days** `{ id:"YYYY-MM-DD", dayType, mode:"flow"|"soft"|"battery"|"mvd", modeLocked, mood (MOODS id), energy (ENERGY id), health (HEALTH_MODES id), focus, morning:{stepId:true}, evening:{stepId:true}, mvd:{itemId:true}, waterMl, sleepH, steps, glow:{skin,hair,confidence,energy 1–5}, notes, checkinAt }`
- **planBlocks** `{ id, date, kind:"preset"|"actual", presetId (actual→its original preset block), start:"HH:MM", end:"HH:MM", title, area:"care"|"food"|"move"|"joy"|"work"|"home"|"rest"|"social"|"learn", status:"planned"|"done"|"skipped"|"moved"|"replaced", note, emoji }`
  — preset blocks are never deleted when changed; moving/replacing creates an `actual` block that references `presetId` and marks the preset `moved`/`replaced`.
- **tasks** (v1 shape) `{ id, title, notes, dueDate (ISO), priority 0–3, category, estimateMinutes, completed, completedAt }`
- **mealLogs** `{ id, date, slot (MEAL_SLOTS id), name, status:"planned"|"eaten"|"skipped", recipeId, portion, hungerBefore 1–10, fullnessAfter 1–10, kcal, protein, source:"app"|"mynetdiary", at, note }`
- **pantry** `{ id, name (lowercase canonical, e.g. "chicken breast"), category:"protein"|"carb"|"veg"|"fruit"|"dairy"|"fat"|"sauce"|"snack"|"drink", location:"fridge"|"freezer"|"cupboard", qty }`
- **groceries** `{ id, name, qty, aisle, done, source }`
- **workouts** `{ id, date, name, mode, energy, minutes, exercises:[{name, reps}], kcal, source:"app"|"justfit"|"shortcut", done }`
- **hobbies** `{ id, refId (catalogue id), name, emoji, category:"creative"|"skill"|"restorative"|"social", level, startedAt, minutesTotal }`
- **hobbyLogs** `{ id, hobbyId, refId, date, minutes, kind:"5min"|"practice"|"deep", note }`
- **healthLogs** `{ id, date, type:"supplement"|"weight"|"cycle"|"symptom", name, value }`
- **recoveries** `{ id, date, pathway, done:{stepId:true}, startedAt, completedAt }`
- **reviews** `{ id:"week:2026-W48"|"month:2026-12", period, key, wins, friction, patterns, upgrade, note, aiSummary }`
- **favorites** `{ id:"<kind>:<refId>", kind:"recipe"|"meal"|"workout"|"hobby", refId }`
- **moods** (v1) `{ id, date (ISO), score 0–10, energy 0–10, stress 0–10, moodId, notes }`
- **entries** (journal, v1) `{ id, date, title, body, moodScore, gratitude[], highlights[], challenges, tomorrowFocus, tags[] }`
- **habits / habitLogs** (v1) `{ id, name, icon, color, frequency, targetPerWeek, description }` / `{ id, habitId, date (ISO), completed }`
- **xp** (bloom.js only writes) `{ id, kind, xp, label, date, at, meta }`

## XP (lib/bloom.js)

```js
import { award } from "../lib/bloom.js";
await award("move", { dedupeKey: `move:${dateKey()}:${workoutId}` });   // +15, toast shown
await award("recovery", { label: "Recovered after a binge" });          // +25 — the most valuable
```
Kinds: checkin water meal snackbox move joy habit task plan journal room sleep recovery review glow win.
Always pass a `dedupeKey` for anything that can be toggled, so un-ticking/re-ticking can't farm XP.
XP never goes down. Don't award for skipping meals, ever.

## Design system (styles.css) — use these, don't reinvent

Tokens: `--bg --surface --surface-2 --ink --ink-2 --ink-3 --line --track`,
colours `--sage --blush --lavender --peach --sky --butter` each with `-soft` and `-mist`,
`--r-xl --r-lg --r --r-sm`, `--shadow-sm --shadow --shadow-lg`, `--serif --sans`, `--ease`.
**Coloured text must use the text-safe shades** `--sage-ink --blush-ink --lavender-ink --peach-ink --sky-ink --butter-ink`
(≥4.5:1 on their `-soft`/`-mist` tints in both themes); the mid-tones (`--sage`, `--peach`…) are for fills, icons and
rings only. Text on a filled button uses `--on-accent` (sage fills) or `--on-tint` (blush/lavender fills) — never `#fff`.
`--ink-3` is for decoration/secondary metadata only; informational text uses `--ink-2`. Tap targets ≥ 36px.
`.empty` is reserved (empty states) — don't reuse it for chart cells.

Classes: `.screen` (page wrapper, flex column gap 18), `.display` (+ `em` italic sage, `.sm`, `.xs`),
`.eyebrow`, `.title`, `.kicker`, `.card` (+ `.tone-sage|blush|lavender|peach|sky|butter|ink`,
`.gradient-dawn`, `.gradient-sage`, `.pad-sm`, `.flat`, `.tappable`), `.card-head`, `.card-kicker`,
`.card-title`, `.card-sub`, `.grid-2`, `.grid-3`, `.stack`, `.row-flex(.between)`, `.scroll-x`,
`.chip-row`, `.chip-wrap`, `.btn` (+ `.sm .lg .block .sage .blush .lav .soft .ghost .danger`), `.link`,
`.icon-btn`, `.chip(.active .sm)`, `.tag(.sage .blush .lav .peach .butter .sky)`, `.seg`, `.row`,
`.list-group`, `.checklist`, `.field`, `.toggle-row`, `.stepper`, `.scale`, `.timer`, `.empty`,
`.stat`, `.minibars`, `.muted`, `.faint`, `.small`, `.xs`, `.serif`, `.no-print`.

Module CSS goes in `styles/<module>.css`, prefixed with the module name (`.home-…`, `.food-…`)
and must use the tokens above (so dark mode works for free). Mobile-first at 390px width.

## Rules for contributors

- Only edit files your module owns. Need a foundation change? Say so; don't edit it.
- No eggs in any food content. No fresh onion/garlic or alcohol in family-kitchen content.
- UK English (colour, flavour, favourite, mince, courgette, aubergine, coriander, chilli). Metric.
- Keep any single file under ~700 lines: split big content into data files.
- Never shame, never diet-culture language. Every empty state is warm and gives one easy action.
- Test in a real browser (Playwright, 390×844) with zero console errors before calling it done.
