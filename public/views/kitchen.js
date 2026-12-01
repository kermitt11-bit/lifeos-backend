// The Family Kitchen — a Pinterest-style digital cookbook for a family of 4.
// Routes: #/food/kitchen · /basics(/<id>) · /seasonings · /meals?protein=… ·
// /recipe/<id> · /plan?week=n · /mix?p&c&v&b · /shopping
// Data lives in lib/cookbook/*. Printable: every page is one A4 "sheet".

import { html, useState, useEffect, useMemo } from "../lib/ui.js";
import { state, upsert, upsertMany, remove, setPrefs } from "../lib/store.js";
import { go, back } from "../lib/router.js";
import { toast } from "../lib/toast.js";
import { icon } from "../lib/icons.js";
import { tap } from "../lib/haptic.js";
import * as K from "../lib/cookbook/index.js";

/* ───────────── helpers ───────────── */

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const kgo = (...p) => go(["food", "kitchen", ...p]);
const fmtInt = (n) => Number(n).toLocaleString("en-GB");
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const RICH = /(\d+(?:[–-]\d+)?\s?(?:°C|min(?:utes?)?|sec(?:onds)?|hours?)\b|gas \d)/g;
/** Highlight timings + temperatures inside a step. */
const Rich = (t) => String(t).split(RICH).map((part, i) => (i % 2 ? html`<mark class="kitchen-mark">${part}</mark>` : part));

function openMeal(m) {
  tap();
  if (m.generated) go("food/kitchen/mix", m.mix); else kgo("recipe", m.id);
}
const isFav = (id) => state.favorites.value.some((f) => f.id === "recipe:" + id);
async function toggleFav(meal) {
  const id = "recipe:" + meal.id;
  if (isFav(meal.id)) { await remove("favorites", id); toast("Removed from favourites"); }
  else { await upsert("favorites", { id, kind: "recipe", refId: meal.id }); toast("Saved to favourites", { icon: "♡" }); }
}
async function addToList(items) {
  const recs = K.mergeGroceries(state.groceries.value, items);
  if (!recs.length) return toast("Everything's already on your list 🌿");
  await upsertMany("groceries", recs);
  toast(`${plural(recs.length, "item")} added to your shopping list`, { icon: "🛒" });
}

/** Meals load once per session; null while loading, [] if none written yet. */
let MEALS = null;
function useMeals() {
  const [meals, setMeals] = useState(MEALS);
  useEffect(() => {
    if (MEALS) return;
    let live = true;
    K.loadMeals().then((m) => { if (m.length) MEALS = m; if (live) setMeals(m); });
    return () => { live = false; };
  }, []);
  return meals;
}

/* ───────────── little illustrations ───────────── */

/** Botanical sprig with a heart at the tip (currentColor = sage). */
const Sprig = ({ cls = "", flip }) => html`
  <svg class=${"kitchen-sprig " + cls} viewBox="0 0 120 40" aria-hidden="true" style=${flip ? "transform:scaleX(-1)" : ""}>
    <path d="M4 31 C34 31 70 23 108 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
    <path class="kitchen-leaf" d="M20 30q4-10 14-10q-2 9-14 10z" /><path class="kitchen-leaf" d="M38 28q6 8 16 6q-5-8-16-6z" />
    <path class="kitchen-leaf" d="M56 25q4-10 14-11q-2 9-14 11z" /><path class="kitchen-leaf" d="M74 20q6 8 16 5q-5-8-16-5z" />
    <path class="kitchen-leaf" d="M90 15q3-9 12-11q-1 8-12 11z" />
    <path class="kitchen-heart" d="M113 13s-5-3-5-7a2.6 2.6 0 0 1 5-1.4A2.6 2.6 0 0 1 118 6c0 4-5 7-5 7z" />
  </svg>`;

/** "Food photography": a plate on a gingham tablecloth, styled with emoji. */
function Photo({ meal, size = "", garnish, badge }) {
  const g = garnish || K.garnishFor(meal);
  const tone = K.proteinMeta(meal.protein).tone;
  return html`<div class=${`kitchen-photo k-${meal.tone || tone} ${size}`} aria-hidden="true">
    <div class="kitchen-plate"><span class="kitchen-plate-main">${meal.emoji}</span>
      ${g.map((e, i) => html`<span class=${"kitchen-garnish g" + i}>${e}</span>`)}</div>
    ${badge && html`<span class="kitchen-photo-badge">${badge}</span>`}
  </div>`;
}

const CHAPTER_NAV = [
  ["", "Contents"], ["basics", "Basics"], ["seasonings", "Seasonings"], ["meals", "Meal ideas"],
  ["plan", "Dinner plans"], ["mix", "Mix & Match"], ["shopping", "Shopping"],
];
function ChapterNav({ active }) {
  return html`<nav class="kitchen-nav no-print" aria-label="Cookbook chapters">
    ${CHAPTER_NAV.map(([id, label]) => html`<button key=${id} class=${"kitchen-nav-chip " + (active === id ? "on" : "")}
      onClick=${() => { tap(); id ? kgo(id) : kgo(); }}>${label}</button>`)}
  </nav>`;
}

/** The consistent page frame: running head, chapter tabs, title block, footer. */
function Page({ chapter, kicker, title, italic, sub, children, cls = "" }) {
  return html`<article class=${"kitchen-page screen " + cls}>
    <header class="kitchen-runhead">
      <button class="kitchen-back no-print" onClick=${() => back("food/kitchen")} aria-label="Back">${icon("back", 18)}</button>
      <span class="kitchen-runhead-title"><span class="kitchen-heart-txt">♥</span> The Family Kitchen</span>
      <button class="kitchen-back no-print" onClick=${() => window.print()} aria-label="Print this page">${icon("print", 17)}</button>
    </header>
    <${ChapterNav} active=${chapter} />
    <div class="kitchen-title">
      ${kicker && html`<p class="kitchen-kicker">${kicker}</p>`}
      <h1 class="kitchen-h1">${title}${italic && html` <em>${italic}</em>`}</h1>
      <${Sprig} cls="kitchen-title-sprig" />
      ${sub && html`<p class="kitchen-sub">${sub}</p>`}
    </div>
    ${children}
    <footer class="kitchen-foot">♡ made with love for the four of us ♡</footer>
  </article>`;
}

