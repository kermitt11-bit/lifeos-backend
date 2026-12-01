// Home — Daily Flow. "What version of today are we running?"
// Greeting, weather + insight, check-in, the day's mode, rings, the next best
// action, focus, routines, food / move / joy / room nudges, plan, habits, Bloom.
// The page visibly adapts: flow → soft (basics first) → battery → minimum viable day.

import { html, useState, useEffect, useRef } from "../lib/ui.js";
import { state, getDay, updateDay, bumpDay, upsert, remove } from "../lib/store.js";
import { go } from "../lib/router.js";
import { toast } from "../lib/toast.js";
import { icon } from "../lib/icons.js";
import { tap, success } from "../lib/haptic.js";
import { award, levelInfo, showUpStreak } from "../lib/bloom.js";
import { HOME } from "../lib/profile.js";
import { AiActions } from "../lib/ai.js";
import { Card, Ring, Bar, Chip, Checklist, Sheet, Stepper, Field } from "../lib/components.js";
import {
  dateKey, timePeriod, fmtTime, fmtHours, fmtSteps, fmtMl, isSameDay, pickDaily,
  MOODS, ENERGY, DAY_TYPES, HEALTH_MODES, DAY_MODES, dayModeFor, moodFor, energyFor,
} from "../lib/utils.js";
import {
  MVD_ITEMS, routineFor, suggestMode, currentMode, todayActions, insightFor,
  mealMoment, waterPace, blocksAround, todayBlocks, hobbyLogsOn, workoutsOn, mvdDone,
} from "../lib/flow.js";

/* ───────────── small hooks ───────────── */

/** Re-render every `ms` so the clock, meal windows and "right now" stay fresh. */
function useTick(ms = 30000) {
  const [, force] = useState(0);
  useEffect(() => { const t = setInterval(() => force((n) => n + 1), ms); return () => clearInterval(t); }, []);
}

/** Long-press opens `onLong`; a normal tap runs `onTap`. */
function useLongPress(onLong, onTap, ms = 520) {
  const timer = useRef(null), fired = useRef(false);
  const cancel = () => clearTimeout(timer.current);
  return {
    onPointerDown: () => { fired.current = false; cancel(); timer.current = setTimeout(() => { fired.current = true; tap(14); onLong(); }, ms); },
    onPointerUp: cancel, onPointerLeave: cancel, onPointerCancel: cancel,
    onContextMenu: (e) => e.preventDefault(),
    onClick: (e) => { if (fired.current) { fired.current = false; return; } onTap(e); },
  };
}

/* ───────────── weather (Open-Meteo, no key, 30-min cache) ───────────── */

const WX_KEY = "lifebloom:weather:v1";
const WX_URL = `https://api.open-meteo.com/v1/forecast?latitude=${HOME.lat}&longitude=${HOME.lon}&current=temperature_2m,apparent_temperature,weather_code,is_day&timezone=Europe%2FLondon`;
const WX_CODES = [ // [up to code, words, icon, wet]
  [0, "Clear", "sun", false], [1, "Mostly clear", "sun", false], [2, "Partly cloudy", "cloud", false],
  [3, "Cloudy", "cloud", false], [48, "Misty", "wind", false], [57, "Drizzle", "drop", true],
  [67, "Rain", "drop", true], [77, "Snow", "cloud", true], [82, "Showers", "drop", true],
  [86, "Snow showers", "cloud", true], [99, "Stormy", "drop", true],
];
function describeWeather(code, isDay = true) {
  const row = WX_CODES.find(([max]) => code <= max) || WX_CODES[3];
  const night = !isDay && row[2] === "sun";
  return { word: night ? (code === 0 ? "Clear night" : "Mostly clear") : row[1], icon: night ? "moon" : row[2], wet: row[3] };
}
function readWeather() {
  try {
    const c = JSON.parse(localStorage.getItem(WX_KEY) || "null");
    return c && Date.now() - c.at < 30 * 60000 ? c.data : null;
  } catch { return null; }
}
function useWeather() {
  const [wx, setWx] = useState(readWeather);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (wx) return;
    let alive = true;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    fetch(WX_URL, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("weather " + r.status))))
      .then((j) => {
        const c = j && j.current;
        if (!c || typeof c.temperature_2m !== "number") throw new Error("no weather");
        const data = { temp: Math.round(c.temperature_2m), feels: Math.round(c.apparent_temperature), code: c.weather_code, isDay: c.is_day !== 0 };
        try { localStorage.setItem(WX_KEY, JSON.stringify({ at: Date.now(), data })); } catch {}
        if (alive) setWx(data);
      })
      .catch(() => { if (alive) setFailed(true); })
      .finally(() => clearTimeout(t));
    return () => { alive = false; ctrl.abort(); };
  }, []);
  return { wx, failed, d: wx ? describeWeather(wx.code, wx.isDay) : null };
}

/* ───────────── copy ───────────── */

