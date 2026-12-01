// Move — the hybrid fitness system. "Gently, consistently."
// #/move                 today's check-in → suggestion, quick starts, week, curl planner, browse
// #/move?mode=<mode>     browse sheet for a mode (period = period / crash mode)
// #/move?log=1           "log something else" sheet (deep-linkable from Home)
// #/move/<workoutId>     detail · ?guided=1 starts guided mode straight away
//
// Engine + data: lib/move-data.js. Pieces: lib/move-ui.js, lib/move-detail.js, lib/move-log.js.

import { html, useState } from "../lib/ui.js";
import { state, getDay, updateDay } from "../lib/store.js";
import { go } from "../lib/router.js";
import { icon } from "../lib/icons.js";
import { tap } from "../lib/haptic.js";
import { Hero, Section, Seg, ChipRow } from "../lib/components.js";
import { AiActions } from "../lib/ai.js";
import { streakOf, daysWith } from "../lib/bloom.js";
import { ENERGY, energyFor, HEALTH_MODES, dateKey, addDays, startOfWeek, fmtDate, parseKey } from "../lib/utils.js";
import { EQUIPMENT } from "../lib/profile.js";
import {
  suggestWorkout, defaultMinutes, defaultKit, hairPlan, MODES, MODE_ORDER, modeFor, workoutById, workoutsForMode,
} from "../lib/move-data.js";
import {
  Sweat, FocusTags, ModeTag, WorkoutTile, ModeSheet, RecentList, tCls, toneOf, favWorkoutIds, doneOn, dayOf, WHERE_LABEL,
} from "../lib/move-ui.js";
import { LogSheet } from "../lib/move-log.js";
import { WorkoutDetail } from "../lib/move-detail.js";

export function MoveView({ path = [], query = {} }) {
  if (path[1]) return html`<${WorkoutDetail} key=${path[1]} id=${path[1]} query=${query} />`;
  return html`<${MoveHome} query=${query} />`;
}

/* Today's setup (time / place / kit) is remembered for the day on this phone. */
const SETUP_KEY = "lifebloom.move.setup";
function loadSetup() {
  try { const s = JSON.parse(localStorage.getItem(SETUP_KEY) || "null"); if (s && s.date === dateKey()) return s; } catch { /* private mode */ }
  return null;
}
function saveSetup(s) { try { localStorage.setItem(SETUP_KEY, JSON.stringify({ ...s, date: dateKey() })); } catch { /* fine */ } }

const TIMES = [5, 10, 15, 20, 30, 45];
const PLACES = [{ id: "home", label: "Home", emoji: "🏡" }, { id: "gym", label: "Gym", emoji: "🏟" }];