/** A seasoning blend as a cute jar label. factor scales the amounts. */
function Jar({ s, factor = 1, compact, serves }) {
  if (!s) return null;
  return html`<div class=${"kitchen-jar k-" + s.tone}>
    <div class="kitchen-jar-lid"></div>
    <div class="kitchen-jar-body">
      <div class="kitchen-jar-label">
        <span class="kitchen-jar-emoji">${s.emoji}</span>
        <h3 class="kitchen-jar-name">${s.name}</h3>
        <p class="kitchen-jar-flavour">${s.flavour}</p>
        <span class="kitchen-heat">${s.heat ? "🌶️".repeat(s.heat) : "mild"}</span>
      </div>
      <ul class="kitchen-jar-list">${s.blend.map((b) => html`<li key=${b.spice}><span>${cap(b.spice)}</span><b>${K.scaleAmount(b.amount, factor)}</b></li>`)}</ul>
      <div class="kitchen-jar-liquids">${s.liquids.map((l) => html`<span key=${l.item} class="kitchen-pill">${K.scaleAmount(l.amount, factor)} ${l.item}</span>`)}</div>
      ${serves && html`<p class="kitchen-jar-for">for ${serves} servings</p>`}
      ${!compact && html`<p class="kitchen-jar-best"><b>Best with</b> ${s.bestWith.join(" · ")}</p>
        <p class="kitchen-jar-tip"><span>♡</span>${s.tip}</p>`}
    </div>
  </div>`;
}

/** Recipe "photo card" for the grids. */
function MealCard({ meal }) {
  const blend = K.seasoningFor(meal.seasoningId);
  const p = K.proteinMeta(meal.protein);
  return html`<button class="kitchen-card" onClick=${() => openMeal(meal)}>
    <${Photo} meal=${meal} badge=${`⏱ ${meal.time} min`} />
    ${isFav(meal.id) && html`<span class="kitchen-card-fav" aria-label="Favourite">♥</span>`}
    <div class="kitchen-card-body">
      <h3 class="kitchen-card-title">${meal.name}</h3>
      <ul class="kitchen-facts">
        <li><span>${p.emoji}</span>${p.title}</li>
        ${meal.carb && html`<li><span>${K.foodEmoji(meal.carb, "🍽️")}</span>${cap(meal.carb)}</li>`}
        ${meal.veg.length > 0 && html`<li><span>${K.foodEmoji(meal.veg[0], "🥗")}</span>${meal.veg.slice(0, 2).map(cap).join(", ")}</li>`}
        ${blend && html`<li><span>🧂</span>${blend.name}</li>`}
      </ul>
    </div>
  </button>`;
}

function Soon({ title = "Recipes are being added", sub, children, art = "🍲" }) {
  return html`<div class="kitchen-soon">
    <div class="kitchen-soon-art">${art}<span>♡</span></div>
    <p class="kitchen-soon-title">${title}</p>
    <p class="kitchen-sub">${sub || "The family recipes are being written into the book right now. Meanwhile, Mix & Match can build you a dinner in seconds."}</p>
    <div class="kitchen-btns">${children || html`<button class="btn sage sm" onClick=${() => kgo("mix")}>Open Mix & Match</button>
      <button class="btn ghost sm" onClick=${() => kgo("basics")}>Cooking basics</button>`}</div>
  </div>`;
}
const Loading = () => html`<div class="kitchen-loading"><span>🌿</span> opening the cookbook…</div>`;

/* ───────────── router ───────────── */

export function KitchenView({ path = [], query = {} }) {
  const meals = useMeals();
  const [sub, id] = [path[2], path[3]];
  let page;
  if (sub === "basics") page = id ? html`<${BasicPage} id=${id} />` : html`<${BasicsIndex} />`;
  else if (sub === "seasonings") page = html`<${SeasoningsPage} query=${query} />`;
  else if (sub === "recipe") page = html`<${RecipePage} id=${id} meals=${meals} />`;
  else if (sub === "plan") page = html`<${PlanPage} meals=${meals} query=${query} />`;
  else if (sub === "mix") page = html`<${MixPage} query=${query} />`;
  else if (sub === "shopping") page = html`<${ShoppingPage} meals=${meals} />`;
  else if (sub === "meals" || query.protein || query.collection) page = html`<${MealsPage} meals=${meals} query=${query} />`;
  else page = html`<${Cover} meals=${meals} />`;
  return html`<div class="kitchen">${page}</div>`;
}

/* ───────────── cover + contents ───────────── */