const GREET = { morning: "Good morning", afternoon: "Good afternoon", evening: "Good evening", night: "Hello, night owl" };
const LINES = {
  flow: {
    morning: "A soft, steady day awaits. Take it one breath at a time.",
    afternoon: "You're in the middle of it. Keep the rhythm, not the pressure.",
    evening: "The day is softening. Land it gently, one breath at a time.",
  },
  soft: "Lower the bar, keep the rhythm. Basics first — that's still a good day.",
  battery: "Protecting your energy today. Only what truly matters, nothing extra.",
  mvd: "Five tiny things. That's a full day today.",
};
function softLine(mode, period) {
  if (period === "night") return "The day is done. Whatever it was, let it be enough.";
  const l = LINES[mode] || LINES.flow;
  return typeof l === "string" ? l : l[period] || l.morning;
}
function eyebrow(now) {
  const wd = now.toLocaleDateString("en-GB", { weekday: "long" });
  const dm = now.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return `${wd}, ${dm} · ${fmtTime(now)}`;
}
const targets = () => ({ waterMl: 2000, sleepH: 8, steps: 8000, glassMl: 250, ...(state.prefs.value.targets || {}) });
const isWeekend = (d) => d.getDay() === 0 || d.getDay() === 6;

/** Which sections show, and in what order, for each version of the day. */
const ORDER = {
  flow:    ["rings", "now", "focus", "routine", "eatmove", "joyroom", "plan", "habits", "bloom", "off", "ai"],
  soft:    ["rings", "now", "eatmove", "routine", "focus", "joyroom", "habits", "plan", "bloom", "off", "ai"],
  battery: ["now", "rings", "focus", "gentle", "routine", "bloom", "off", "ai"],
  mvd:     ["mvd", "now", "rings", "off", "bloom", "ai"],
};

/* ───────────── the screen ───────────── */

