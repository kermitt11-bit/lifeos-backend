// Food · the day's rhythm. MEAL_SLOTS as a vertical timeline: each slot shows
// what to eat from her pantry (✓ ready / closest + missing), an explicit portion,
// steps, and Eaten ✓ · Swap · Something else · Skip (with a gentle nudge).

import { html, useState } from "./ui.js";
import { Sheet, Scale, Field } from "./components.js";
import { icon } from "./icons.js";
import { toast } from "./toast.js";
import { MEAL_SLOTS } from "./profile.js";
import { hhmmToMinutes, nowMinutes, fmtTime } from "./utils.js";
import { suggestForSlot, rescueFor, recipeById } from "./meal-engine.js";
import { hungerLabel, HUNGER_SWEET_SPOT, treatById } from "./food-data.js";
import { slotLog, planSlot, markEaten, markSkipped, undoSlot, pantryNames } from "./food-log.js";

const TAG_LABELS = {
  safe: "Safe meal 🤍", "no-cook": "No-cook", comfort: "Comfort", "high-protein": "Protein-led",
  batch: "Batch-friendly", rescue: "2-min rescue",
};
const TAG_TONE = { safe: "blush", "no-cook": "sky", comfort: "peach", "high-protein": "sage", batch: "butter", rescue: "lav" };

/** past / now / next / later / eaten / skipped for every slot, plus the focus slot. */
export function rhythmStates(now = nowMinutes()) {
  const logs = Object.fromEntries(MEAL_SLOTS.map((s) => [s.id, slotLog(s.id)]));
  const done = (id) => logs[id] && (logs[id].status === "eaten" || logs[id].status === "skipped");
  let cur = -1;
  MEAL_SLOTS.forEach((s, i) => { if (hhmmToMinutes(s.time) - 60 <= now) cur = i; });
  const focusIdx = MEAL_SLOTS.findIndex((s, i) => i >= Math.max(cur, 0) && !done(s.id));
  const states = {};
  MEAL_SLOTS.forEach((s, i) => {
    const l = logs[s.id];
    if (l && l.status === "eaten") states[s.id] = "eaten";
    else if (l && l.status === "skipped") states[s.id] = "skipped";
    else if (i === focusIdx) states[s.id] = hhmmToMinutes(s.time) - 60 <= now ? "now" : "next";
    else if (focusIdx === -1 ? i <= cur : i < focusIdx) states[s.id] = "past";
    else states[s.id] = "later";
  });
  const focus = focusIdx >= 0 ? MEAL_SLOTS[focusIdx] : null;
  return { states, logs, focus };
}

/** The next slot after this one that's still ahead of the clock (or null late at night). */
export const nextSlotAfter = (slotId, now = nowMinutes()) => {
  const i = MEAL_SLOTS.findIndex((s) => s.id === slotId);
  return MEAL_SLOTS.slice(i + 1).find((s) => hhmmToMinutes(s.time) + 30 >= now) || null;
};

/** Portion, tags, numbers and expandable steps for one recipe. */
export function RecipeBits({ recipe, missing = [], ready, showNumbers, stepsOpen = false }) {
  const [steps, setSteps] = useState(stepsOpen);
  return html`<div class="food-recipe">
    ${ready !== undefined && html`<p class=${"food-ready " + (ready ? "ok" : "close")}>
      ${ready ? html`${icon("check", 14)} Ready from your kitchen` : html`Closest match — missing: <strong>${missing.join(", ")}</strong>`}</p>`}
    <div class="food-portion">
      <span class="food-portion-label">Portion</span>
      <span class="food-portion-text">${recipe.portion}</span>
    </div>
    <div class="food-tags">
      <span class="tag">${icon("clock", 12)} ${recipe.minutes} min</span>
      ${recipe.tags.filter((t) => TAG_LABELS[t]).map((t) => html`<span key=${t} class=${"tag " + (TAG_TONE[t] || "")}>${TAG_LABELS[t]}</span>`)}
      ${showNumbers && recipe.kcal && html`<span class="tag butter">≈ ${recipe.kcal} kcal · ${recipe.protein} g protein</span>`}
    </div>
    <button class="food-steps-toggle" onClick=${() => setSteps(!steps)} aria-expanded=${steps}>
      ${steps ? "Hide steps" : `Show steps · ${recipe.steps.length}`} ${icon("chev", 14, steps ? "food-rot" : "")}
    </button>
    ${steps && html`<ol class="food-steps">${recipe.steps.map((s, i) => html`<li key=${i}>${s}</li>`)}</ol>`}
  </div>`;
}