function Cover({ meals }) {
  const [q, setQ] = useState("");
  const all = meals || [];
  const res = useMemo(() => K.searchCookbook(q, all), [q, meals]);
  const rot = useMemo(() => K.buildRotation(all), [meals]);
  const wk = K.currentWeekIndex(), di = K.todayDayIndex();
  const tonight = rot[wk].days[di];
  const count = (p) => all.filter((m) => m.protein === p).length;
  const favs = state.favorites.value.filter((f) => f.kind === "recipe").map((f) => all.find((m) => m.id === f.refId)).filter(Boolean);
  const toBuy = state.groceries.value.filter((g) => !g.done).length;
  const chapters = [
    { n: "01", title: "Cooking Basics", sub: `${K.BASICS.length} step-by-step guides`, emoji: "🍚", tone: "sage", to: ["basics"] },
    { n: "02", title: "Seasoning Cheat Sheets", sub: `${K.SEASONINGS.length} blends · 15 spices`, emoji: "🧂", tone: "blush", to: ["seasonings"] },
    ...["chicken", "beef", "lamb", "steak", "tuna"].map((p, i) => {
      const meta = K.PROTEINS[p];
      return { n: "0" + (3 + i), title: `${meta.title} Meal Ideas`, sub: count(p) ? plural(count(p), "recipe") : "coming soon", emoji: meta.emoji, tone: meta.tone, to: ["meals"], q: { protein: p } };
    }),
    { n: "08", title: "Weekly Dinner Plans", sub: "4-week rotation + lists", emoji: "🗓️", tone: "lavender", to: ["plan"] },
    { n: "09", title: "Mix & Match", sub: `${fmtInt(K.mixCombos())} combinations`, emoji: "🧩", tone: "peach", to: ["mix"] },
    { n: "10", title: "Shopping List", sub: toBuy ? `${toBuy} to buy` : "ready when you are", emoji: "🛒", tone: "sky", to: ["shopping"] },
  ];
  return html`<article class="kitchen-page kitchen-cover-page screen">
    <section class="kitchen-cover">
      <${Sprig} cls="kc-sprig kc-tl" /><${Sprig} cls="kc-sprig kc-br" flip />
      <span class="kc-heart kc-h1">♥</span><span class="kc-heart kc-h2">♡</span><span class="kc-heart kc-h3">♥</span>
      <p class="kitchen-kicker">Our family cookbook · vol. 1</p>
      <h1 class="kitchen-cover-title">The Family<br /><em>Kitchen</em></h1>
      <p class="kitchen-cover-sub">Simple, flavourful dinners for the four of us</p>
      <div class="kitchen-cover-stats">
        <span><b>${all.length || "—"}</b> recipes</span><span><b>${K.BASICS.length}</b> basics</span><span><b>${K.SEASONINGS.length}</b> blends</span>
      </div>
      <button class="kitchen-print-cover no-print" onClick=${() => window.print()}>${icon("print", 15)} Print</button>
    </section>
    <div class="kitchen-ribbon"><span>Serves 4 · onion & garlic powder only · no alcohol · simple & affordable</span></div>

    <label class="kitchen-search no-print">${icon("search", 18)}
      <input type="search" placeholder="Search recipes, basics, blends…" value=${q} onInput=${(e) => setQ(e.target.value)} aria-label="Search the cookbook" />
      ${q && html`<button class="kitchen-search-x" onClick=${() => setQ("")} aria-label="Clear">${icon("x", 16)}</button>`}
    </label>

    ${q ? html`<${SearchResults} res=${res} loading=${meals === null} />` : html`
      ${tonight && html`<button class="kitchen-tonight" onClick=${() => openMeal(tonight.meal)}>
        <${Photo} meal=${tonight.meal} size="sm" />
        <span class="kitchen-tonight-text">
          <span class="kitchen-kicker">Tonight · ${tonight.day.name} · week ${wk + 1}</span>
          <strong class="kitchen-tonight-name">${tonight.meal.name}</strong>
          <span class="kitchen-sub sm">${tonight.day.emoji} ${tonight.day.theme} · ${cap(tonight.meal.carb)}</span>
        </span>${icon("chev", 18)}
      </button>`}

      <section class="kitchen-section">
        <h2 class="kitchen-h2"><span>Inside</span> <em>this book</em></h2>
        <div class="kitchen-contents">
          ${chapters.map((c) => html`<button key=${c.n} class=${"kitchen-chapter k-" + c.tone} onClick=${() => { tap(); go(["food", "kitchen", ...c.to], c.q); }}>
            <span class="kitchen-chapter-n">${c.n}</span><span class="kitchen-chapter-emoji">${c.emoji}</span>
            <strong>${c.title}</strong><small>${c.sub}</small>
          </button>`)}
        </div>
      </section>

      <section class="kitchen-section">
        <h2 class="kitchen-h2"><span>Recipe</span> <em>collections</em></h2>
        <div class="kitchen-collections">
          ${K.COLLECTIONS.map((c) => html`<button key=${c.id} class=${"kitchen-collection k-" + c.tone} onClick=${() => go("food/kitchen/meals", { collection: c.id })}>
            <span>${c.emoji}</span>${c.title}</button>`)}
        </div>
      </section>

      ${favs.length > 0 && html`<section class="kitchen-section">
        <h2 class="kitchen-h2"><span>Our</span> <em>favourites</em> ♡</h2>
        <div class="kitchen-grid">${favs.map((m) => html`<${MealCard} key=${m.id} meal=${m} />`)}</div>
      </section>`}
      ${meals !== null && !all.length && html`<${Soon} />`}
    `}
    <footer class="kitchen-foot">♡ made with love for the four of us ♡</footer>
  </article>`;
}

function SearchResults({ res, loading }) {
  if (!res.total) return html`<div class="kitchen-soon"><p class="kitchen-soon-title">Nothing yet</p>
    <p class="kitchen-sub">${loading ? "Still opening the recipes…" : "Try “couscous”, “kofta”, “wrap” or “lemon”."}</p></div>`;
  return html`<div class="stack">
    ${res.meals.length > 0 && html`<p class="kitchen-kicker">${plural(res.meals.length, "recipe")}</p>
      <div class="kitchen-grid">${res.meals.slice(0, 24).map((m) => html`<${MealCard} key=${m.id} meal=${m} />`)}</div>`}
    ${res.basics.length > 0 && html`<p class="kitchen-kicker">Cooking basics</p>
      ${res.basics.map((b) => html`<button key=${b.id} class="kitchen-row" onClick=${() => kgo("basics", b.id)}>
        <span class="kitchen-row-emoji">${b.emoji}</span><span><strong>${b.title}</strong><small>${b.tagline}</small></span>${icon("chev", 16)}</button>`)}`}
    ${res.seasonings.length > 0 && html`<p class="kitchen-kicker">Seasoning blends</p>
      ${res.seasonings.map((s) => html`<button key=${s.id} class="kitchen-row" onClick=${() => go("food/kitchen/seasonings", { protein: s.protein })}>
        <span class="kitchen-row-emoji">${s.emoji}</span><span><strong>${s.name}</strong><small>${cap(s.protein)} · ${s.flavour}</small></span>${icon("chev", 16)}</button>`)}`}
  </div>`;
}

/* ───────────── shared bits for poster pages ───────────── */

const Steps = ({ steps, done, onToggle }) => html`<ol class="kitchen-steps">${steps.map((s, i) => html`
  <li key=${i} class=${done && done[i] ? "done" : ""} onClick=${onToggle ? () => { tap(); onToggle(i); } : null}>
    <span class="kitchen-step-n">${done && done[i] ? "✓" : i + 1}</span><p>${Rich(s)}</p></li>`)}</ol>`;
const Hearts = ({ items }) => html`<ul class="kitchen-hearts">${items.map((t, i) => html`<li key=${i}>${Rich(t)}</li>`)}</ul>`;
const Need = ({ items, got, onToggle, factor = 1 }) => html`<ul class="kitchen-need">${items.map((n, i) => html`
  <li key=${i}><button class=${got[i] ? "on" : ""} onClick=${() => { tap(); onToggle(i); }} aria-pressed=${!!got[i]}>
    <span class="kitchen-tick">${got[i] ? "✓" : ""}</span><b>${K.scaleAmount(n.amount, factor)}</b><span>${n.item}</span></button></li>`)}</ul>`;
const Box = ({ title, tone = "", children, cls = "" }) => html`<section class=${`kitchen-box ${tone ? "k-" + tone : ""} ${cls}`}>
  <h2 class="kitchen-box-title">${title}</h2>${children}</section>`;
/** "Lemon Chicken & Sweet Potato Fries" → ["Lemon Chicken &", "Sweet Potato Fries"] for the italic accent. */
function splitTitle(name) {
  const s = String(name);
  if (s.includes(" & ")) { const i = s.indexOf(" & "); return [s.slice(0, i) + " &", s.slice(i + 3)]; }
  if (s.includes(" with ")) { const i = s.indexOf(" with "); return [s.slice(0, i), s.slice(i + 1)]; }
  const w = s.split(" ");
  return w.length > 1 ? [w.slice(0, -1).join(" "), w[w.length - 1]] : [s, ""];
}
const OVEN = [["160°C", "180°C", "4"], ["180°C", "200°C", "6"], ["190°C", "210°C", "6–7"], ["200°C", "220°C", "7"], ["220°C", "240°C", "9"]];