export function HomeView() {
  useTick(30000);
  const now = new Date();
  const key = dateKey(now);
  const day = getDay(key);
  const prefs = state.prefs.value;
  const mode = currentMode(day);
  const suggested = suggestMode(day);
  const period = timePeriod(now);
  const dayType = day.dayType || (isWeekend(now) ? "weekend" : prefs.defaultDayType || "work");
  const weather = useWeather();
  const [sheet, setSheet] = useState(null);
  const [skipped, setSkipped] = useState([]);
  const [editingFocus, setEditingFocus] = useState(false);
  const [pulse, setPulse] = useState("");
  const checkinRef = useRef(null), focusRef = useRef(null);
  const name = (prefs.userName || "").trim();

  const flash = (id, el) => {
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    setPulse(id); setTimeout(() => setPulse(""), 1600);
  };

  /* ── actions ── */
  async function addGlass() {
    const { glassMl, goalGlasses } = waterPace(new Date(), getDay(key));
    const n = Math.floor(((Number(getDay(key).waterMl) || 0) + glassMl) / glassMl);
    await bumpDay("waterMl", glassMl, key);
    await award("water", { dedupeKey: `water:${key}:${n}`, silent: true });
    toast(n === goalGlasses ? `Glass ${n} — water goal met ✨` : `Glass ${n} of ${goalGlasses} · nicely done`, { icon: "💧" });
  }

  async function checkin(patch) {
    const cur = getDay(key);
    const next = { ...cur, ...patch };
    await updateDay({
      ...patch,
      checkinAt: cur.checkinAt || new Date().toISOString(),
      ...(cur.modeLocked ? {} : { mode: suggestMode(next) }),
    }, key);
    const id = `checkin:${key}`;
    const prev = state.moods.value.find((m) => m.id === id);
    const m = moodFor(next.mood);
    await upsert("moods", {
      ...(prev || {}), id, date: new Date().toISOString(), moodId: next.mood || null,
      score: m ? m.score : 5, energy: { depleted: 1, low: 3, medium: 6, high: 9 }[next.energy] ?? 6,
    });
    await award("checkin", { dedupeKey: "checkin:" + key });
    const after = currentMode(getDay(key));
    if (!cur.modeLocked && after !== currentMode(cur)) toast(`${dayModeFor(after).emoji} Switched to ${dayModeFor(after).label}`);
  }

  async function setDayType(id) {
    const cur = getDay(key);
    await updateDay({ dayType: id, ...(cur.modeLocked ? {} : { mode: suggestMode({ ...cur, dayType: id }) }) }, key);
  }
  async function chooseMode(id) {
    await updateDay({ mode: id, modeLocked: true }, key);
    const m = dayModeFor(id);
    toast(`${m.label} — the day bends with you`, { icon: m.emoji });
  }
  async function unlockMode() {
    await updateDay({ modeLocked: false, mode: suggestMode(getDay(key)) }, key);
    toast("Back to adapting to your check-in", { icon: "🌤" });
  }

  async function tickRoutine(which, id, on) {
    const next = { ...(getDay(key)[which] || {}), [id]: on };
    await updateDay({ [which]: next }, key);
    if (on && which === "morning" && id === "water" && !(Number(getDay(key).waterMl) > 0)) await addGlass();
    if (on && which === "morning" && id === "focus" && !getDay(key).focus) startFocus();
    const steps = routineFor(which, currentMode(getDay(key)));
    if (on && steps.length && steps.every((s) => next[s.id])) {
      success();
      await award("win", { xp: 8, label: which === "morning" ? "Morning reset done" : "Wound down gently", dedupeKey: `${which}:${key}` });
    }
  }

  async function tickMvd(id, on) {
    if (!on && mvdDone(getDay(key)).auto[id]) return toast("Already counted from your logs", { icon: "🤍" });
    await updateDay({ mvd: { ...(getDay(key).mvd || {}), [id]: on } }, key);
    const { done } = mvdDone(getDay(key));
    if (MVD_ITEMS.every((it) => done[it.id])) {
      success();
      await award("win", { xp: 15, label: "Minimum viable day — complete", dedupeKey: `mvd:${key}` });
    }
  }

  function startFocus() {
    setEditingFocus(true);
    setTimeout(() => { flash("focus", focusRef.current); focusRef.current?.focus(); }, 60);
  }
  async function saveFocus(text) {
    const t = text.trim();
    if (!t) return;
    const cur = getDay(key);
    await updateDay({ focus: t, focusDone: false, ...(timePeriod() === "morning" ? { morning: { ...(cur.morning || {}), focus: true } } : {}) }, key);
    setEditingFocus(false);
    toast("Focus set. Just that one thing.", { icon: "🎯" });
  }
  async function toggleFocusDone() {
    const on = !getDay(key).focusDone;
    await updateDay({ focusDone: on }, key);
    if (on) { success(); await award("win", { label: "Focus done", dedupeKey: `focus:${key}` }); }
  }

  async function runAction(a) {
    if (a.kind === "checkin") return flash("checkin", checkinRef.current);
    if (a.kind === "focus") return startFocus();
    if (a.kind === "water") return addGlass();
    if ((a.kind === "morning" || a.kind === "evening") && a.ref) return tickRoutine(a.kind, a.ref, true);
    if (a.kind === "mvd" && a.route === "home") return tickMvd(a.ref, true);
    go(a.route);
  }

  /* ── sections, in the order this version of the day wants ── */
  const actions = todayActions(now, 5);
  const water = waterPace(now, day);
  const blocks = blocksAround(now);
  const h = now.getHours();
  const routineWhich = h >= 5 && h < 13 ? "morning" : h >= 18 || h < 5 ? "evening" : null;
  const ctx = {
    time: `${eyebrow(now)} (${period})`, dayType: DAY_TYPES.find((t) => t.id === dayType)?.label,
    mode: `${dayModeFor(mode).label} — ${dayModeFor(mode).blurb}`,
    mood: moodFor(day.mood)?.label, energy: day.energy && energyFor(day.energy).label,
    body: HEALTH_MODES.find((x) => x.id === day.health)?.label, focus: day.focus,
    nextBlocks: [blocks.current, ...blocks.upcoming].filter(Boolean).slice(0, 4).map((b) => `${b.start} ${b.title}`),
    water: `${water.glasses} of ${water.goalGlasses} glasses`, sleep: day.sleepH ? fmtHours(day.sleepH) : null,
    steps: day.steps || null, weather: weather.wx ? `${weather.wx.temp}°C, ${weather.d.word.toLowerCase()}` : null,
    suggestedNext: actions[0]?.title,
  };

  const S = {
    rings: () => html`<${Rings} day=${day} water=${water} onEdit=${setSheet} onWater=${addGlass} />`,
    now: () => html`<${RightNow} actions=${actions} skipped=${skipped} mode=${mode} setSkipped=${setSkipped} run=${runAction} />`,
    focus: () => html`<${Focus} day=${day} mode=${mode} editing=${editingFocus} setEditing=${setEditingFocus}
      inputRef=${focusRef} pulse=${pulse === "focus"} save=${saveFocus} toggleDone=${toggleFocusDone} />`,
    routine: () => routineWhich && html`<${Routine} which=${routineWhich} day=${day} mode=${mode} onToggle=${tickRoutine} />`,
    eatmove: () => html`<div class="grid-2"><${EatCard} now=${now} /><${MoveCard} day=${day} mode=${mode} wx=${weather.d} /></div>`,
    joyroom: () => html`<div class="grid-2"><${JoyCard} now=${now} /><${RoomCard} now=${now} /></div>`,
    gentle: () => html`<div class="grid-2"><${EatCard} now=${now} /><${JoyCard} now=${now} restful /></div>`,
    plan: () => html`<${PlanCard} now=${now} />`,
    habits: () => html`<${Habits} now=${now} />`,
    mvd: () => html`<${MvdHero} day=${day} onToggle=${tickMvd} />`,
    bloom: () => html`<${BloomMini} />`,
    off: () => html`<${OffDay} mode=${mode} />`,
    ai: () => html`<${AiPlanner} ctx=${ctx} />`,
  };

  return html`<section class=${`screen home mode-${mode}`}>
    <header class="home-hero">
      <p class="eyebrow">${eyebrow(now)}</p>
      <h1 class="display">${GREET[period]},<br /><em>${name || "lovely"}.</em></h1>
      <p class="hero-sub">${softLine(mode, period)}</p>
    </header>

    <div class="home-duo">
      <${WeatherCard} weather=${weather} />
      <div class="card home-insight">
        <p class="card-kicker">${icon("spark", 13)} Insight</p>
        <p class="home-insight-text">${insightFor(day)}</p>
      </div>
    </div>

    <${CheckIn} day=${day} refEl=${checkinRef} pulse=${pulse === "checkin"} onSet=${checkin} />
    <${ModePicker} day=${day} mode=${mode} suggested=${suggested} dayType=${dayType}
      onMode=${chooseMode} onUnlock=${unlockMode} onDayType=${setDayType} />

    ${ORDER[mode].map((k) => html`<div key=${k} class=${"home-slot home-slot-" + k}>${S[k]()}</div>`)}

    ${sheet && html`<${NumbersSheet} day=${day} field=${sheet} onClose=${() => setSheet(null)} />`}
  </section>`;
}

/* ───────────── header cards ───────────── */

