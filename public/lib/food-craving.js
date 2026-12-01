// Food · Craving SOS — a grid of decision flows, then a calm tap-through screen.
// Protein first, water + a pause, honour real hunger, treats portioned in the
// Snack Box, and always: "you haven't ruined anything".

import { html, useState } from "./ui.js";
import { SubHeader, Timer, Empty } from "./components.js";
import { icon } from "./icons.js";
import { go } from "./router.js";
import { toast } from "./toast.js";
import { award } from "./bloom.js";
import { dateKey, nowMinutes, pickDaily } from "./utils.js";
import { CRAVING_TREES, cravingTree, CRAVING_CLOSERS } from "./food-cravings.js";
import { treatById } from "./food-data.js";
import { rescueFor, slotForTime } from "./meal-engine.js";
import { pantryNames, todaysTreat } from "./food-log.js";
import { RecipeBits } from "./food-slots.js";
import { TreatSheet, HungerScaleCard } from "./food-extras.js";

export function CravingHub() {
  return html`<section class="screen food">
    <${SubHeader} title="Craving" italic="SOS" sub="Decide on purpose — nothing is off limits." backTo="food" />
    <div class="card gradient-dawn food-sos-intro">
      <p class="food-sos-breathe">Breathe first.</p>
      <p class="muted">A craving is information, not an emergency — and you're not in trouble. Pick what feels closest and we'll work it out together.</p>
    </div>
    <div class="food-trees">
      ${CRAVING_TREES.map((t) => html`<button key=${t.id} class=${"food-tree tone-" + t.tone} onClick=${() => go(["food", "craving", t.id])}>
        <span class="food-tree-emoji">${t.emoji}</span>
        <span class="food-tree-title">${t.title}</span>
        <span class="food-tree-blurb">${t.blurb}</span>
      </button>`)}
    </div>
    <${HungerScaleCard} />
    <p class="food-closer">You haven't ruined anything. 🤍</p>
  </section>`;
}

function RescueBlock() {
  const slot = slotForTime(nowMinutes());
  const r = rescueFor(slot.id, pantryNames());
  if (!r) return null;
  return html`<div class="food-flow-extra">
    <div class="food-mini-head"><span class="food-swap-emoji">${r.recipe.emoji}</span>
      <div><p class="kicker">Your 2-minute option · ${slot.label}</p><p class="food-mini-name">${r.recipe.name}</p></div></div>
    <${RecipeBits} recipe=${r.recipe} ready=${r.ready} missing=${r.missing} />
  </div>`;
}

function TreatBlock({ id, onLogged }) {
  const [open, setOpen] = useState(false);
  const treat = treatById(id);
  if (!treat) return null;
  const today = todaysTreat();
  const isToday = today && today.recipeId === `treat:${treat.id}`;
  return html`<div class="food-flow-extra food-flow-treat">
    <div class="food-mini-head"><span class="food-swap-emoji">${treat.emoji}</span>
      <div><p class="kicker">Snack Box portion</p><p class="food-mini-name">${treat.name}</p></div></div>
    <p class="food-portion-text">${treat.portion}</p>
    ${today && !isToday && html`<p class="small muted">Today's Snack Box was ${today.name.toLowerCase()}. If you still want something, a proper snack with protein is lovely too — or swap the Snack Box to this. Either is fine.</p>`}
    ${isToday
      ? html`<p class="small food-ok">${icon("check", 14)} Logged as today's Snack Box. Enjoy it slowly.</p>`
      : html`<button class="btn blush block" onClick=${() => setOpen(true)}>Have it — Snack Box style</button>`}
    ${open && html`<${TreatSheet} treat=${treat} onClose=${() => setOpen(false)} onDone=${onLogged} />`}
  </div>`;
}

export function CravingFlow({ id }) {
  const tree = cravingTree(id);
  const [trail, setTrail] = useState(tree ? [tree.steps[0].id] : []);
  if (!tree) {
    return html`<section class="screen food">
      <${SubHeader} title="Craving" italic="SOS" backTo="food/craving" />
      <${Empty} emoji="🌿" title="That one wandered off" sub="Pick the craving that feels closest." action="See all cravings" onAction=${() => go("food/craving")} />
    </section>`;
  }
  const curId = trail[trail.length - 1];
  const done = curId === "end";
  const step = done ? null : tree.steps.find((s) => s.id === curId) || tree.steps[0];
  const idx = step ? tree.steps.indexOf(step) : -1;
  const last = step && (step.end || idx === tree.steps.length - 1);

  function goTo(to) {
    if (to === "end") award("win", { dedupeKey: `craving:${dateKey()}:${tree.id}`, label: "Paused with a craving" });
    setTrail((t) => [...t, to]);
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  }
  const next = () => goTo(last ? "end" : tree.steps[idx + 1].id);
  const backStep = () => setTrail((t) => (t.length > 1 ? t.slice(0, -1) : t));

  return html`<section class=${"screen food food-flow tone-" + tree.tone}>
    <${SubHeader} title=${tree.title} backTo="food/craving" right=${html`<span class="food-flow-emoji">${tree.emoji}</span>`} />
    ${trail.length === 1 && html`<p class="food-flow-intro">${tree.intro}</p>`}
    <div class="food-flow-dots" aria-hidden="true">
      ${trail.map((s, i) => html`<span key=${i} class=${"on " + (i === trail.length - 1 ? "cur" : "")}></span>`)}
      ${!done && html`<span></span>`}
    </div>

    ${done
      ? html`<div class="card pad-lg gradient-sage food-end" key="end">
          <span class="food-end-emoji">🤍</span>
          <h2 class="food-step-title">You checked in with yourself</h2>
          <p class="food-step-body">${pickDaily(CRAVING_CLOSERS, tree.id)}</p>
          <div class="stack">
            <button class="btn sage lg block" onClick=${() => go("food")}>Back to today's rhythm</button>
            <button class="btn ghost block" onClick=${() => go("food/craving")}>A different craving</button>
          </div>
        </div>`
      : html`<div class=${"card pad-lg food-step tone-" + tree.tone} key=${curId}>
          <p class="kicker">Step ${trail.length}</p>
          <h2 class="food-step-title">${step.title}</h2>
          <p class="food-step-body">${step.body}</p>
          ${step.timer && html`<div class="food-step-timer"><${Timer} minutes=${step.timer} label=${`Start ${step.timer}-min pause`}
            onDone=${() => toast("Pause done — how does it feel now? 🤍")} /></div>`}
          ${step.rescue && html`<${RescueBlock} />`}
          ${step.treat && html`<${TreatBlock} id=${step.treat} onLogged=${() => goTo("end")} />`}
          ${step.link && html`<button class="btn ghost sm food-flow-link" onClick=${() => go(step.link.to)}>${step.link.label} ${icon("chev", 14)}</button>`}
          <div class="food-options">
            ${step.options
              ? step.options.map((o) => html`<button key=${o.label} class="food-option" onClick=${() => goTo(o.to)}>${o.label}<span>${icon("chev", 16)}</span></button>`)
              : html`<button class="btn lg block" onClick=${next}>${last ? "I'm done" : "Next"}</button>`}
          </div>
        </div>`}

    ${trail.length > 1 && !done && html`<button class="link muted center" onClick=${backStep}>${icon("back", 14)} Back a step</button>`}
    ${!done && html`<p class="food-closer">You haven't ruined anything. One moment changes nothing.</p>`}
  </section>`;
}
