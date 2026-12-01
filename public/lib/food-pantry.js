// Food · Pantry — "Don't wanna buy new things, just wanna know how to use what I have."
// Tap staples to add/remove, add your own (normalised to lowercase), locations,
// and "what can I make?" from exactly what's there.

import { html, useState } from "./ui.js";
import { state, upsert, remove } from "./store.js";
import { SubHeader, Empty, Seg, Chip } from "./components.js";
import { icon } from "./icons.js";
import { toast } from "./toast.js";
import { go } from "./router.js";
import { CATEGORIES, LOCATIONS, QUICK_STAPLES, categoryMeta, locationMeta } from "./food-data.js";
import { canon, normaliseName, guessItem, isBlocked, makeableNow, staplesByName, PLANNED_SLOTS } from "./meal-engine.js";
import { planSlot, ownSlotLog } from "./food-log.js";

const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const LOC_ORDER = LOCATIONS.map((l) => l.id);

export function PantryScreen() {
  const items = state.pantry.value;
  const [cat, setCat] = useState("all");
  const [loc, setLoc] = useState("all");
  const [name, setName] = useState("");
  const [catPick, setCatPick] = useState("");
  const [locPick, setLocPick] = useState("");
  const [showMake, setShowMake] = useState(false);

  const byCanon = new Map(items.map((i) => [canon(i.name), i]));
  const has = (n) => byCanon.get(canon(n)) || null;
  const make = makeableNow(items.map((i) => i.name));
  const typed = normaliseName(name);
  const guess = typed ? guessItem(typed) : null;

  async function toggleStaple(s) {
    const cur = has(s.name);
    if (cur) await remove("pantry", cur.id);
    else await upsert("pantry", { name: s.name, category: s.category, location: s.location, qty: 1 });
  }
  async function addCustom(e) {
    if (e) e.preventDefault();
    if (!typed) return;
    if (isBlocked(typed)) { toast("That one's not part of your food rules — leaving it out 🤍"); setName(""); return; }
    if (has(typed)) { toast(`${cap(typed)} is already in ✓`); setName(""); return; }
    await upsert("pantry", { name: typed, category: catPick || guess.category, location: locPick || guess.location, qty: 1 });
    toast(`Added ${typed} ✓`);
    setName(""); setCatPick(""); setLocPick("");
  }
  const cycleLocation = (it) => upsert("pantry", { ...it, location: LOC_ORDER[(LOC_ORDER.indexOf(it.location) + 1) % LOC_ORDER.length] });
  async function planIt(slot, recipe) {
    const own = ownSlotLog(slot.id);
    if (own && own.status === "eaten") { toast(`${slot.label} is already eaten ✓`); return; }
    await planSlot(slot.id, recipe);
    toast(`${slot.label}: ${recipe.name} ✓ — it's on today's rhythm`);
  }

  const stapleCats = CATEGORIES.filter((c) => QUICK_STAPLES.some((s) => s.category === c.id));
  const staples = QUICK_STAPLES.filter((s) => cat === "all" || s.category === cat);
  const shown = items.filter((i) => loc === "all" || i.location === loc);
  const groups = CATEGORIES.map((c) => ({ ...c, items: shown.filter((i) => i.category === c.id).sort((a, b) => a.name.localeCompare(b.name)) }))
    .filter((g) => g.items.length);
  const uncategorised = shown.filter((i) => !CATEGORIES.some((c) => c.id === i.category));
  if (uncategorised.length) groups.push({ id: "other", label: "Other", emoji: "🧺", items: uncategorised });

  return html`<section class="screen food food-pantry">
    <${SubHeader} title="Pantry" italic="what you have" sub="Use what's here — no shopping list needed." backTo="food" />

    ${items.length === 0
      ? html`<div class="card gradient-dawn food-pantry-empty">
          <${Empty} emoji="🧺" title="What's already in your kitchen?"
            sub="No new things to buy. Tap what you already have and every meal suggestion will be built from it."
            action="Tap what you already have" onAction=${() => document.getElementById("food-staples")?.scrollIntoView({ behavior: "smooth", block: "start" })} />
        </div>`
      : html`<div class="card gradient-sage food-make">
          <div class="food-make-row">
            <span class="food-make-num">${make.count}</span>
            <span><span class="food-make-label">meal${make.count === 1 ? "" : "s"} you can make right now</span>
              <span class="small muted">from ${items.length} thing${items.length === 1 ? "" : "s"} in your kitchen</span></span>
          </div>
          <button class="btn sage block" onClick=${() => setShowMake(!showMake)}>${icon("search", 16)} ${showMake ? "Hide ideas" : "What can I make?"}</button>
          ${showMake && html`<div class="food-make-list">
            ${make.count === 0 && html`<p class="small muted">Nothing complete yet — add a protein and a carb (e.g. tuna + wraps) and ideas appear. Today's rhythm still shows the closest options.</p>`}
            ${PLANNED_SLOTS.map((slot) => make.bySlot[slot.id].length > 0 && html`<div key=${slot.id} class="food-make-slot">
              <p class="section-title">${slot.emoji} ${slot.label}</p>
              <div class="list-group">${make.bySlot[slot.id].slice(0, 6).map((ev) => html`
                <button key=${ev.recipe.id} class="row" onClick=${() => planIt(slot, ev.recipe)}>
                  <span class="row-ico">${ev.recipe.emoji}</span>
                  <span class="row-text"><span class="row-title">${ev.recipe.name}</span><span class="row-sub">${ev.recipe.portion}</span></span>
                  <span class="tag sage">${icon("plus", 12)} plan</span>
                </button>`)}</div>
            </div>`)}
            <button class="link" onClick=${() => go("food")}>See today's rhythm →</button>
          </div>`}
        </div>`}

    <section class="section" id="food-staples">
      <div class="section-head"><h2 class="section-title">Tap what you have</h2><span class="muted small">tap again to remove</span></div>
      <div class="chip-row">
        <${Chip} active=${cat === "all"} onClick=${() => setCat("all")}>All</${Chip}>
        ${stapleCats.map((c) => html`<${Chip} key=${c.id} active=${cat === c.id} onClick=${() => setCat(c.id)}>${c.emoji} ${c.label}</${Chip}>`)}
      </div>
      <div class="food-staples">
        ${staples.map((s) => { const on = !!has(s.name); return html`
          <button key=${s.name} class=${"food-staple " + (on ? "on" : "")} aria-pressed=${on} onClick=${() => toggleStaple(s)}>
            ${on && html`<span class="food-staple-tick">${icon("check", 11)}</span>`}
            <span class="food-staple-emoji">${s.emoji}</span>
            <span class="food-staple-name">${s.name}</span>
          </button>`; })}
      </div>
    </section>

    <form class="card pad-sm food-add" onSubmit=${addCustom}>
      <p class="card-kicker">${icon("plus", 13)} Add your own</p>
      <div class="food-add-row">
        <input value=${name} placeholder="e.g. mackerel, pak choi, skyr…" aria-label="Add an ingredient" onInput=${(e) => setName(e.target.value)} />
        <button class="btn sage" type="submit" disabled=${!typed}>Add</button>
      </div>
      ${guess && html`<div class="food-add-guess">
        <select aria-label="Category" value=${catPick || guess.category} onChange=${(e) => setCatPick(e.target.value)}>
          ${CATEGORIES.map((c) => html`<option key=${c.id} value=${c.id}>${c.emoji} ${c.label}</option>`)}
        </select>
        <select aria-label="Where it lives" value=${locPick || guess.location} onChange=${(e) => setLocPick(e.target.value)}>
          ${LOCATIONS.map((l) => html`<option key=${l.id} value=${l.id}>${l.emoji} ${l.label}</option>`)}
        </select>
      </div>`}
    </form>

    ${items.length > 0 && html`<section class="section">
      <div class="section-head"><h2 class="section-title">Your kitchen · ${items.length}</h2><span class="muted small">tap a place to move it</span></div>
      <${Seg} value=${loc} onChange=${setLoc} options=${[{ id: "all", label: "All" }, ...LOCATIONS.map((l) => ({ id: l.id, label: l.label, emoji: l.emoji }))]} />
      ${groups.length === 0 && html`<p class="muted small center">Nothing in the ${locationMeta(loc).label.toLowerCase()} yet.</p>`}
      ${groups.map((g) => html`<div key=${g.id} class="food-group">
        <p class="food-group-head"><span>${g.emoji} ${g.label}</span><span class="faint">${g.items.length}</span></p>
        <div class="list-group">
          ${g.items.map((it) => { const st = staplesByName.get(canon(it.name)); const lm = locationMeta(it.location); return html`
            <div key=${it.id} class="row food-item">
              <span class="row-ico">${st ? st.emoji : categoryMeta(it.category).emoji}</span>
              <span class="row-text"><span class="row-title">${cap(it.name)}</span></span>
              <button class=${"food-loc loc-" + (it.location || "cupboard")} onClick=${() => cycleLocation(it)} aria-label=${"Move " + it.name}>${lm.emoji} ${lm.label}</button>
              <button class="icon-btn sm ghost" aria-label=${"Remove " + it.name} onClick=${() => remove("pantry", it.id)}>${icon("x", 16)}</button>
            </div>`; })}
        </div>
      </div>`)}
    </section>`}
  </section>`;
}
