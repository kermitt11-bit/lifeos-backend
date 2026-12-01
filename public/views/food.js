// Food — "structure, not restriction".
// Routes: #/food (today), #/food/pantry, #/food/craving, #/food/craving/<id>
// (#/food/kitchen… is the family cookbook — KitchenView, a different module.)
//
// Her words: "Create my aesthetic meal plan… because I keep bingeing or just going
// for junk. Don't wanna buy new things, just wanna know how to use what I have and when."

import { html, useState } from "../lib/ui.js";
import { state, getDay, updateDay } from "../lib/store.js";
import { Card, Seg } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { go } from "../lib/router.js";
import { AiActions } from "../lib/ai.js";
import { MEAL_SLOTS, slotFor } from "../lib/profile.js";
import { fmtDate, fmtTime, pickDaily, energyFor } from "../lib/utils.js";
import { planDay, PLANNED_SLOTS } from "../lib/meal-engine.js";
import { RHYTHM_LINES, hungerLabel } from "../lib/food-data.js";
import { logsOn, ownSlotLog, pantryNames, slotLog } from "../lib/food-log.js";
import { Rhythm, rhythmStates } from "../lib/food-slots.js";
import { SnackBoxCard, WaterCard, PortionGuideCard } from "../lib/food-extras.js";
import { PantryScreen } from "../lib/food-pantry.js";
import { CravingHub, CravingFlow } from "../lib/food-craving.js";

export function FoodView({ path = [] }) {
  const sub = path[1];
  if (sub === "pantry") return html`<${PantryScreen} />`;
  if (sub === "craving") return path[2] ? html`<${CravingFlow} id=${path[2]} />` : html`<${CravingHub} />`;
  return html`<${TodayScreen} />`;
}

const ENERGY_OPTS = [
  { id: "low", label: "Low", emoji: "🌙" },
  { id: "medium", label: "Steady", emoji: "🌤" },
  { id: "high", label: "Glowing", emoji: "☀️" },
];