const STATE_TAG = { now: ["Now", "blush"], next: ["Next", "lav"], past: ["Earlier", ""], skipped: ["Skipped", ""], eaten: ["Nourished", "sage"] };

function statusLine(slot, s, log, pick) {
  if (slot.kind === "treat") return log && log.status === "eaten" ? log.portion : "Treats live here, on purpose";
  if (s === "eaten") {
    const hf = log.hungerBefore ? ` · hunger ${log.hungerBefore}${log.fullnessAfter ? " → " + log.fullnessAfter : ""}` : "";
    return `Eaten${log.at ? " " + fmtTime(log.at) : ""}${hf}${log.source === "mynetdiary" ? " · from MyNetDiary" : ""}`;
  }
  if (s === "skipped") { const n = nextSlotAfter(slot.id); return n ? `Skipped — next chance: ${n.label.toLowerCase()} ${n.time}` : "Skipped — that's okay"; }
  if (!pick) return "Something simple";
  if (s === "past") return "Not logged — that's okay. Log it if you had something.";
  return pick.ready ? "✓ Ready from your kitchen" : `Closest — missing: ${pick.missing.join(", ")}`;
}

function SlotItem({ slot, pick, state: s, open, onToggle, act, showNumbers }) {
  const log = slotLog(slot.id);
  const treat = slot.kind === "treat";
  const logged = log && (log.status === "eaten" || log.status === "skipped");
  const recipe = (logged && log.recipeId && recipeById(log.recipeId)) || pick?.recipe || null;
  const tr = treat && log && log.recipeId ? treatById(String(log.recipeId).replace("treat:", "")) : null;
  const name = logged ? log.name : treat ? "A treat, portioned" : recipe ? recipe.name : "Something simple";
  const emoji = treat ? (tr ? tr.emoji : "🍫") : logged && !log.recipeId ? slot.emoji : recipe ? recipe.emoji : slot.emoji;
  const [tagText, tagTone] = STATE_TAG[s] || ["", ""];
  const imported = log && log.source === "mynetdiary";

  return html`<li class=${`food-tl-item is-${s} ${treat ? "is-treat" : ""}`} id=${"food-slot-" + slot.id}>
    <div class="food-tl-rail" aria-hidden="true">
      <span class="food-tl-time">${slot.time}</span>
      <span class="food-tl-dot">${s === "eaten" ? icon("check", 12) : ""}</span>
    </div>
    <div class=${"food-slot " + (open ? "open" : "")}>
      <button class="food-slot-head" onClick=${onToggle} aria-expanded=${open}>
        <span class="food-slot-emoji">${emoji}</span>
        <span class="food-slot-text">
          <span class="food-slot-kicker">${slot.label}${tagText && html` <span class=${"tag " + tagTone}>${tagText}</span>`}</span>
          <span class="food-slot-name">${name}</span>
          <span class=${"food-slot-sub " + (pick && !pick.ready && !logged && !treat ? "warm" : "")}>${statusLine(slot, s, log, pick)}</span>
        </span>
        <span class=${"food-slot-chev " + (open ? "food-rot" : "")}>${icon("chev", 18)}</span>
      </button>
      ${open && html`<div class="food-slot-body">${body()}</div>`}
    </div>
  </li>`;

  function body() {
    if (treat) {
      return html`<p class="muted small">One portioned treat, enjoyed sitting down. ${log && log.status === "eaten" ? "Today's is logged ✓" : "Pick yours from the Snack Box."}</p>
        <div class="food-actions">
          <button class="btn sm blush" onClick=${() => document.getElementById("food-snackbox")?.scrollIntoView({ behavior: "smooth", block: "center" })}>Open the Snack Box</button>
          ${log && log.status === "eaten" && !imported && html`<button class="btn sm ghost" onClick=${() => undoSlot(slot.id)}>Undo</button>`}
        </div>`;
    }
    if (imported) {
      return html`<p class="muted small">Logged in MyNetDiary${log.kcal && showNumbers ? ` · ≈ ${log.kcal} kcal` : ""}. Lovely — it counts here too.</p>`;
    }
    if (s === "eaten") {
      return html`
        ${log.portion && html`<div class="food-portion"><span class="food-portion-label">Portion</span><span class="food-portion-text">${log.portion}</span></div>`}
        ${log.hungerBefore && html`<p class="small muted">Hunger before: <strong>${log.hungerBefore} · ${hungerLabel(log.hungerBefore)?.label}</strong>${log.fullnessAfter ? html` · after: <strong>${log.fullnessAfter} · ${hungerLabel(log.fullnessAfter)?.label}</strong>` : ""}</p>`}
        ${showNumbers && log.kcal && html`<p class="xs faint">≈ ${log.kcal} kcal · ${log.protein || 0} g protein</p>`}
        <div class="food-actions">
          <button class="btn sm ghost" onClick=${() => act("eaten", { recipe, log })}>${icon("edit", 15)} ${log.fullnessAfter ? "Edit" : "Add fullness"}</button>
          <button class="btn sm ghost" onClick=${() => undoSlot(slot.id)}>Undo</button>
        </div>`;
    }
    return html`
      ${s === "skipped" && html`<p class="small muted">The plan's still here if you change your mind.</p>`}
      ${recipe && html`<${RecipeBits} key=${recipe.id} recipe=${recipe} ready=${pick && pick.recipe.id === recipe.id ? pick.ready : undefined}
        missing=${pick ? pick.missing : []} showNumbers=${showNumbers} />`}
      <div class="food-actions">
        <button class="btn sage block" onClick=${() => act("eaten", { recipe })}>${icon("check", 17)} Eaten</button>
      </div>
      <div class="food-actions two">
        <button class="btn sm ghost" onClick=${() => act("swap", { recipe })}>${icon("swap", 15)} Swap</button>
        <button class="btn sm ghost" onClick=${() => act("other", {})}>${icon("note", 15)} Something else</button>
      </div>
      ${s === "skipped"
        ? html`<button class="link muted small food-skip" onClick=${() => undoSlot(slot.id)}>Undo skip</button>`
        : html`<button class="link muted small food-skip" onClick=${() => act("skip", { recipe })}>Skip this one</button>`}`;
  }
}

/** The vertical timeline. `open` / `setOpen` are lifted so the page can focus a slot. */
export function Rhythm({ plan, open, setOpen, showNumbers, energy }) {
  const { states } = rhythmStates();
  const [sheet, setSheet] = useState(null);
  const act = (slot) => (kind, data) => setSheet({ kind, slot, ...data });
  const close = () => setSheet(null);
  return html`
    <ol class="food-tl">
      ${MEAL_SLOTS.map((slot) => html`<${SlotItem} key=${slot.id} slot=${slot} pick=${plan[slot.id] || null} state=${states[slot.id]}
        open=${open === slot.id} onToggle=${() => setOpen(open === slot.id ? null : slot.id)} act=${act(slot)} showNumbers=${showNumbers} />`)}
    </ol>
    ${sheet && sheet.kind === "eaten" && html`<${EatenSheet} slot=${sheet.slot} recipe=${sheet.recipe} log=${sheet.log} onClose=${close} />`}
    ${sheet && sheet.kind === "other" && html`<${EatenSheet} slot=${sheet.slot} other onClose=${close} />`}
    ${sheet && sheet.kind === "swap" && html`<${SwapSheet} slot=${sheet.slot} current=${sheet.recipe} energy=${energy} onClose=${close} />`}
    ${sheet && sheet.kind === "skip" && html`<${SkipSheet} slot=${sheet.slot} recipe=${sheet.recipe} onClose=${close} />`}`;
}

/** "Eaten ✓" (or "Had something else"): hunger before + fullness after. */
export function EatenSheet({ slot, recipe = null, log = null, other = false, onClose }) {
  const [name, setName] = useState(other ? "" : log?.name || recipe?.name || "");
  const [hb, setHb] = useState(log?.hungerBefore ?? null);
  const [fa, setFa] = useState(log?.fullnessAfter ?? null);
  const [busy, setBusy] = useState(false);
  const same = !other && recipe && name.trim() === recipe.name;
  async function save() {
    if (!name.trim()) { toast("What did you have? A few words is plenty"); return; }
    setBusy(true);
    await markEaten(slot.id, { recipe: same ? recipe : null, name, portion: same ? recipe.portion : other ? "" : log?.portion, hungerBefore: hb, fullnessAfter: fa });
    onClose();
  }
  const hbL = hb && hungerLabel(hb), faL = fa && hungerLabel(fa);
  return html`<${Sheet} title=${other ? "Had something else" : "Nourished ✓"} onClose=${onClose}
      actions=${html`<button class="link" disabled=${busy} onClick=${save}>Save</button>`}>
    <div class="food-sheet-hero">
      <span class="food-sheet-emoji">${!other && recipe ? recipe.emoji : slot.emoji}</span>
      <div><p class="kicker">${slot.label} · ${slot.time}</p>
        <p class="food-sheet-title">${other ? "Any food counts." : "Lovely. Let's note how it felt."}</p></div>
    </div>
    <${Field} label="What you had">
      <input value=${name} placeholder=${other ? "e.g. leftover pasta, a meal deal, toast…" : ""} onInput=${(e) => setName(e.target.value)} />
    </${Field}>
    ${same && html`<p class="small muted">Portion: ${recipe.portion}</p>`}
    <div class="food-scale-block">
      <div class="row-flex between"><span class="field-label">Hunger before</span>
        <span class="food-scale-val">${hbL ? `${hb} · ${hbL.label}` : "tap a number"}</span></div>
      <${Scale} value=${hb} onChange=${setHb} lowLabel="starving" highLabel="stuffed" />
    </div>
    <div class="food-scale-block">
      <div class="row-flex between"><span class="field-label">Fullness after</span>
        <span class="food-scale-val">${faL ? `${fa} · ${faL.label}` : "optional — add later"}</span></div>
      <${Scale} value=${fa} onChange=${setFa} lowLabel="still hungry" highLabel="painfully full" />
    </div>
    <p class="small muted food-sweet">🌿 ${HUNGER_SWEET_SPOT.line}</p>
    <button class="btn sage lg block" disabled=${busy} onClick=${save}>${icon("check", 18)} Save · nourished</button>
  </${Sheet}>`;
}

/** Swap: other candidates for the slot, ready first. */
function SwapSheet({ slot, current, energy, onClose }) {
  const list = suggestForSlot(slot.id, pantryNames(), { energy, exclude: current ? [current.id] : [] });
  const ready = list.filter((x) => x.ready);
  const close = list.filter((x) => !x.ready).slice(0, Math.max(4, 10 - ready.length));
  async function choose(r) { await planSlot(slot.id, r); toast(`${slot.label}: ${r.name} ✓`); onClose(); }
  const row = (x) => html`<button key=${x.recipe.id} class="food-swap-row" onClick=${() => choose(x.recipe)}>
    <span class="food-swap-emoji">${x.recipe.emoji}</span>
    <span class="row-text">
      <span class="row-title">${x.recipe.name}${x.recipe.tags.includes("safe") ? html` <span class="food-safe" title="Safe meal">🤍</span>` : ""}</span>
      <span class="row-sub">${x.recipe.portion}</span>
      ${!x.ready && html`<span class="food-missing">missing: ${x.missing.join(", ")}</span>`}
    </span>
    <span class="tag">${x.recipe.minutes}′</span>
  </button>`;
  return html`<${Sheet} title=${"Swap " + slot.label.toLowerCase()} onClose=${onClose} tall>
    ${ready.length
      ? html`<div class="stack tight"><p class="section-title">✓ Ready from your kitchen</p><div class="list-group">${ready.map(row)}</div></div>`
      : html`<p class="muted small">Nothing's fully ready for this one yet — here are the closest. Add what you have in the pantry and these get smarter.</p>`}
    ${close.length > 0 && html`<div class="stack tight"><p class="section-title">Closest — missing a little</p><div class="list-group">${close.map(row)}</div></div>`}
  </${Sheet}>`;
}

/** Skip: allowed, but first a gentle nudge + the slot's 2-minute option. */
function SkipSheet({ slot, recipe, onClose }) {
  const rescue = rescueFor(slot.id, pantryNames());
  const next = nextSlotAfter(slot.id);
  async function haveRescue() { await planSlot(slot.id, rescue.recipe); toast("2-minute option it is 🤍"); onClose(); }
  async function skip() {
    await markSkipped(slot.id, recipe);
    toast(next ? `Okay. Next up: ${next.label.toLowerCase()} at ${next.time} 🤍` : "Okay. Rest well 🤍");
    onClose();
  }
  return html`<${Sheet} title=${"Skip " + slot.label.toLowerCase() + "?"} onClose=${onClose}>
    <div class="food-nudge">
      <span class="food-nudge-emoji">🫶</span>
      <p>Skipping often makes evening hunger louder — want a 2-minute option?</p>
    </div>
    ${rescue && html`<div class="card pad-sm">
      <div class="food-mini-head"><span class="food-swap-emoji">${rescue.recipe.emoji}</span>
        <div><p class="kicker">2-minute rescue</p><p class="food-mini-name">${rescue.recipe.name}</p></div></div>
      <${RecipeBits} recipe=${rescue.recipe} ready=${rescue.ready} missing=${rescue.missing} stepsOpen />
      <button class="btn sage block" onClick=${haveRescue}>Yes — I'll have this</button>
    </div>`}
    <button class="btn ghost block" onClick=${skip}>Skip anyway</button>
    <p class="muted small center">${next ? `Your next chance is ${next.label.toLowerCase()} at ${next.time}. ` : ""}Nothing to make up for.</p>
  </${Sheet}>`;
}