/* ───────────── chapter 01: cooking basics ───────────── */

function BasicsIndex() {
  return html`<${Page} chapter="basics" kicker="Chapter 01" title="Cooking" italic="Basics" sub="Exact amounts, timings and temperatures. Every guide serves 4.">
    <div class="kitchen-poster-grid">
      ${K.BASICS.map((b, i) => html`<button key=${b.id} class=${"kitchen-basic-tile k-" + b.tone} onClick=${() => kgo("basics", b.id)}>
        <span class="kitchen-basic-n">${String(i + 1).padStart(2, "0")}</span>
        <span class="kitchen-basic-emoji">${b.emoji}</span>
        <strong>${b.name}</strong><small>${b.tagline}</small>
        <span class="kitchen-basic-meta"><span>⏱ ${b.time} min</span><span>serves 4</span></span>
      </button>`)}
    </div>
    <div class="kitchen-two">
      <${Box} title="Oven temperatures" tone="cream">
        <table class="kitchen-table"><thead><tr><th>Fan</th><th>Electric</th><th>Gas</th></tr></thead>
          <tbody>${OVEN.map((r) => html`<tr key=${r[0]}>${r.map((c) => html`<td>${c}</td>`)}</tr>`)}</tbody></table>
      </${Box}>
      <${Box} title="Handy measures" tone="sage">
        <${Hearts} items=${["1 tbsp = 3 tsp", "1 mug ≈ 250 ml", "75 g rice or couscous per person (dry)", "150 g chicken or mince per person", "A pinch ≈ ⅛ tsp"]} />
      </${Box}>
    </div>
  </${Page}>`;
}

function BasicPage({ id }) {
  const [got, setGot] = useState({});
  const b = K.basicFor(id);
  if (!b) return html`<${Page} chapter="basics" title="Guide" italic="not found">
    <${Soon} title="We couldn't find that guide" sub="It may have moved."><button class="btn sage sm" onClick=${() => kgo("basics")}>All basics</button></${Soon}></${Page}>`;
  const idx = K.BASICS.indexOf(b), prev = K.BASICS[idx - 1], next = K.BASICS[idx + 1];
  const garnish = [...new Set(b.youNeed.map((n) => K.foodEmoji(n.item, "")).filter((e) => e && e !== b.emoji))].slice(0, 2).concat("🌿");
  return html`<${Page} chapter="basics" cls="kitchen-poster" kicker=${`Cooking basics · ${idx + 1} of ${K.BASICS.length}`} title="How to make" italic=${b.title}>
    <div class="kitchen-hero">
      <${Photo} meal=${{ emoji: b.emoji, tone: b.tone }} garnish=${garnish} size="lg" />
      <div class="kitchen-stats">
        <div><span>🍽️</span><b>Serves 4</b></div>
        <div><span>⏱</span><b>${b.time} min</b><small>${b.prep} prep · ${b.cook} cook</small></div>
        <div class="wide"><span>🌡️</span><b>${b.temp}</b></div>
        ${b.ratio && html`<div class="wide"><span>⚖️</span><b>${b.ratio}</b><small>golden ratio</small></div>`}
      </div>
    </div>
    <p class="kitchen-tagline">${b.tagline}</p>
    <div class="kitchen-two kitchen-two-side">
      <${Box} title="You will need" tone="cream"><${Need} items=${b.youNeed} got=${got} onToggle=${(i) => setGot({ ...got, [i]: !got[i] })} /></${Box}>
      <${Box} title="Method"><${Steps} steps=${b.steps} /></${Box}>
    </div>
    <div class="kitchen-two">
      <${Box} title="Helpful tips" tone="blush"><${Hearts} items=${b.tips} /></${Box}>
      <${Box} title="Troubleshooting" tone="sage">
        <div class="kitchen-trouble">${b.troubleshoot.map((t, i) => html`<div key=${i}><b>${t.problem}</b><span>${t.fix}</span></div>`)}</div>
      </${Box}>
    </div>
    ${b.pairs && html`<p class="kitchen-pairs"><b>Perfect with</b> ${b.pairs.map((p) => html`<span key=${p} class="kitchen-pill">${p}</span>`)}</p>`}
    <div class="kitchen-prevnext no-print">
      ${prev ? html`<button class="btn ghost sm" onClick=${() => kgo("basics", prev.id)}>← ${prev.name}</button>` : html`<span></span>`}
      ${next ? html`<button class="btn ghost sm" onClick=${() => kgo("basics", next.id)}>${next.name} →</button>` : html`<span></span>`}
    </div>
  </${Page}>`;
}

/* ───────────── chapter 02: seasoning cheat sheets ───────────── */

function SeasoningsPage({ query }) {
  const f = K.SEASONING_GROUPS.some((g) => g.protein === query.protein) ? query.protein : "";
  const groups = K.SEASONING_GROUPS.filter((g) => !f || g.protein === f);
  const shelf = K.spiceUsage(), max = shelf[0].count;
  return html`<${Page} chapter="seasonings" kicker="Chapter 02 · Cheat sheets" title="Seasoning" italic="Cheat Sheets"
    sub="Each blend seasons about 600\u00a0g — enough for 4. Mix, rub, cook.">
    <div class="kitchen-how">
      <div><span>🥄</span><b>Mix</b><small>spices in a little bowl</small></div><i>→</i>
      <div><span>🫒</span><b>Rub</b><small>with the oil & liquids</small></div><i>→</i>
      <div><span>⏳</span><b>Rest</b><small>10 min or overnight</small></div>
    </div>
    <div class="kitchen-filter no-print">
      ${[["", "All 19"], ...K.SEASONING_GROUPS.map((g) => [g.protein, `${g.emoji} ${cap(g.protein)}`])].map(([id, label]) => html`
        <button key=${id} class=${"chip sm " + (f === id ? "active" : "")} onClick=${() => go("food/kitchen/seasonings", id ? { protein: id } : undefined)}>${label}</button>`)}
    </div>
    ${groups.map((g) => html`<section key=${g.protein} class="kitchen-section kitchen-group">
      <h2 class="kitchen-h2"><span>${g.emoji}</span> <em>${g.title}</em></h2>
      <div class="kitchen-jars">${K.SEASONINGS.filter((s) => s.protein === g.protein).map((s) => html`<${Jar} key=${s.id} s=${s} />`)}</div>
    </section>`)}
    <${Box} title="Your spice shelf" tone="cream" cls="kitchen-shelf">
      <p class="kitchen-sub sm">15 spices make all 19 blends. The bar shows how many blends use each one.</p>
      <ul>${shelf.map((x) => html`<li key=${x.spice}><span>${x.emoji} ${cap(x.spice)}</span>
        <span class="kitchen-shelf-bar"><i style=${`width:${Math.max(6, (x.count / max) * 100)}%`}></i></span><b>${x.count}</b></li>`)}</ul>
      <p class="kitchen-pairs"><b>Liquids</b> ${K.LIQUID_SHELF.map((l) => html`<span key=${l} class="kitchen-pill">${K.SPICE_EMOJI[l]} ${l}</span>`)}</p>
    </${Box}>
  </${Page}>`;
}