function WeatherCard({ weather }) {
  const { wx, failed, d } = weather;
  return html`<div class="card home-wx">
    <div class="home-wx-top"><p class="card-kicker">${HOME.area}</p><span class="home-wx-ico">${icon(d ? d.icon : "cloud", 28)}</span></div>
    ${wx
      ? html`<p class="home-temp">${wx.temp}°</p><p class="home-wx-sub">${d.word} · feels ${wx.feels}°</p>`
      : html`<p class="home-wx-calm">${failed ? "Fresh air counts" : "Checking the sky…"}</p><p class="home-wx-sub">${failed ? "Weather's having a quiet moment — peek outside instead." : "One moment."}</p>`}
  </div>`;
}

function CheckIn({ day, refEl, pulse, onSet }) {
  return html`<div class=${"card home-checkin " + (pulse ? "home-pulse" : "")} ref=${refEl}>
    <div class="card-head">
      <p class="card-kicker">How are you, really?</p>
      ${day.checkinAt && html`<span class="tag sage">${icon("check", 12)} ${fmtTime(day.checkinAt)}</span>`}
    </div>
    <div class="home-moods" role="group" aria-label="Mood">
      ${MOODS.map((m) => html`<button key=${m.id} class=${"home-mood " + (day.mood === m.id ? "on" : "")}
          aria-pressed=${day.mood === m.id} onClick=${() => { tap(); onSet({ mood: m.id }); }}>
          <span class="home-mood-emoji">${m.emoji}</span><span>${m.label}</span>
        </button>`)}
    </div>
    <div class="home-subrow">
      <span class="home-sublabel">Energy</span>
      <div class="home-chips">${ENERGY.map((e) => html`<${Chip} key=${e.id} cls="sm" active=${day.energy === e.id}
        onClick=${() => onSet({ energy: e.id })}>${e.emoji} ${e.short}</${Chip}>`)}</div>
    </div>
    <div class="home-subrow">
      <span class="home-sublabel">Body</span>
      <div class="home-chips">${HEALTH_MODES.map((x) => html`<${Chip} key=${x.id} cls="sm" active=${day.health === x.id}
        onClick=${() => onSet({ health: x.id })}>${x.emoji} ${x.label}</${Chip}>`)}</div>
    </div>
  </div>`;
}

