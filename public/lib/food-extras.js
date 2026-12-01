// Food · supporting cards: Snack Box (treats on purpose), water, portion guide,
// hunger scale. Shared by the Today screen and the craving flows.

import { html, useState } from "./ui.js";
import { state, getDay, bumpDay } from "./store.js";
import { Sheet } from "./components.js";
import { icon } from "./icons.js";
import { award } from "./bloom.js";
import { dateKey, fmtMl } from "./utils.js";
import { suggestTreats } from "./meal-engine.js";
import { SNACK_BOX_RULES, PORTION_GUIDE, PORTION_NOTE, HUNGER_SCALE, HUNGER_SWEET_SPOT } from "./food-data.js";
import { logTreat, todaysTreat, pantryNames } from "./food-log.js";

/* ───────── Snack Box ───────── */

export function SnackBoxCard({ showNumbers }) {
  const [pick, setPick] = useState(null);
  const treats = suggestTreats(pantryNames());
  const today = todaysTreat();
  const todayId = today ? String(today.recipeId || "").replace("treat:", "") : null;
  return html`<div class="card food-snackbox" id="food-snackbox">
    <div class="card-head">
      <span class="card-kicker">🍫 Snack Box · 20:30</span>
      ${today ? html`<span class="tag sage">${icon("check", 12)} enjoyed</span>` : html`<span class="tag blush">1 a day</span>`}
    </div>
    <h3 class="food-snack-title">Treats live here, <em>on purpose.</em></h3>
    <p class="card-sub">Portioned, planned, enjoyed — guilt-free, with nothing to make up for.</p>
    ${today && html`<div class="food-treat-today">
      <span class="food-treat-today-emoji">${treats.find((t) => t.treat.id === todayId)?.treat.emoji || "🍫"}</span>
      <span class="row-text"><span class="row-title">Today: ${today.name}</span><span class="row-sub">${today.portion}</span></span>
    </div>`}
    <div class="food-treats" role="list">
      ${treats.map(({ treat, inPantry }) => html`
        <button key=${treat.id} role="listitem" class=${`food-treat ${inPantry ? "have" : ""} ${todayId === treat.id ? "on" : ""}`} onClick=${() => setPick(treat)}>
          <span class="food-treat-emoji">${treat.emoji}</span>
          <span class="food-treat-name">${treat.name}</span>
          <span class="food-treat-portion">${treat.portion}</span>
          ${inPantry && html`<span class="food-treat-have">in your cupboard</span>`}
        </button>`)}
    </div>
    <ul class="food-rules">${SNACK_BOX_RULES.map((r) => html`<li key=${r}>${r}</li>`)}</ul>
    ${pick && html`<${TreatSheet} treat=${pick} showNumbers=${showNumbers} onClose=${() => setPick(null)} />`}
  </div>`;
}