/* ───────────── chapters 03–07: meal ideas ───────────── */

function MealsPage({ meals, query }) {
  const [carb, setCarb] = useState("");
  const all = meals || [];
  const coll = K.COLLECTIONS.find((c) => c.id === query.collection);
  const protein = coll ? null : K.PROTEINS[query.protein] ? query.protein : "chicken";
  const meta = protein && K.PROTEINS[protein];
  const base = coll ? all.filter((m) => K.inCollection(m, coll)) : all.filter((m) => m.protein === protein);
  const carbs = [...new Set(base.map((m) => K.carbKey(m.carb)).filter(Boolean))];
  const active = carbs.includes(carb) ? carb : "";
  const list = active ? base.filter((m) => K.carbKey(m.carb) === active) : base;
  const tabs = K.PROTEIN_ORDER.filter((p) => K.PROTEINS[p].goal || all.some((m) => m.protein === p));
  const [t1, t2] = splitTitle(coll ? coll.title : `${meta.title} Meal Ideas`);
  const chapterNo = protein ? `Chapter 0${3 + Math.max(0, K.PROTEIN_ORDER.indexOf(protein))}` : "Collection";
  const blends = protein ? K.SEASONINGS.filter((s) => s.protein === protein) : [];
  const mixP = K.MIX_PROTEINS.find((x) => x.protein === protein);
  return html`<${Page} chapter="meals" kicker=${`${chapterNo} · ${plural(base.length, "recipe")}`} title=${t1} italic=${t2}
    sub=${coll ? "Recipes from every chapter that fit the theme." : "Protein · carb · veg · blend — tap a card for the full recipe."}>
    <div class="kitchen-tabs no-print">
      ${tabs.map((p) => html`<button key=${p} class=${"kitchen-tab " + (p === protein ? "on" : "")} onClick=${() => go("food/kitchen/meals", { protein: p })}>
        <span>${K.PROTEINS[p].emoji}</span>${K.PROTEINS[p].title}<small>${all.filter((m) => m.protein === p).length || ""}</small></button>`)}
    </div>
    ${coll && coll.basic && html`<button class="kitchen-row" onClick=${() => kgo("basics", coll.basic)}>
      <span class="kitchen-row-emoji">${coll.emoji}</span><span><strong>How to cook perfect ${coll.basic}</strong><small>Step-by-step guide with exact amounts</small></span>${icon("chev", 16)}</button>`}
    ${carbs.length > 1 && html`<div class="kitchen-filter no-print">
      <button class=${"chip sm " + (!active ? "active" : "")} onClick=${() => setCarb("")}>All</button>
      ${carbs.map((c) => html`<button key=${c} class=${"chip sm " + (active === c ? "active" : "")} onClick=${() => setCarb(c)}>${K.foodEmoji(c, "🍽️")} ${cap(c.replace("-", " "))}</button>`)}
    </div>`}
    ${meals === null ? html`<${Loading} />` : list.length ? html`<div class="kitchen-grid">${list.map((m) => html`<${MealCard} key=${m.id} meal=${m} />`)}</div>`
      : html`<${Soon} sub=${`The ${coll ? coll.title.toLowerCase() : meta.title.toLowerCase() + " recipes"} are being written into the book. Mix & Match can make one right now.`}>
          <button class="btn sage sm" onClick=${() => go("food/kitchen/mix", mixP ? { p: mixP.id } : undefined)}>Build a ${meta ? meta.title.toLowerCase() : ""} dinner</button></${Soon}>`}
    ${meta && html`<div class="kitchen-three">
      <${Box} title="Tips" tone="cream"><${Hearts} items=${meta.tips} /></${Box}>
      <${Box} title="Side ideas" tone="sage"><${Hearts} items=${meta.sides} /></${Box}>
      <${Box} title="Flavour boosters" tone="blush"><${Hearts} items=${meta.boosters} /></${Box}>
    </div>`}
    ${blends.length > 0 && html`<p class="kitchen-pairs"><b>${meta.title} blends</b>
      ${blends.map((s) => html`<button key=${s.id} class="kitchen-pill" onClick=${() => go("food/kitchen/seasonings", { protein })}>${s.emoji} ${s.name}</button>`)}</p>`}
  </${Page}>`;
}

/* ───────────── recipe card ───────────── */