function MoveHome({ query }) {
  const prefs = state.prefs.value;
  const day = getDay();
  const energy = day.energy || "medium";
  const health = day.health || "ok";
  const [setup, setSetupState] = useState(() => loadSetup() || { where: day.dayType === "gym" ? "gym" : "home", minutes: null, equipment: null });
  const setSetup = (patch) => setSetupState((s) => { const n = { ...s, ...patch }; saveSetup(n); return n; });
  const [ignoreHealth, setIgnoreHealth] = useState(false);
  const [logOpen, setLogOpen] = useState(false);

  const where = setup.where || "home";
  const equipment = setup.equipment || defaultKit(where, prefs.equipment);
  const effHealth = ignoreHealth ? "ok" : health;
  const minutes = setup.minutes || defaultMinutes(energy, effHealth);
  const hair = hairPlan(prefs.washDay);

  const today = dateKey();
  const logs = state.workouts.value.filter((r) => r.done !== false)
    .slice().sort((a, b) => dayOf(b).localeCompare(dayOf(a)) || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  const recentIds = logs.filter((r) => dayOf(r) < today && r.refId).slice(0, 3).map((r) => r.refId);
  const favIds = favWorkoutIds();
  const sug = suggestWorkout({ energy, minutes, equipment, where, health: effHealth, washDayToday: hair.sweatOk, recentIds, favIds });

  const kitOptions = EQUIPMENT.filter((e) => e.id !== "none" && (!(prefs.equipment || []).length || prefs.equipment.includes(e.id))
    && !(where === "home" && e.id === "gym"));
  const healthMode = HEALTH_MODES.find((h) => h.id === health);
  const healthLine = { period: "Period mode is on — warm, gentle picks first.", sick: "You're unwell — rest comes first today.",
    tired: "You're tired, so everything's a notch gentler.", lowmood: "Low mood — walks and dancing first; they help most." }[health];

  const closeMode = () => go("move");
  const showLog = logOpen || query.log === "1";
  const closeLog = () => { setLogOpen(false); if (query.log) go("move"); };

  const lastThree = logs.slice(0, 3).map((r) => `${fmtDate(parseKey(dayOf(r)))}: ${r.name || "movement"}${r.minutes ? ` (${r.minutes} min)` : ""}${r.source === "justfit" ? " via JustFit" : ""}`);
  const aiContext = {
    energy: energyFor(energy).label,
    "time I have": `${minutes} min`,
    where: WHERE_LABEL[where],
    equipment: equipment.map((id) => (EQUIPMENT.find((e) => e.id === id) || { label: id }).label).concat("bodyweight"),
    health: healthMode && health !== "ok" ? healthMode.label : undefined,
    "curly hair": hair.sweatOk ? `sweaty session is fine today (wash day is ${hair.washLabel})` : `keep it low-sweat today (wash day is ${hair.washLabel})`,
    "last 3 workouts": lastThree.length ? lastThree : "none logged yet",
    "app suggestion": `${sug.primary.name} (${sug.primary.minutes} min)`,
  };

  return html`<section class="screen move">
    <${Hero} eyebrow=${`Move · ${fmtDate(new Date(), { weekday: "long", day: "numeric", month: "short" })}`} title="Move" italic="gently, consistently."
      right=${html`<button class="icon-btn move-log-btn" aria-label="Log something else" onClick=${() => { tap(); setLogOpen(true); }}>${icon("plus", 20)}</button>`} />

    <div class="card move-setup">
      <div>
        <p class="move-label"><span>Today's energy</span><span class="move-label-hint">${energyFor(energy).label}</span></p>
        <div class="move-energy" role="radiogroup" aria-label="Energy">
          ${ENERGY.map((e) => html`<button key=${e.id} role="radio" aria-checked=${energy === e.id} class=${energy === e.id ? "on" : ""}
            onClick=${() => { tap(); updateDay({ energy: e.id }); }}><span class="move-energy-emoji">${e.emoji}</span>${e.short}</button>`)}
        </div>
      </div>
      <div>
        <p class="move-label"><span>Time I have</span>${!setup.minutes ? html`<span class="move-label-hint">suggested for your energy</span>` : ""}</p>
        <div class="move-time" role="radiogroup" aria-label="Minutes">
          ${TIMES.map((t) => html`<button key=${t} role="radio" aria-checked=${minutes === t} class=${minutes === t ? "on" : ""}
            onClick=${() => { tap(); setSetup({ minutes: t }); }}>${t}<small>m</small></button>`)}
        </div>
      </div>
      <div class="move-setup-row">
        <div class="move-setup-where">
          <p class="move-label"><span>Where</span></p>
          <${Seg} options=${PLACES} value=${where} onChange=${(id) => setSetup({ where: id, equipment: null })} />
        </div>
      </div>
      <div>
        <p class="move-label"><span>${where === "gym" ? "Using" : "Kit at hand"}</span><span class="move-label-hint">just you is always enough</span></p>
        <${ChipRow} multi options=${kitOptions} value=${equipment} onChange=${(v) => setSetup({ equipment: v })} />
      </div>
      ${healthLine && html`<div class=${"move-health " + (ignoreHealth ? "off" : "")}>
        <span>${healthMode ? healthMode.emoji : "🌱"} ${ignoreHealth ? "Showing everything today." : healthLine}</span>
        ${health !== "sick" || ignoreHealth ? html`<button class="link small" onClick=${() => setIgnoreHealth(!ignoreHealth)}>${ignoreHealth ? "Back to gentle" : "Show everything"}</button>` : ""}
      </div>`}
    </div>

    <${Suggested} sug=${sug} />

    <div class="grid-2 move-quick-grid">
      <button class=${"move-quick " + tCls("blush")} onClick=${() => { tap(); go("move", { mode: "period" }); }}>
        <span class="move-quick-emoji">🌸</span>
        <span class="move-quick-title">Period / crash mode</span>
        <span class="move-quick-sub">Warm, gentle, cramp-friendly. Moving at all is the win.</span>
        <span class="move-quick-go">See gentle options ${icon("chev", 14)}</span>
      </button>
      <button class=${"move-quick " + tCls("peach")} onClick=${() => { tap(); go("move/emergency-15-full", { guided: "1" }); }}>
        <span class="move-quick-emoji">⏱</span>
        <span class="move-quick-title">15-minute emergency</span>
        <span class="move-quick-sub">No kit, no changing. Anywhere, right now.</span>
        <span class="move-quick-go">Start now ${icon("chev", 14)}</span>
      </button>
    </div>

    <${ThisWeek} logs=${logs} />
    <${HairCard} hair=${hair} />
    <${Browse} />
    <${Favourites} ids=${favIds} />

    <${Section} title="Recent sessions" action=${logs.length ? "Log one" : null} onAction=${() => setLogOpen(true)}>
      ${logs.length
        ? html`<${RecentList} items=${logs.slice(0, 5)} />`
        : html`<div class="card move-empty"><span class="move-empty-emoji">🌱</span>
            <div><p class="serif">Nothing logged yet — and that's fine.</p><p class="muted small">A ten-minute walk is a perfect first entry.</p></div></div>`}
      <button class="btn ghost block move-logsome" onClick=${() => { tap(); setLogOpen(true); }}>${icon("plus", 18)} Log something else · walk, class, JustFit</button>
    </${Section}>

    <div class="card tone-lavender move-ai">
      <p class="card-kicker">${icon("spark", 14)} Want a fresh idea?</p>
      <p class="card-sub">Your energy, time, kit, hair day and last three sessions go along with the question.</p>
      <${AiActions} kind="workout" context=${aiContext} compact=${true} />
    </div>

    ${query.mode && MODES[query.mode] && html`<${ModeSheet} mode=${query.mode} onClose=${closeMode} />`}
    ${showLog && html`<${LogSheet} kind=${query.kind} onClose=${closeLog} />`}
  </section>`;
}

/* ───────────── suggested for you ───────────── */

function Suggested({ sug }) {
  const w = sug.primary;
  const done = doneOn(w.id);
  return html`<${Section} title="Suggested for you" cls="move-suggest">
    <div class=${"move-feature " + tCls(toneOf(w))}>
      <div class="move-feature-top">
        <div class="move-feature-tags">
          <${ModeTag} mode=${w.mode} />
          ${sug.rest ? html`<span class="move-modetag move-t-sage">🤍 Rest is training too</span>` : ""}
        </div>
        <span class="move-feature-emoji" aria-hidden="true">${w.emoji}</span>
      </div>
      <h3 class="move-feature-title">${w.name}</h3>
      <div class="move-meta">
        <span class="move-pill">${icon("clock", 15)} ${w.minutes} min</span>
        <span class="move-pill"><${Sweat} level=${w.sweat} label=${true} /></span>
        ${done && html`<span class="move-pill move-pill-done">${icon("check", 14)} Done today</span>`}
      </div>
      <${FocusTags} focus=${w.focus} />
      <p class="move-feature-why">${w.why}</p>
      <p class="move-feature-note">${sug.note}</p>
      <div class="move-feature-actions">
        <button class="btn sage" onClick=${() => { tap(); go("move/" + w.id, { guided: "1" }); }}>${icon("timer", 17)} Start</button>
        <button class="btn ghost" onClick=${() => { tap(); go("move/" + w.id); }}>See the moves</button>
      </div>
    </div>

    ${sug.gentler && html`<button class=${"move-gentler " + tCls(toneOf(sug.gentler))} onClick=${() => { tap(); go("move/" + sug.gentler.id); }}>
      <span class="move-gentler-ico">${sug.gentler.emoji}</span>
      <span class="move-gentler-text">
        <span class="move-gentler-kicker">Too much? Try this</span>
        <span class="move-gentler-name">${sug.gentler.name}</span>
        <span class="move-gentler-sub">${sug.gentler.minutes} min · ${modeFor(sug.gentler.mode).label}</span>
      </span>
      <span class="row-chev">${icon("chev", 18)}</span>
    </button>`}

    ${sug.alternatives.length > 0 && html`<div class="grid-2">
      ${sug.alternatives.map((a, i) => html`<${WorkoutTile} key=${a.id} w=${a} kicker=${i === 0 ? "Or" : "Also good"} />`)}
    </div>`}
  </${Section}>`;
}

/* ───────────── this week (Monday first, never guilt) ───────────── */

function ThisWeek({ logs }) {
  const start = startOfWeek(new Date());
  const keys = Array.from({ length: 7 }, (_, i) => dateKey(addDays(start, i)));
  const today = dateKey();
  const moved = new Set([...logs.map(dayOf), ...daysWith("move")]);
  const minsByDay = Object.fromEntries(keys.map((k) => [k, 0]));
  logs.forEach((r) => { const k = dayOf(r); if (k in minsByDay) minsByDay[k] += Number(r.minutes) || 0; });
  const total = Object.values(minsByDay).reduce((a, b) => a + b, 0);
  const count = keys.filter((k) => moved.has(k)).length;
  const streak = streakOf("move");
  const copy = count === 0 ? "A fresh page. One walk makes this a movement week."
    : count === 1 ? "One day in — and the first is the hardest. Lovely."
    : count <= 3 ? "A rhythm is forming. Consistency beats intensity, every time."
    : "Look at you go. Rest days are part of the plan too.";
  const letters = ["M", "T", "W", "T", "F", "S", "S"];
  return html`<div class="card move-week">
    <div class="card-head">
      <span class="card-kicker">${icon("plan", 14)} This week</span>
      ${streak > 0 && html`<span class="tag sage">🌿 ${streak}-day soft streak</span>`}
    </div>
    <div class="move-week-days">
      ${keys.map((k, i) => {
        const cls = ["move-day", moved.has(k) ? "moved" : "", k === today ? "today" : "", k > today ? "future" : ""].join(" ");
        return html`<div key=${k} class=${cls}>
          <span class="move-day-l">${letters[i]}</span>
          <span class="move-day-dot">${moved.has(k) ? icon("check", 15) : ""}</span>
          <span class="move-day-m">${minsByDay[k] ? `${minsByDay[k]}′` : ""}</span>
        </div>`;
      })}
    </div>
    <div class="move-week-stats">
      <div class="move-week-stat"><strong>${count}</strong><span>${count === 1 ? "day moved" : "days moved"}</span></div>
      <div class="move-week-stat"><strong>${total}</strong><span>minutes</span></div>
    </div>
    <p class="muted small">${copy}</p>
  </div>`;
}

/* ───────────── curly-hair planner ───────────── */

function HairCard({ hair }) {
  const todayDay = hair.week.find((d) => d.today);
  return html`<div class="card move-hair">
    <div class="card-head">
      <span class="card-kicker">👩🏽‍🦱 Curl-friendly planner</span>
      <button class="link small" onClick=${() => go("me/settings")}>Wash day: ${hair.washLabel}</button>
    </div>
    <p class="move-hair-rule">Sweaty sessions: best on <strong>${hair.washLabel}</strong> or the day before (<strong>${hair.eveLabel}</strong>).
      Other days: Pilates, walks, low-sweat strength.</p>
    <div class="move-hair-week">
      ${hair.week.map((d) => html`<div key=${d.id} class=${"move-hair-day " + (d.sweaty ? "sweaty " : "") + (d.today ? "today" : "")}>
        <span class="move-hair-l">${d.short}</span>
        <span class="move-hair-i">${d.wash ? "🚿" : d.sweaty ? "💦" : "🌿"}</span>
      </div>`)}
    </div>
    <div class="move-hair-today">
      <strong>Today (${todayDay ? todayDay.label : ""}):</strong> ${hair.line}
    </div>
  </div>`;
}

/* ───────────── browse by mode (Pinterest-ish) ───────────── */

function Browse() {
  return html`<${Section} title="Browse by mode">
    <div class="move-modes">
      ${MODE_ORDER.map((id, i) => {
        const m = MODES[id];
        const n = workoutsForMode(id).length;
        return html`<button key=${id} class=${"move-mode " + tCls(m.tone) + (i % 3 === 0 ? " tall" : "")}
          onClick=${() => { tap(); go("move", { mode: id }); }}>
          <span class="move-mode-emoji">${m.emoji}</span>
          <span class="move-mode-name">${m.label}</span>
          <span class="move-mode-blurb">${m.blurb}</span>
          <span class="move-mode-count">${n} sessions ${icon("chev", 13)}</span>
        </button>`;
      })}
    </div>
  </${Section}>`;
}

function Favourites({ ids }) {
  const list = ids.map(workoutById).filter(Boolean);
  if (!list.length) return null;
  return html`<${Section} title="Your favourites ★">
    <div class="scroll-x move-favs">${list.map((w) => html`<${WorkoutTile} key=${w.id} w=${w} />`)}</div>
  </${Section}>`;
}