export function TreatSheet({ treat, onClose, showNumbers, onDone }) {
  const today = todaysTreat();
  const replacing = today && today.recipeId !== `treat:${treat.id}`;
  async function enjoy() { await logTreat(treat); onClose(); onDone && onDone(); }
  return html`<${Sheet} title="Snack Box" onClose=${onClose}>
    <div class="food-treat-hero">
      <span class="food-treat-big">${treat.emoji}</span>
      <p class="food-treat-hero-name">${treat.name}</p>
      <p class="food-treat-hero-portion">${treat.portion}</p>
      ${showNumbers && treat.kcal && html`<p class="xs faint">≈ ${treat.kcal} kcal</p>`}
    </div>
    <p class="food-tip">💡 ${treat.tip}</p>
    <ul class="food-rules">${SNACK_BOX_RULES.map((r) => html`<li key=${r}>${r}</li>`)}</ul>
    ${replacing && html`<p class="small muted">This becomes today's Snack Box instead of ${today.name.toLowerCase()}.</p>`}
    <button class="btn blush lg block" onClick=${enjoy}>Enjoying it, on purpose ✓</button>
    <p class="xs faint center">Treats are part of the plan — not a slip from it.</p>
  </${Sheet}>`;
}

/* ───────── Water ───────── */

export function WaterCard() {
  const t = state.prefs.value.targets || {};
  const glass = Number(t.glassMl) || 250;
  const target = Number(t.waterMl) || 2000;
  const ml = Number(getDay().waterMl) || 0;
  const total = Math.max(1, Math.round(target / glass));
  const glasses = Math.floor(ml / glass);
  async function add() {
    await bumpDay("waterMl", glass);
    const n = Math.floor((ml + glass) / glass);
    await award("water", { dedupeKey: `water:${dateKey()}:${n}` });
  }
  return html`<div class="card tone-sky food-water">
    <div class="row-flex between">
      <span class="card-kicker">${icon("drop", 14)} Water</span>
      <span class="small muted">${fmtMl(ml)} / ${fmtMl(target)}</span>
    </div>
    <div class="food-drops" aria-label=${`${glasses} of ${total} glasses`}>
      ${Array.from({ length: Math.max(total, glasses) }, (_, i) => html`<span key=${i} class=${"food-drop " + (i < glasses ? "on" : "")}>${icon("drop", 18)}</span>`)}
    </div>
    <div class="row-flex">
      <button class="btn sm food-water-add" onClick=${add}>${icon("plus", 15)} Glass</button>
      ${ml > 0 && html`<button class="icon-btn sm" aria-label="Remove a glass" onClick=${() => bumpDay("waterMl", -glass)}>−</button>`}
      <span class="xs faint">${glass} ml a glass</span>
    </div>
  </div>`;
}

/* ───────── Portion guide ───────── */

export function PortionGuideCard() {
  return html`<div class="card food-portions">
    <div class="card-head"><span class="card-kicker">✋ Portion guide</span><span class="xs faint">per meal</span></div>
    <h3 class="food-snack-title">Your hands are the <em>measuring cups.</em></h3>
    <div class="food-plate-wrap">
      <div class="food-plate" aria-hidden="true">
        <span class="food-plate-veg">🥦</span><span class="food-plate-pro">🍗</span><span class="food-plate-carb">🍚</span>
        <span class="food-plate-fat">🫒</span>
      </div>
      <ul class="food-plate-legend">
        <li><i class="sw veg"></i><span><strong>½ veg</strong> 2 cupped hands</span></li>
        <li><i class="sw pro"></i><span><strong>¼ protein</strong> 1 palm</span></li>
        <li><i class="sw carb"></i><span><strong>¼ carbs</strong> 1 fist</span></li>
        <li><i class="sw fat"></i><span><strong>+ fats</strong> 1 thumb</span></li>
      </ul>
    </div>
    <div class="food-hands">
      ${PORTION_GUIDE.map((p) => html`<div key=${p.id} class=${"food-hand tone-" + p.tone}>
        <span class=${"food-hand-shape " + p.id}><span>${p.emoji}</span></span>
        <span class="food-hand-text"><strong>${p.label}</strong><span class="food-hand-size">${p.hand}</span>
          <span class="xs muted">${p.amount}</span></span>
      </div>`)}
    </div>
    <p class="small muted">${PORTION_NOTE}</p>
  </div>`;
}

/* ───────── Hunger scale ───────── */

export function HungerScaleCard() {
  return html`<div class="card food-hunger">
    <div class="card-head"><span class="card-kicker">🌡 Hunger scale</span><span class="xs faint">1 → 10</span></div>
    <div class="food-hunger-bar" aria-hidden="true">
      ${HUNGER_SCALE.map((h) => html`<span key=${h.n} class=${"food-hunger-seg n" + h.n + (h.n >= HUNGER_SWEET_SPOT.from && h.n <= HUNGER_SWEET_SPOT.to ? " sweet" : "")}>${h.n}</span>`)}
    </div>
    <div class="food-hunger-sweet"><span>eat ~3–4</span><span class="food-hunger-arrow">sweet spot</span><span>stop ~6–7</span></div>
    <ul class="food-hunger-list">
      ${HUNGER_SCALE.map((h) => html`<li key=${h.n} class=${h.n >= HUNGER_SWEET_SPOT.from && h.n <= HUNGER_SWEET_SPOT.to ? "sweet" : ""}>
        <span class="food-hunger-n">${h.n}</span><span><strong>${h.label}</strong> <span class="muted">· ${h.sub}</span></span></li>`)}
    </ul>
  </div>`;
}