function RecipePage({ id, meals }) {
  const [serves, setServes] = useState(4);
  const [have, setHave] = useState({});
  const [done, setDone] = useState({});
  if (meals === null) return html`<${Page} chapter="meals" title="Recipe" italic="card"><${Loading} /></${Page}>`;
  const meal = meals.find((m) => m.id === id);
  if (!meal) return html`<${Page} chapter="meals" kicker="Recipe card" title="Still" italic="simmering…">
    <${Soon} title="This recipe isn't in the book yet" sub="It may still be being written. Browse the meal ideas or build one with Mix & Match." /></${Page}>`;
  const p = K.proteinMeta(meal.protein), blend = K.seasoningFor(meal.seasoningId);
  const f = serves / (meal.serves || 4);
  const missing = meal.ingredients.filter((_, i) => !have[i]);
  const same = meals.filter((m) => m.protein === meal.protein && m.id !== meal.id);
  const start = Math.max(0, meals.indexOf(meal)) % Math.max(1, same.length);
  const more = [...same.slice(start), ...same.slice(0, start)].slice(0, 4);
  const fav = isFav(meal.id);
  const [t1, t2] = splitTitle(meal.name);
  const formula = [[p.emoji, "Protein", p.title], [K.foodEmoji(meal.carb, "🍽️"), "Carb", cap(meal.carb) || "—"],
    [K.foodEmoji(meal.veg[0], "🥗"), "Veg", meal.veg.map(cap).join(", ") || "—"], [blend ? blend.emoji : "🧂", "Blend", blend ? blend.name : "—"]];
  return html`<${Page} chapter="meals" cls="kitchen-recipe" kicker=${`${p.title} · recipe card`} title=${t1} italic=${t2}>
    <div class="kitchen-hero">
      <${Photo} meal=${meal} size="lg" />
      <div class="kitchen-stats">
        <div><span>⏱</span><b>${meal.time} min</b></div>
        <div><span>🍽️</span><b>Serves ${serves}</b></div>
        ${blend && html`<div class="wide"><span>${blend.emoji}</span><b>${blend.name}</b><small>seasoning blend</small></div>`}
        ${meal.tags.length > 0 && html`<div class="wide kitchen-tags">${meal.tags.slice(0, 4).map((t) => html`<span key=${t} class="kitchen-pill">${t}</span>`)}</div>`}
      </div>
    </div>
    <div class="kitchen-formula sm">${formula.map(([e, k, v], i) => html`${i > 0 && html`<i>+</i>`}<div key=${k}><span>${e}</span><small>${k}</small><b>${v}</b></div>`)}</div>
    <div class="kitchen-actions no-print">
      <button class=${"btn sm " + (fav ? "blush" : "ghost")} onClick=${() => toggleFav(meal)} aria-pressed=${fav}>${fav ? "♥ Favourite" : "♡ Favourite"}</button>
      <button class="btn sm sage" disabled=${!missing.length} onClick=${() => addToList(missing.map((x) => ({ name: x.item, qty: K.scaleAmount(x.amount, f), source: "kitchen:" + meal.id })))}>
        ${icon("cart", 16)} Add ${missing.length} to list</button>
      <button class="btn sm ghost" onClick=${() => window.print()}>${icon("print", 16)} Print</button>
    </div>
    <div class="kitchen-serves no-print"><span class="kitchen-kicker">Servings</span>
      <div class="seg">${[2, 4, 6].map((n) => html`<button key=${n} class=${serves === n ? "on" : ""} onClick=${() => { tap(); setServes(n); }}>${n}</button>`)}</div>
    </div>
    <div class="kitchen-two kitchen-two-side">
      <${Box} title=${`Ingredients · serves ${serves}`} tone="cream">
        <p class="kitchen-sub sm no-print">Tick what you've got — the rest can go straight on the shopping list.</p>
        <${Need} items=${meal.ingredients} got=${have} factor=${f} onToggle=${(i) => setHave({ ...have, [i]: !have[i] })} />
      </${Box}>
      <${Box} title="Method">
        ${f !== 1 && html`<p class="kitchen-sub sm">Amounts in the steps are for 4 — follow the ingredients list for ${serves}.</p>`}
        <${Steps} steps=${meal.steps} done=${done} onToggle=${(i) => setDone({ ...done, [i]: !done[i] })} />
      </${Box}>
    </div>
    <div class="kitchen-two">
      ${blend && html`<div class="kitchen-blend-wrap"><${Jar} s=${blend} factor=${f} serves=${serves} compact /></div>`}
      <${Box} title="Helpful tips" tone="blush">
        <${Hearts} items=${meal.tips.length ? meal.tips : [blend ? blend.tip : "Taste as you go and add salt at the end."]} />
        ${meal.sides.length > 0 && html`<p class="kitchen-pairs"><b>On the side</b> ${meal.sides.map((s) => html`<span key=${s} class="kitchen-pill">${s}</span>`)}</p>`}
      </${Box}>
    </div>
    ${more.length > 0 && html`<section class="kitchen-section no-print">
      <h2 class="kitchen-h2"><span>More</span> <em>${p.title.toLowerCase()} ideas</em></h2>
      <div class="kitchen-grid">${more.map((m) => html`<${MealCard} key=${m.id} meal=${m} />`)}</div>
    </section>`}
  </${Page}>`;
}

/* ───────────── chapter 08: weekly dinner plans ───────────── */

function PlanPage({ meals, query }) {
  const all = meals || [];
  const rot = useMemo(() => K.buildRotation(all), [meals]);
  const cur = K.currentWeekIndex(), today = K.todayDayIndex();
  const w = /^[1-4]$/.test(query.week || "") ? +query.week - 1 : cur;
  const week = rot[w];
  const shop = useMemo(() => K.shoppingListFor(w, all), [w, meals]);
  const kp = state.prefs.value.kitchen || {}, ticks = kp.ticks || {};
  const tk = (key) => `w${w + 1}:${key}`;
  const ticked = shop.aisles.reduce((n, a) => n + a.items.filter((x) => ticks[tk(x.key)]).length, 0);
  const saveTicks = (t) => setPrefs({ kitchen: { ...kp, ticks: t } });
  const untickAll = () => saveTicks(Object.fromEntries(Object.entries(ticks).filter(([k]) => !k.startsWith(`w${w + 1}:`))));
  const send = () => addToList(shop.aisles.flatMap((a) => a.items.filter((x) => !ticks[tk(x.key)]).map((x) => ({ name: x.name, qty: x.qty, source: `kitchen:plan-w${w + 1}` }))));
  return html`<${Page} chapter="plan" kicker="Chapter 08 · 4-week rotation" title="Weekly" italic="Dinner Plans"
    sub="Budget-friendly, varied, with a fakeaway Friday and a Sunday roast-ish. Tap any dinner for the recipe.">
    <div class="kitchen-weeks no-print">${rot.map((wk, i) => html`<button key=${i} class=${"kitchen-week-tab " + (i === w ? "on" : "")}
      onClick=${() => { tap(); go("food/kitchen/plan", { week: i + 1 }); }}><b>Week ${i + 1}</b><small>${wk.emoji} ${i === cur ? "this week" : wk.name}</small></button>`)}</div>
    <section class="kitchen-board">
      <header class="kitchen-board-head"><span class="kitchen-kicker">Week ${w + 1}${w === cur ? " · this week" : ""}</span><h2>${week.name} <span>${week.emoji}</span></h2></header>
      ${week.days.map(({ day, meal }, d) => {
        const blend = K.seasoningFor(meal.seasoningId), isToday = w === cur && d === today;
        return html`<button key=${day.id} class=${"kitchen-day " + (isToday ? "today" : "")} onClick=${() => openMeal(meal)}>
          <span class="kitchen-day-pill"><b>${day.label}</b>${isToday && html`<small>today</small>`}</span>
          <${Photo} meal=${meal} size="xs" />
          <span class="kitchen-day-text"><small>${day.emoji} ${day.theme}</small><strong>${meal.name}</strong>
            <span>${cap(meal.carb)}${blend ? " · " + blend.name : ""}${meal.generated ? " · mix & match" : ""}</span></span>
        </button>`;
      })}
    </section>
    <section class="kitchen-section kitchen-shop">
      <h2 class="kitchen-h2"><span>Shopping list</span> <em>week ${w + 1}</em></h2>
      <p class="kitchen-sub sm">${shop.count} items · ${ticked} ticked · spices & sauces: just check the shelf</p>
      <div class="kitchen-aisles">${shop.aisles.map((a) => html`<${Box} key=${a.id} title=${`${a.emoji} ${a.name}`} tone=${a.tone}>
        <ul class="kitchen-checks">${a.items.map((x) => { const on = !!ticks[tk(x.key)]; return html`<li key=${x.key}>
          <button class=${on ? "on" : ""} onClick=${() => { tap(); saveTicks({ ...ticks, [tk(x.key)]: !on }); }} aria-pressed=${on}>
            <span class="kitchen-tick">${on ? "✓" : ""}</span><span>${x.name}</span><b>${x.qty}</b></button></li>`; })}</ul>
      </${Box}>`)}</div>
      <div class="kitchen-btns no-print"><button class="btn sage sm" onClick=${send}>${icon("cart", 16)} Send to my shopping list</button>
        ${ticked > 0 && html`<button class="btn ghost sm" onClick=${untickAll}>Untick all</button>`}</div>
    </section>
    <section class="kitchen-section kitchen-break">
      <h2 class="kitchen-h2"><span>Prep</span> <em>notes</em></h2>
      <div class="kitchen-notes">${K.PREP_NOTES.map((n) => html`<${Box} key=${n.title} title=${`${n.emoji} ${n.title}`} tone="cream"><${Hearts} items=${n.points} /></${Box}>`)}</div>
    </section>
    <section class="kitchen-section">
      <h2 class="kitchen-h2"><span>Batch</span> <em>cooking ideas</em></h2>
      <div class="kitchen-batch">${K.BATCH_IDEAS.map((b) => html`<div key=${b.title} class="kitchen-batch-card">
        <span class="kitchen-batch-emoji">${b.emoji}</span><h3>${b.title}</h3>
        <div class="kitchen-batch-meta"><span class="kitchen-pill">Makes ${b.makes}</span><span class="kitchen-pill">${b.keeps}</span></div>
        <p>${Rich(b.how)}</p><p class="kitchen-batch-uses"><b>Use it for</b> ${b.uses.join(" · ")}</p></div>`)}</div>
    </section>
  </${Page}>`;
}