function ModePicker({ day, mode, suggested, dayType, onMode, onUnlock, onDayType }) {
  const m = dayModeFor(mode);
  return html`<div class=${"card home-modes is-" + mode}>
    <p class="card-kicker">${icon("leaf", 13)} Daily flow</p>
    <h2 class="home-q">What version of today <em>are we running?</em></h2>
    <div class="home-chips home-daytypes" role="group" aria-label="Day type">
      ${DAY_TYPES.map((t) => html`<${Chip} key=${t.id} cls="sm" active=${dayType === t.id} onClick=${() => onDayType(t.id)}>${t.emoji} ${t.label}</${Chip}>`)}
    </div>
    <div class="home-mode-grid" role="group" aria-label="Version of today">
      ${DAY_MODES.map((x) => html`<button key=${x.id} class=${`home-mode is-${x.id} ${mode === x.id ? "on" : ""}`}
          aria-pressed=${mode === x.id} onClick=${() => { tap(); onMode(x.id); }}>
          ${suggested === x.id && html`<span class="home-badge">suggested</span>`}
          <span class="home-mode-emoji">${x.emoji}</span>
          <span class="home-mode-label">${x.label}</span>
        </button>`)}
    </div>
    <p class="home-mode-blurb"><strong>${m.emoji} ${m.label}.</strong> ${m.blurb}</p>
    <p class="home-mode-note">
      ${day.modeLocked
        ? html`You chose this — it's yours. <button class="link small" onClick=${onUnlock}>Let it adapt</button>`
        : day.checkinAt ? "Adapting to your check-in. Tap any version to choose your own." : "Check in above and it'll suggest the kindest version."}
    </p>
  </div>`;
}

/* ───────────── rings ───────────── */

function Rings({ day, water, onEdit, onWater }) {
  const t = targets();
  const press = useLongPress(() => onEdit("waterMl"), () => { tap(); onWater(); });
  const num = (n) => (Number.isInteger(n) ? n : n.toFixed(1));
  return html`<section class="section">
    <div class="section-head">
      <h2 class="section-title">Today's rings</h2>
      <button class="link small" onClick=${() => onEdit("sleepH")}>${icon("edit", 14)} Edit</button>
    </div>
    <div class="home-rings">
      <button class="home-ring-card" onClick=${() => { tap(); onEdit("sleepH"); }} aria-label="Sleep — edit">
        <${Ring} value=${day.sleepH || 0} max=${t.sleepH} size=${84} stroke=${8} color="var(--lavender)"
          center=${html`${day.sleepH ? num(day.sleepH) : "—"}<small>Sleep</small>`} />
        <span class="home-ring-sub">${icon("moon", 13)} ${day.sleepH ? fmtHours(day.sleepH) : "log sleep"}</span>
      </button>
      <button class="home-ring-card" onClick=${() => { tap(); onEdit("steps"); }} aria-label="Steps — edit">
        <${Ring} value=${day.steps || 0} max=${t.steps} size=${84} stroke=${8} color="var(--sage)"
          center=${html`${day.steps ? fmtSteps(day.steps) : "0"}<small>Steps</small>`} />
        <span class="home-ring-sub">${icon("steps", 13)} goal ${t.steps % 1000 ? fmtSteps(t.steps) : t.steps / 1000 + "k"}</span>
      </button>
      <button class="home-ring-card home-water" ...${press} aria-label="Add a glass of water (hold to edit)">
        <${Ring} value=${water.have} max=${water.target} size=${84} stroke=${8} color="var(--peach)"
          center=${html`${water.glasses}<small>of ${water.goalGlasses}</small>`} />
        <span class="home-ring-sub home-ring-add">${icon("drop", 13)} add glass</span>
      </button>
    </div>
  </section>`;
}

function NumbersSheet({ day, field, onClose }) {
  const t = targets();
  const [sleep, setSleep] = useState(Number(day.sleepH) || 0);
  const [steps, setSteps] = useState(Number(day.steps) || 0);
  const [glasses, setGlasses] = useState(Math.round((Number(day.waterMl) || 0) / t.glassMl));
  const origGlasses = Math.round((Number(day.waterMl) || 0) / t.glassMl);
  async function save() {
    const patch = { sleepH: sleep || null, steps: Math.max(0, Math.round(steps) || 0) };
    if (glasses !== origGlasses) patch.waterMl = glasses * t.glassMl;
    await updateDay(patch, day.id);
    if (sleep > 0) await award("sleep", { dedupeKey: `sleep:${day.id}`, silent: true });
    toast("Saved — your rings are up to date", { icon: "✨" });
    onClose();
  }
  return html`<${Sheet} title="Today's numbers" onClose=${onClose}
    actions=${html`<button class="link" onClick=${save}>Save</button>`}>
    <p class="muted small">Numbers are information, not a grade. Log what's useful; skip what isn't.</p>
    <div class=${"home-num " + (field === "sleepH" ? "home-pulse" : "")}>
      <${Field} label="Sleep last night" hint=${`Goal ${t.sleepH}h. Short nights happen — soft morning, then.`}>
        <${Stepper} value=${sleep} onChange=${setSleep} min=${0} max=${14} step=${0.5} unit="h" />
      </${Field}>
    </div>
    <div class=${"home-num " + (field === "steps" ? "home-pulse" : "")}>
      <${Field} label="Steps today" hint="Apple Health can fill this in via your Shortcut.">
        <input type="number" inputmode="numeric" min="0" step="100" value=${steps || ""} placeholder="e.g. 6400"
          onInput=${(e) => setSteps(Number(e.target.value) || 0)} />
      </${Field}>
    </div>
    <div class=${"home-num " + (field === "waterMl" ? "home-pulse" : "")}>
      <${Field} label=${`Water · glasses of ${t.glassMl} ml`} hint=${`${fmtMl(glasses * t.glassMl)} of ${fmtMl(t.waterMl)}`}>
        <${Stepper} value=${glasses} onChange=${setGlasses} min=${0} max=${20} />
      </${Field}>
    </div>
    <button class="btn block sage" onClick=${save}>Save</button>
  </${Sheet}>`;
}

/* ───────────── right now ───────────── */

const INLINE = ["checkin", "focus", "water", "morning", "evening"];
const actionKey = (x) => `${x.kind}:${x.ref || ""}`;
function RightNow({ actions, skipped, mode, setSkipped, run }) {
  if (!actions.length) return null;
  // "Something else" sets the current one aside (by identity, so it never leaks into a different list).
  const fresh = actions.filter((x) => !skipped.includes(actionKey(x)));
  const ordered = fresh.length ? [...fresh, ...actions.filter((x) => skipped.includes(actionKey(x)))] : actions;
  const a = ordered[0];
  const then = ordered.slice(1).filter((x) => x.kind !== "rest").slice(0, 2);
  const inline = INLINE.includes(a.kind) || (a.kind === "mvd" && a.route === "home");
  const onSkip = () => { tap(); setSkipped(fresh.length > 1 ? [...skipped, actionKey(a)] : []); };
  const kicker = mode === "mvd" ? "Your next tiny thing" : mode === "battery" ? "Just this, for now" : "Right now";
  return html`<div class=${"card home-now kind-" + a.kind}>
    <p class="card-kicker">${icon("clock", 13)} ${kicker}</p>
    <div class="home-now-main">
      <span class="home-now-emoji" aria-hidden="true">${a.emoji}</span>
      <div class="home-now-text">
        <h2 class="home-now-title">${a.title}</h2>
        <p class="home-now-why">${a.why}</p>
      </div>
    </div>
    <div class="home-now-actions">
      <button class="btn home-now-cta" onClick=${() => { tap(); run(a); }}>${inline && icon("check", 16)}${a.cta}${!inline && icon("chev", 16)}</button>
      ${actions.length > 1 && html`<button class="link muted small" onClick=${onSkip}>Something else</button>`}
    </div>
    ${then.length > 0 && html`<div class="home-then">
      <span class="home-then-label">then</span>
      ${then.map((x) => html`<button key=${x.kind + (x.ref || "")} class="home-then-row" onClick=${() => { tap(); run(x); }}>
        <span class="home-then-emoji">${x.emoji}</span><span class="home-then-title">${x.title}</span>${icon("chev", 14)}
      </button>`)}
    </div>`}
  </div>`;
}

/* ───────────── focus ───────────── */

const FOCUS_HINT = {
  flow: "The one thing that would make today feel good.",
  soft: "Something gentle that still moves you forward.",
  battery: "One thing only — and it's allowed to be tiny.",
  mvd: "Today the five tiny things are the focus.",
};
function Focus({ day, mode, editing, setEditing, inputRef, pulse, save, toggleDone }) {
  const [draft, setDraft] = useState(day.focus || "");
  useEffect(() => { if (editing) setDraft(day.focus || ""); }, [editing]);
  const showInput = editing || !day.focus;
  return html`<div class=${"card home-focus " + (pulse ? "home-pulse" : "")}>
    <div class="card-head">
      <p class="card-kicker">${icon("star", 13)} Today's focus</p>
      ${day.focus && !editing && html`<button class="link small" onClick=${() => setEditing(true)}>Change</button>`}
    </div>
    ${showInput
      ? html`<form class="home-focus-form" onSubmit=${(e) => { e.preventDefault(); save(draft); }}>
          <input ref=${inputRef} value=${draft} maxlength="120" placeholder=${mode === "battery" ? "e.g. Reply to one email" : "e.g. Finish the portfolio page"}
            onInput=${(e) => setDraft(e.target.value)} aria-label="Today's focus" />
          <button class="btn sm sage" type="submit" disabled=${!draft.trim()}>Set</button>
        </form>
        <p class="muted small">${FOCUS_HINT[mode]}${editing && day.focus ? html` <button class="link small" onClick=${() => setEditing(false)}>Cancel</button>` : ""}</p>`
      : html`<button class=${"home-focus-text " + (day.focusDone ? "done" : "")} onClick=${() => { tap(); toggleDone(); }} aria-pressed=${!!day.focusDone}>
          <span class=${"tick " + (day.focusDone ? "on" : "")}>${day.focusDone ? icon("check", 16) : ""}</span>
          <span class="home-focus-words">${day.focus}</span>
        </button>
        <p class="muted small">${day.focusDone ? "Done. Everything else today is a bonus ✨" : "Tap when it's done. Moving it to tomorrow is allowed too."}</p>`}
  </div>`;
}

/* ───────────── routines + MVD ───────────── */

function Routine({ which, day, mode, onToggle }) {
  const steps = routineFor(which, mode);
  if (!steps.length) return null;
  const done = day[which] || {};
  const n = steps.filter((s) => done[s.id]).length;
  const all = n === steps.length;
  const morning = which === "morning";
  const nextId = steps.find((s) => !done[s.id])?.id;
  const items = steps.map((s) => (s.id === nextId ? s : { ...s, sub: undefined }));
  const title = all ? (morning ? "Morning reset done. Soft start, secured." : "Wound down. Sleep well, truly.")
    : morning ? (mode === "flow" ? "Six small things, then the day is yours." : "Just the basics this morning.")
    : (mode === "flow" ? "Close the day gently." : "Only the bits that help you sleep.");
  return html`<div class=${"card home-routine is-" + which}>
    <div class="card-head">
      <div>
        <p class="card-kicker">${morning ? icon("sun", 13) : icon("moon", 13)} ${morning ? "Morning reset" : "Evening wind-down"}</p>
        <p class="home-routine-title">${title}</p>
      </div>
      <span class="home-count">${n}/${steps.length}</span>
    </div>
    <${Bar} value=${n} max=${steps.length} color=${morning ? "var(--butter)" : "var(--lavender)"} height=${6} />
    <div class="home-gap"></div>
    <${Checklist} items=${items} done=${done} compact onToggle=${(id, on) => onToggle(which, id, on)} />
  </div>`;
}

function MvdHero({ day, onToggle }) {
  const { done, auto } = mvdDone(day);
  const items = MVD_ITEMS.map((it) => (auto[it.id] ? { ...it, sub: "Counted from your logs ✓" } : it));
  const n = MVD_ITEMS.filter((it) => done[it.id]).length;
  return html`<div class="card home-mvd">
    <p class="card-kicker">🤍 Minimum viable day</p>
    <h2 class="home-mvd-title">Five tiny things. <em>That's a full day today.</em></h2>
    <div class="home-mvd-dots" aria-label=${`${n} of 5 done`}>${MVD_ITEMS.map((it) => html`<span key=${it.id} class=${done[it.id] ? "on" : ""}></span>`)}</div>
    <${Checklist} items=${items} done=${done} onToggle=${onToggle} />
    <p class="home-mvd-foot">${n === 5 ? "That's a full day. Truly. Rest now 🤍" : n ? `${n} of 5 — every single one counts.` : "Start with whichever feels easiest. Order doesn't matter."}</p>
  </div>`;
}

/* ───────────── eat / move / joy / room ───────────── */

function Tile({ cls, kicker, emoji, title, sub, onClick, children }) {
  return html`<${Card} cls=${"home-tile " + cls} onClick=${onClick}>
    <p class="card-kicker">${kicker}</p>
    <span class="home-tile-emoji" aria-hidden="true">${emoji}</span>
    <p class="home-tile-title">${title}</p>
    <p class="home-tile-sub">${sub}</p>
    ${children}
  </${Card}>`;
}

function EatCard({ now }) {
  const mm = mealMoment(now);
  const open = mm.current && !mm.current.settled ? mm.current : null;
  const slot = mm.due || open || mm.upcoming;
  const dots = html`<div class="home-slots" aria-label=${`${mm.eatenCount} of ${mm.slots.length} nourished`}>
    ${mm.slots.map((s) => html`<span key=${s.id} class=${s.eaten ? "on" : s.skipped ? "skip" : ""} title=${s.label}></span>`)}</div>`;
  if (!slot) return html`<${Tile} cls="home-eat" kicker="Kitchen's resting" emoji="🫖" title="Herbal tea & wind-down"
    sub=${`${mm.eatenCount} of ${mm.slots.length} nourished today`} onClick=${() => go("food")}>${dots}</${Tile}>`;
  const now_ = slot === mm.due;
  const treat = slot.kind === "treat";
  return html`<${Tile} cls="home-eat" kicker=${now_ ? "Eat now" : "Next meal"} emoji=${slot.emoji}
    title=${slot.planned?.name || (treat ? "Snack Box" : slot.label)}
    sub=${now_ ? `${slot.time} · ${slot.planned ? "planned" : treat ? "portioned & planned" : "something simple counts"}` : `around ${slot.time}${slot.planned ? " · planned" : ""}`}
    onClick=${() => go("food")}>${dots}</${Tile}>`;
}

function MoveCard({ day, mode, wx }) {
  const moved = workoutsOn(day.id);
  const e = day.energy || "medium";
  const wet = wx && wx.wet;
  const p = moved.length ? { k: "Moved today", em: "🌿", t: moved[0].name || "Movement done", s: "anything more is a bonus" }
    : e === "depleted" || mode === "mvd" ? { k: "Move gently", em: "🛏", t: "Stretch in bed", s: "5 min · counts fully" }
    : e === "low" || mode === "battery" ? (wet ? { k: "Move gently", em: "🧘🏽‍♀️", t: "Floor stretch flow", s: "10 min · it's wet out, stay cosy" }
      : { k: "Move gently", em: "🚶🏽‍♀️", t: "A 10-minute walk", s: "a 10-min walk counts" })
    : e === "high" && mode === "flow" ? { k: "Move now", em: "🏋🏽‍♀️", t: "Strength session", s: "30–45 min · you've got the glow" }
    : { k: "Move now", em: "🧘🏽‍♀️", t: "Living-room sculpt", s: `15–20 min · ${wet ? "indoors today" : "steady"}` };
  return html`<${Tile} cls="home-move" kicker=${p.k} emoji=${p.em} title=${p.t} sub=${p.s} onClick=${() => go("move")} />`;
}

const JOY_TITLES = ["Sketch one small thing", "One crochet row", "5 minutes of guitar", "Read five pages", "Take one pretty photo"];
const REST_TITLES = ["Lie down with a playlist", "A slow cup of tea, no phone", "Five pages of a comfort book"];
function JoyCard({ now, restful }) {
  const logs = hobbyLogsOn(dateKey(now));
  const hobbies = state.hobbies.value;
  if (logs.length) {
    const mins = logs.reduce((s, l) => s + (Number(l.minutes) || 0), 0);
    const hb = hobbies.find((x) => x.id === logs[0].hobbyId);
    return html`<${Tile} cls="home-joy" kicker="Joy today" emoji=${hb?.emoji || "🎨"} title=${hb?.name || "Joy time"}
      sub=${`${mins ? mins + " min" : "logged"} ✓ · more is welcome`} onClick=${() => go("joy")} />`;
  }
  if (restful) return html`<${Tile} cls="home-joy" kicker="Restful joy" emoji="🎧" title=${pickDaily(REST_TITLES, "rest", now)}
    sub="10 min · rest is productive" onClick=${() => go("joy")} />`;
  const hb = pickDaily(hobbies, "home-joy", now);
  return html`<${Tile} cls="home-joy" kicker="Joy now" emoji=${hb?.emoji || "🎨"}
    title=${hb ? `5 min of ${String(hb.name).toLowerCase()}` : pickDaily(JOY_TITLES, "joy", now)}
    sub="hobbies are part of the plan" onClick=${() => go(hb?.refId ? `joy/${hb.refId}` : "joy")} />`;
}

function RoomCard({ now }) {
  const habit = state.habits.value.find((x) => /room/i.test(x.name || ""));
  const done = habit && state.habitLogs.value.some((l) => l.habitId === habit.id && l.completed && isSameDay(l.date, now));
  const night = now.getHours() >= 20 || now.getHours() < 5;
  return html`<${Tile} cls="home-room" kicker=${done ? "Room reset ✓" : "Room reset"} emoji=${night ? "🕯" : "🧺"}
    title=${done ? "Calm space, calm head" : night ? "Night reset, 5 min" : "10-minute reset"}
    sub=${done ? "your room is holding you" : "one surface at a time"}
    onClick=${() => go(night ? "reset/room/night" : "reset/room/reset-10")} />`;
}

/* ───────────── plan, habits, bloom, off day, AI ───────────── */

const AREA_TONE = { care: "blush", food: "peach", move: "sage", joy: "lav", work: "sky", home: "butter", rest: "lav", social: "blush", learn: "sky" };
function PlanCard({ now }) {
  const all = todayBlocks(dateKey(now));
  const { current, upcoming } = blocksAround(now);
  const show = [current, ...upcoming].filter(Boolean).slice(0, 2);
  const doneN = all.filter((b) => b.status === "done").length;
  return html`<div class="card home-plan">
    <div class="card-head">
      <p class="card-kicker">${icon("plan", 13)} Today's plan</p>
      ${all.length > 0 && html`<button class="link small" onClick=${() => go("plan")}>Open plan</button>`}
    </div>
    ${!all.length ? html`<div class="home-plan-empty">
        <p class="home-tile-title">A plan that bends, not breaks.</p>
        <p class="muted small">Sketch a few soft blocks — moving or skipping them later is a skill, not a failure.</p>
        <button class="btn sm sage" onClick=${() => go("plan")}>${icon("plus", 15)} Shape today's plan</button>
      </div>`
    : !show.length ? html`<p class="home-tile-title">All of today's blocks are handled ✓</p>
        <p class="muted small">${doneN} done. The rest of the evening is yours.</p>`
    : html`<div class="home-blocks">${show.map((b) => html`<button key=${b.id} class="home-block" onClick=${() => go("plan")}>
        <span class="home-block-time">${b.start}</span>
        <span class="home-block-emoji">${b.emoji || "🗓"}</span>
        <span class="home-block-title">${b.title}</span>
        ${b === current ? html`<span class="tag sage">now</span>` : b.area && html`<span class=${"tag " + (AREA_TONE[b.area] || "")}>${b.area}</span>`}
      </button>`)}</div>`}
  </div>`;
}

function Habits({ now }) {
  const habits = state.habits.value.slice().sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")) || String(a.name).localeCompare(String(b.name)));
  const logs = state.habitLogs.value;
  const isDone = (hb) => logs.some((l) => l.habitId === hb.id && l.completed && isSameDay(l.date, now));
  async function toggle(hb) {
    tap();
    const existing = logs.find((l) => l.habitId === hb.id && isSameDay(l.date, now));
    if (existing) return remove("habitLogs", existing.id);
    success();
    await upsert("habitLogs", { habitId: hb.id, date: new Date().toISOString(), completed: true });
    await award("habit", { label: hb.name, dedupeKey: `habit:${hb.id}:${dateKey(now)}` });
  }
  const n = habits.filter(isDone).length;
  return html`<section class="section">
    <div class="section-head">
      <h2 class="section-title">Habits${habits.length ? ` · ${n}/${habits.length}` : ""}</h2>
      <button class="link small" onClick=${() => go("me/habits")}>${habits.length ? "All habits" : "Add one"}</button>
    </div>
    ${habits.length
      ? html`<div class="home-habits">${habits.map((hb) => {
          const on = isDone(hb);
          return html`<button key=${hb.id} class=${"home-habit " + (on ? "on" : "")} aria-pressed=${on} onClick=${() => toggle(hb)}>
            <span class="home-habit-ico">${on ? icon("check", 14) : hb.icon || "✓"}</span><span>${hb.name}</span>
          </button>`; })}</div>`
      : html`<button class="card home-habit-empty" onClick=${() => go("me/habits")}>
          <span class="muted small">No habits yet. Start with one tiny one — water before your phone is a lovely first.</span></button>`}
  </section>`;
}

function BloomMini() {
  const li = levelInfo();
  const streak = showUpStreak();
  return html`<${Card} cls="home-bloom" onClick=${() => go("me/bloom")}>
    <span class="home-bloom-badge" aria-hidden="true">${li.stage.emoji}</span>
    <span class="home-bloom-body">
      <span class="home-bloom-top"><span class="home-tile-title">Level ${li.level} · ${li.stage.name}</span><span class="muted xs">${li.into}/${li.need} XP</span></span>
      <${Bar} value=${li.into} max=${li.need} color="var(--sage)" height=${6} />
      <span class="muted small">${streak > 1 ? `${streak}-day soft streak of showing up` : "Every small thing here grows something."}</span>
    </span>
  </${Card}>`;
}

const OFF_PATHS = [["binge", "🍫", "After a binge"], ["overwhelmed", "🫧", "Overwhelmed"], ["exhausted", "🪫", "Exhausted"], ["wasted-day", "🌀", "Day got away"]];
function OffDay({ mode }) {
  return html`<div class=${"card home-off " + (mode === "mvd" || mode === "battery" ? "is-near" : "")}>
    <button class="home-off-main" onClick=${() => { tap(); go("reset"); }}>
      <span class="home-off-ico">${icon("heart", 20)}</span>
      <span class="home-off-text">
        <span class="home-tile-title">Off day? We've got a path for that.</span>
        <span class="muted small">Whatever happened — we begin again, gently. Recovery earns the most XP.</span>
      </span>
      <span class="row-chev">${icon("chev", 18)}</span>
    </button>
    <div class="home-chips">${OFF_PATHS.map(([id, e, l]) => html`<button key=${id} class="chip sm" onClick=${() => { tap(); go("reset/" + id); }}>${e} ${l}</button>`)}</div>
  </div>`;
}

function AiPlanner({ ctx }) {
  const [open, setOpen] = useState(false);
  return html`<div class=${"card home-ai " + (open ? "open" : "")}>
    <button class="home-ai-head" onClick=${() => { tap(); setOpen(!open); }} aria-expanded=${open}>
      <span class="card-kicker">${icon("spark", 13)} Plan my day with AI</span>
      <span class="home-ai-chev">${icon("chev", 16)}</span>
    </button>
    ${open && html`<div class="home-ai-body">
      <p class="muted small">Opens ChatGPT or Claude with your rules and today's context already written — time, mood, energy, mode, focus and plan.</p>
      <${AiActions} kind="planner" context=${ctx} compact />
    </div>`}
  </div>`;
}