function TodayScreen() {
  const prefs = state.prefs.value;
  const showNumbers = !!prefs.showNumbers;
  const day = getDay();
  const energy = day.energy || "medium";
  const pantry = pantryNames();

  const pinned = {};
  for (const s of PLANNED_SLOTS) { const l = ownSlotLog(s.id); if (l && l.recipeId) pinned[s.id] = l.recipeId; }
  const plan = planDay(pantry, { energy, pinned });
  const { states, focus } = rhythmStates();
  const [open, setOpen] = useState(focus ? focus.id : null);

  const logs = logsOn().filter((l) => l.status === "eaten");
  const nourished = MEAL_SLOTS.filter((s) => states[s.id] === "eaten").length;
  const focusPick = focus && plan[focus.id];
  const totals = logs.reduce((t, l) => ({ kcal: t.kcal + (Number(l.kcal) || 0), protein: t.protein + (Number(l.protein) || 0) }), { kcal: 0, protein: 0 });

  function openSlot(id) {
    setOpen(id);
    requestAnimationFrame(() => document.getElementById("food-slot-" + id)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  const aiContext = {
    time: fmtTime(new Date()),
    "next slot": focus ? `${focus.label} (${focus.time})` : "day done",
    energy: energyFor(energy).label,
    pantry: pantry.length ? pantry : "nothing listed yet",
    "eaten today": logs.map((l) => `${slotFor(l.slot)?.label || l.slot}: ${l.name}`),
  };

  return html`<section class="screen food">
    <header class="hero food-hero">
      <div class="hero-row">
        <div>
          <p class="eyebrow">${fmtDate(new Date(), { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 class="display">Nourish</h1>
          <p class="food-hero-em">structure, not restriction</p>
        </div>
        <button class="icon-btn food-hero-btn" onClick=${() => go("food/pantry")} aria-label="Pantry">${icon("pantry", 20)}</button>
      </div>
      <p class="hero-sub">${pickDaily(RHYTHM_LINES, "food-line")}</p>
    </header>

    <div class="card gradient-dawn food-strip">
      <div class="row-flex between">
        <span class="card-kicker">${focus ? (states[focus.id] === "now" ? "Right now" : "Coming up") : "Today"}</span>
        <span class="small muted">${nourished} of ${MEAL_SLOTS.length} nourished</span>
      </div>
      <button class="food-strip-main" onClick=${() => focus && openSlot(focus.id)} disabled=${!focus}>
        <span class="food-strip-title">${focus ? html`${focus.label} <em>· ${focus.time}</em>` : html`All done for <em>today</em> 🤍`}</span>
        <span class="food-strip-pick">${focus
          ? focus.kind === "treat" ? "Your Snack Box — a treat, portioned" : focusPick ? `${focusPick.recipe.emoji} ${focusPick.recipe.name}${focusPick.ready ? " · ready ✓" : ""}` : ""
          : "Rest, water, and a calm evening. Tomorrow's rhythm is ready when you are."}</span>
      </button>
      <div class="food-strip-dots">
        ${MEAL_SLOTS.map((s) => html`<button key=${s.id} class=${"food-dot is-" + states[s.id]} onClick=${() => openSlot(s.id)} aria-label=${s.label}>
          <span>${states[s.id] === "eaten" ? icon("check", 14) : s.emoji}</span></button>`)}
      </div>
      <div class="food-energy">
        <span class="field-label">Cooking energy</span>
        <${Seg} options=${ENERGY_OPTS} value=${energy === "depleted" ? "low" : energy} onChange=${(id) => updateDay({ energy: id })} />
      </div>
      ${showNumbers && totals.kcal > 0 && html`<p class="xs faint food-totals">≈ ${totals.kcal.toLocaleString("en-GB")} kcal · ${totals.protein} g protein logged</p>`}
    </div>

    <button class="food-sos" onClick=${() => go("food/craving")}>
      <span class="food-sos-ico">${icon("sos", 24)}</span>
      <span class="food-sos-text">
        <span class="food-sos-title">Craving SOS</span>
        <span class="food-sos-sub">Sweet, salty, bored, "already ate"… let's decide on purpose.</span>
      </span>
      <span class="food-sos-chev">${icon("chev", 18)}</span>
    </button>

    <section class="section">
      <div class="section-head"><h2 class="section-title">Today's rhythm</h2><span class="muted small">every ~3 hours</span></div>
      ${!pantry.length && html`<button class="card tone-sage pad-sm tappable food-nudge-pantry" onClick=${() => go("food/pantry")}>
        <span class="food-nudge-emoji">🧺</span>
        <span class="row-text"><span class="row-title">Tell me what's in your kitchen</span>
          <span class="row-sub">Then every suggestion uses what you already have — no shopping.</span></span>
        <span class="row-chev">${icon("chev", 18)}</span>
      </button>`}
      <${Rhythm} plan=${plan} open=${open} setOpen=${setOpen} showNumbers=${showNumbers} energy=${energy} />
      <p class="food-rules-line">🌿 Your rules are built in: no eggs, ever · explicit portions · treats live in the Snack Box.</p>
    </section>

    <${SnackBoxCard} showNumbers=${showNumbers} />

    <div class="food-duo">
      <${WaterCard} />
      <button class="card tone-sage tappable food-link" onClick=${() => go("food/pantry")}>
        <span class="card-kicker">${icon("pantry", 14)} Pantry</span>
        <span class="food-link-title">${pantry.length ? `${pantry.length} thing${pantry.length === 1 ? "" : "s"} in` : "Empty for now"}</span>
        <span class="small muted">${pantry.length ? "What can I make?" : "Tap what you already have"}</span>
      </button>
    </div>

    <${PortionGuideCard} />

    <section class="section">
      <div class="section-head"><h2 class="section-title">Logged today</h2>${logs.length > 0 && html`<span class="muted small">${logs.length} so far</span>`}</div>
      ${logs.length
        ? html`<div class="list-group">${logs.map((l) => html`<div key=${l.id} class="row food-log-row">
            <span class="row-ico">${slotFor(l.slot)?.emoji || "🍽"}</span>
            <span class="row-text">
              <span class="row-title">${l.name}</span>
              <span class="row-sub">${slotFor(l.slot)?.label || "Extra"}${l.at ? " · " + fmtTime(l.at) : ""}${l.hungerBefore ? ` · hunger ${l.hungerBefore}${l.fullnessAfter ? " → " + l.fullnessAfter : ""}` : ""}</span>
            </span>
            ${l.source === "mynetdiary" ? html`<span class="tag sky">MyNetDiary</span>` : showNumbers && l.kcal ? html`<span class="xs faint">${l.kcal} kcal</span>` : null}
          </div>`)}</div>`
        : html`<p class="muted small food-empty-line">Nothing logged yet — tap <strong>Eaten</strong> on a slot above. Meals logged in MyNetDiary show up here too.</p>`}
    </section>

    <button class="card tone-peach tappable food-kitchen" onClick=${() => go("food/kitchen")}>
      <span class="food-kitchen-emoji">👩🏽‍🍳</span>
      <span class="row-text">
        <span class="food-link-title">Family Kitchen</span>
        <span class="small muted">Cookbook, basics & seasoning cheat sheets</span>
      </span>
      <span class="row-chev">${icon("chev", 18)}</span>
    </button>

    <${Card} tone="lavender">
      <p class="card-kicker">${icon("spark", 14)} Build a meal with AI</p>
      <p class="small muted food-ai-sub">Opens ChatGPT or Claude with your pantry, your rules and what you've eaten today already written in.</p>
      <${AiActions} kind="food" context=${aiContext} />
    </${Card}>
  </section>`;
}