/* ───────────── chapter 09: mix & match ───────────── */

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const findOpt = (list, id, d) => list.find((x) => x.id === id) || list.find((x) => x.id === d) || list[0];

function MixPage({ query }) {
  const P = K.MIX_PROTEINS, C = K.MIX_CARBS, V = K.MIX_VEG;
  const [sel, setSel] = useState(() => ({ p: findOpt(P, query.p, "chicken-breast").id, c: findOpt(C, query.c, "couscous").id, v: findOpt(V, query.v, "tom-cuc").id, b: query.b || "" }));
  const [showAll, setShowAll] = useState(false);
  const p = findOpt(P, sel.p), c = findOpt(C, sel.c), v = findOpt(V, sel.v);
  const b = p.blends.includes(sel.b) ? sel.b : p.blends[0];
  const blend = K.seasoningFor(b);
  const dinner = useMemo(() => K.mixDinner(p, c, v, b), [p.id, c.id, v.id, b]);
  const list = K.mixList(), total = dinner.time;
  const set = (patch) => { tap(); setSel({ ...sel, ...patch }); };
  const surprise = () => {
    tap();
    for (let k = 0; k < 60; k++) {
      const rp = rnd(P), rb = rnd(rp.blends), rc = rnd(C), rv = rnd(V);
      if (K.mixCompatible(rp, rc, rv, rb)) { setSel({ p: rp.id, c: rc.id, v: rv.id, b: rb }); return; }
    }
  };
  const load = (r) => { tap(); setSel({ p: r.p.id, c: r.c.id, v: r.v.id, b: r.b.id }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const buy = [...p.ingredients, ...c.ingredients, ...v.ingredients];
  const pickers = [["1", "protein", P, "p"], ["2", "carb", C, "c"], ["3", "veg", V, "v"]];
  return html`<${Page} chapter="mix" kicker="Chapter 09 · the dinner formula" title="Mix &" italic="Match" sub="Pick one of each — every combination is a real dinner for 4.">
    <div class="kitchen-formula big">
      ${[[p.emoji, "protein", p.name], [c.emoji, "carb", c.name], [v.emoji, "veg", v.name], [blend.emoji, "blend", blend.name]].map(([e, k, n], i) => html`
        ${i > 0 && html`<i>+</i>`}<div key=${k}><span>${e}</span><small>1 ${k}</small><b>${n}</b></div>`)}
      <div class="kitchen-formula-eq"><i>=</i><span>🍽️</span><b>${dinner.name}</b><small>${dinner.subtitle}</small></div>
    </div>
    <p class="kitchen-count"><b>${fmtInt(K.mixCombos())}</b> different dinners from one little formula</p>
    <div class="kitchen-pickers no-print">
      ${pickers.map(([n, label, opts, key]) => html`<div key=${key} class="kitchen-picker"><span class="kitchen-kicker">${n} · pick a ${label}</span>
        <div class="chip-row">${opts.map((o) => html`<button key=${o.id} class=${"chip sm " + (sel[key] === o.id ? "active" : "")} onClick=${() => set({ [key]: o.id })}>${o.emoji} ${o.name}</button>`)}</div></div>`)}
      <div class="kitchen-picker"><span class="kitchen-kicker">4 · pick a blend</span>
        <div class="chip-row">${p.blends.map((id) => { const s = K.seasoningFor(id); return html`<button key=${id} class=${"chip sm " + (b === id ? "active" : "")} onClick=${() => set({ b: id })}>${s.emoji} ${s.name}</button>`; })}</div></div>
      <div class="kitchen-btns"><button class="btn blush" onClick=${surprise}>✨ Surprise me</button>
        <button class="btn ghost sm" onClick=${() => addToList(buy.map((x) => ({ name: x.item, qty: x.amount, source: "kitchen:mix" })))}>${icon("cart", 16)} Add to list</button></div>
    </div>
    ${!K.mixCompatible(p, c, v, b) && html`<p class="kitchen-note">🌿 An unusual pairing — it'll still work, but rice or a salad might suit it better.</p>`}
    <section class="kitchen-dinner">
      <div class="kitchen-dinner-head"><${Photo} meal=${dinner} size="sm" />
        <div><span class="kitchen-kicker">Your dinner · ${total} min · serves 4</span><h2 class="kitchen-dinner-name">${dinner.name}</h2><p class="kitchen-sub sm">${dinner.subtitle}</p></div></div>
      <div class="kitchen-gantt" role="img" aria-label="Cooking timeline">
        ${dinner.parts.map((x) => html`<div key=${x.role} class="kitchen-gantt-row"><span>${x.emoji} ${x.role}</span><div class="kitchen-gantt-track">
          <i class=${"r-" + x.role.toLowerCase()} style=${`left:${(x.start / total) * 100}%;width:${(x.minutes / total) * 100}%`}>${x.minutes}′</i></div></div>`)}
        <div class="kitchen-gantt-axis"><span>0</span><span>${Math.round(total / 2)} min</span><span>${total} min · eat!</span></div>
      </div>
      <div class="kitchen-parts">${dinner.parts.map((x) => html`<div key=${x.role} class="kitchen-part">
        <h3><span>${x.emoji}</span>${x.name}<small>${x.start ? `start at ${x.start} min` : "start here"} · ${x.minutes} min</small></h3>
        <ol>${x.steps.map((s, j) => html`<li key=${j}>${Rich(s)}</li>`)}</ol>
        ${x.basic && html`<button class="link small no-print" onClick=${() => kgo("basics", x.basic)}>Full ${x.name.toLowerCase()} guide →</button>`}</div>`)}</div>
      <div class="kitchen-two"><div class="kitchen-blend-wrap"><${Jar} s=${blend} compact /></div>
        <${Box} title="To buy" tone="cream"><ul class="kitchen-mini">${buy.map((x) => html`<li key=${x.item}><b>${x.amount}</b> ${x.item}</li>`)}</ul>
          <p class="kitchen-sub sm">+ the ${blend.name} blend from your spice shelf</p></${Box}></div>
    </section>
    <section class="kitchen-section kitchen-break">
      <h2 class="kitchen-h2"><span>${list.length}</span> <em>ready-made combinations</em></h2>
      <p class="kitchen-sub sm no-print">Tap any row to load it into the formula.</p>
      <div class=${"kitchen-chart " + (showAll ? "all" : "")}>
        ${P.map((pp) => html`<div key=${pp.id} class="kitchen-chart-group"><h3>${pp.emoji} ${pp.name}</h3>
          ${list.filter((r) => r.p.id === pp.id).map((r, i) => html`<button key=${r.id} class=${"kitchen-chart-row " + (i >= 3 ? "extra" : "")} onClick=${() => load(r)}>
            <span>${r.c.emoji} ${r.c.name}</span><span>${r.v.emoji} ${r.v.name}</span><span>${r.b.emoji} ${r.b.name}</span></button>`)}</div>`)}
      </div>
      ${!showAll && html`<button class="btn ghost sm no-print" onClick=${() => setShowAll(true)}>Show all ${list.length}</button>`}
    </section>
  </${Page}>`;
}

/* ───────────── chapter 10: shopping list (groceries collection) ───────────── */

function ShoppingPage({ meals }) {
  const [name, setName] = useState("");
  const items = state.groceries.value;
  const aisleOf = (it) => (K.aisleMeta(it.aisle) || { id: K.aisleFor(it.name) }).id;
  const groups = K.AISLES.map((a) => ({ ...a, items: items.filter((it) => aisleOf(it) === a.id).sort((x, y) => (x.done ? 1 : 0) - (y.done ? 1 : 0) || String(x.name).localeCompare(y.name)) }))
    .filter((g) => g.items.length);
  const done = items.filter((i) => i.done), left = items.length - done.length;
  const add = async (e) => {
    e.preventDefault();
    const n = name.trim(); if (!n) return;
    await upsert("groceries", { name: cap(n), qty: "", aisle: K.aisleFor(n), done: false, source: "kitchen" });
    setName("");
  };
  const clear = async () => { const n = done.length; for (const it of done) await remove("groceries", it.id); toast(`Cleared ${plural(n, "item")}`, { icon: "🧺" }); };
  const addWeek = () => addToList(K.shoppingListFor(K.currentWeekIndex(), meals || []).aisles.flatMap((a) => a.items.map((x) => ({ name: x.name, qty: x.qty, source: "kitchen:plan" }))));
  return html`<${Page} chapter="shopping" kicker="Chapter 10" title="Shopping" italic="List" sub="Grouped by aisle, so the big shop is one loop of the supermarket.">
    <div class="kitchen-shop-stats"><div><b>${left}</b><small>to get</small></div><div><b>${done.length}</b><small>in the trolley</small></div>
      <div class="kitchen-shop-bar"><i style=${`width:${items.length ? (done.length / items.length) * 100 : 0}%`}></i></div></div>
    <form class="kitchen-add no-print" onSubmit=${add}>
      <input placeholder="Add an item… e.g. cucumber" value=${name} onInput=${(e) => setName(e.target.value)} aria-label="Add an item" />
      <button class="btn sage" type="submit" aria-label="Add item">${icon("plus", 18)}</button></form>
    ${groups.length ? html`<div class="kitchen-aisles">${groups.map((g) => html`<${Box} key=${g.id} title=${`${g.emoji} ${g.name}`} tone=${g.tone}>
      <ul class="kitchen-checks">${g.items.map((it) => html`<li key=${it.id}>
        <button class=${it.done ? "on" : ""} onClick=${() => { tap(); upsert("groceries", { ...it, done: !it.done }); }} aria-pressed=${!!it.done}>
          <span class="kitchen-tick">${it.done ? "✓" : ""}</span><span>${it.name}</span><b>${it.qty || ""}</b></button>
        <button class="kitchen-del no-print" onClick=${() => remove("groceries", it.id)} aria-label=${"Remove " + it.name}>${icon("x", 14)}</button></li>`)}</ul>
    </${Box}>`)}</div>`
      : html`<${Soon} art="🧺" title="Your list is empty" sub="Add this week's dinners in one tap, or send ingredients from any recipe card.">
          <button class="btn sage sm" onClick=${addWeek}>Add this week's plan</button><button class="btn ghost sm" onClick=${() => kgo("plan")}>See the plan</button></${Soon}>`}
    ${items.length > 0 && html`<div class="kitchen-btns no-print">
      ${done.length > 0 && html`<button class="btn ghost sm" onClick=${clear}>Clear ${done.length} ticked</button>`}
      <button class="btn ghost sm" onClick=${addWeek}>+ This week's plan</button></div>`}
  </${Page}>`;
}
