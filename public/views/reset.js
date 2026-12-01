// Reset — the Failure Recovery System.
// "Not punishment. Like: Okay. We are now in Recovery Mode."
// When she's overwhelmed or off track: simplify the day, give the easiest next step.
//
// Routes: #/reset · #/reset/<pathwayId> · #/reset/breathe · #/reset/ground
//         #/reset/room · #/reset/room/<flowId> · #/reset/room?recover=1 (the "room" pathway)
// Data:   recoveries {id, date, pathway, done:{}, prep:{}, note, startedAt, completedAt}
//         day.reset {next30:{}, room:{[flowId]:{done:{}, finishedAt}}}

import { html, useState, useEffect, useRef } from "../lib/ui.js";
import { state, upsert, getDay, updateDay, bumpDay } from "../lib/store.js";
import { go } from "../lib/router.js";
import { icon } from "../lib/icons.js";
import { toast } from "../lib/toast.js";
import { tap, success } from "../lib/haptic.js";
import { Checklist } from "../lib/components.js";
import { AiActions } from "../lib/ai.js";
import { award, recoveryWins } from "../lib/bloom.js";
import { dateKey, uuid, fmtMl, fmtTime, timePeriod, moodFor, energyFor, dayModeFor, shuffleSeeded } from "../lib/utils.js";
import { PATHWAYS, pathwayFor, roomFlowFor, easiestNextStep, next30, nextMealSlot } from "../lib/reset-data.js";
import { ResetTop, ResetTimer, BreathCircle, resetDay, patchResetDay, todaysRecovery, prefersReducedMotion, clearTimer } from "../lib/reset-widgets.js";
import { BreatheScreen, GroundScreen, RoomHub, RoomFlowScreen, ResetMissing } from "../lib/reset-screens.js";

export function ResetView({ path = [], query = {} }) {
  const [, sub, third] = path;
  if (!sub) return html`<${ResetHome} />`;
  if (sub === "breathe") return html`<${BreatheScreen} query=${query} />`;
  if (sub === "ground") return html`<${GroundScreen} />`;
  if (sub === "room") {
    if (third) return html`<${RoomFlowScreen} key=${third} flowId=${third} />`;
    if (query.recover) return html`<${PathwayScreen} key="room" p=${pathwayFor("room")} />`;
    return html`<${RoomHub} />`;
  }
  const p = pathwayFor(sub);
  return p ? html`<${PathwayScreen} key=${p.id} p=${p} />` : html`<${ResetMissing} what="recovery path" />`;
}

/** Deep link for a pathway ("room" lives under the Room hub's ?recover=1). */
const openPathway = (id) => (id === "room" ? go("reset/room", { recover: "1" }) : go(`reset/${id}`));
const glassMl = () => state.prefs.value.targets?.glassMl || 250;
async function addGlass() {
  const g = glassMl();
  const n = Math.floor(((Number(getDay().waterMl) || 0) + g) / g); // same XP key as Home/Food/Health
  await bumpDay("waterMl", g);
  await award("water", { dedupeKey: `water:${dateKey()}:${n}`, silent: true });
  success();
}
/** Eaten something in the last ~2.5 hours? (So we don't nag about food.) */
function ateRecently() {
  const since = Date.now() - 150 * 60 * 1000;
  return state.mealLogs.value.some((m) => m.status === "eaten" && m.date === dateKey() && m.at && new Date(m.at).getTime() >= since);
}
function aiContext(extra = {}) {
  const day = getDay();
  return {
    time: `${fmtTime(new Date())} (${timePeriod()})`,
    energy: day.energy && energyFor(day.energy).label,
    mood: day.mood && moodFor(day.mood)?.label,
    "today's mode": day.mode && dayModeFor(day.mode).label,
    water: day.waterMl ? fmtMl(day.waterMl) : undefined,
    ...extra,
  };
}

/* ═════════ #/reset — the sanctuary ═════════ */
function ResetHome() {
  const day = getDay();
  const wins = recoveryWins();
  const today = state.recoveries.value.filter((r) => r.date === dateKey() && r.completedAt);
  return html`<section class="screen reset-screen reset-home">
    <div class="reset-glow" aria-hidden="true"></div>
    <header class="reset-hero">
      <p class="eyebrow">Reset · ${fmtTime(new Date())}</p>
      <h1 class="reset-okay">Okay.</h1>
      <p class="reset-whisper">Let's make the next 30 minutes easy.</p>
      <p class="reset-lede">Nothing is ruined. One off moment changes nothing — we're just choosing the next small thing.</p>
    </header>

    <${EasiestStep} day=${day} />

    <section class="section">
      <div class="section-head"><h2 class="section-title">What happened?</h2><span class="muted small">No judgement here</span></div>
      <div class="reset-grid">
        ${PATHWAYS.map((p) => html`<${PathwayTile} key=${p.id} p=${p} />`)}
      </div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">Quick tools</h2></div>
      <div class="reset-tools">
        ${[["reset/breathe", "wind", "Breathe", "lavender"], ["reset/ground", "leaf", "Ground", "sage"], ["reset/room", "room", "Room reset", "peach"]].map(([to, ico, label, tone]) => html`
          <button key=${to} class="reset-tool" onClick=${() => { tap(); go(to); }}>
            <span class=${`reset-tool-ico tone-${tone}`}>${icon(ico, 24)}</span><span>${label}</span>
          </button>`)}
      </div>
    </section>

    <${Next30} day=${day} />
    <${ModeCard} day=${day} />

    ${(wins > 0 || today.length > 0) && html`<div class="card reset-tally">
      <span class="reset-tally-heart" aria-hidden="true">🤍</span>
      <div>
        <p class="reset-tally-title">${wins} recovery ${wins === 1 ? "win" : "wins"} so far</p>
        <p class="muted small">${today.length
          ? `Today: ${today.map((r) => pathwayFor(r.pathway)?.label.toLowerCase()).filter(Boolean).join(", ")} — and you came back.`
          : "Each one is worth more XP than anything else in Life Bloom."}</p>
      </div>
    </div>`}

    <div class="card reset-ai">
      <${AiActions} kind="reset" context=${aiContext()} label="Want a custom 30-minute path?" />
    </div>

    <p class="reset-footnote">Having a really hard time? You don't have to hold it alone.
      Samaritans are free, any time: <a href="tel:116123">116 123</a>.</p>
  </section>`;
}

function PathwayTile({ p }) {
  const rec = todaysRecovery(p.id);
  const n = rec ? p.steps.filter((s) => (rec.done || {})[s.id]).length : 0;
  const status = rec?.completedAt ? "Recovered today 🤍" : rec ? `In progress · ${n}/${p.steps.length}` : p.hint;
  return html`<button class=${`reset-tile tone-${p.tone}` + (rec && !rec.completedAt ? " live" : "")} onClick=${() => { tap(); openPathway(p.id); }}>
    <span class="reset-tile-emoji" aria-hidden="true">${p.emoji}</span>
    <span class="reset-tile-label">${p.label}</span>
    <span class="reset-tile-hint">${status}</span>
  </button>`;
}

/* "Just give me the easiest next step" */
const TUNE = [
  { id: "low", label: "Low", emoji: "🌧", patch: { mood: "low" } },
  { id: "anxious", label: "Anxious", emoji: "🫧", patch: { mood: "anxious" } },
  { id: "foggy", label: "Foggy", emoji: "☁️", patch: { mood: "foggy" } },
  { id: "tired", label: "Exhausted", emoji: "🪫", patch: { energy: "depleted" } },
];
function EasiestStep({ day }) {
  const [open, setOpen] = useState(false);
  const [skip, setSkip] = useState(0);
  const [didWater, setDidWater] = useState(false);
  const s = easiestNextStep({
    hour: new Date().getHours(), now: new Date(), energy: day.energy, mood: day.mood, skip,
    waterMl: Number(day.waterMl) || 0, waterTarget: state.prefs.value.targets?.waterMl || 2000, ateRecently: ateRecently(),
  });
  if (!open) {
    return html`<button class="reset-easiest" onClick=${() => { tap(); setOpen(true); }}>
      <span class="reset-easiest-spark">${icon("spark", 20)}</span>
      <span class="reset-easiest-text">Just give me the easiest next step</span>
      <span class="reset-easiest-arrow">${icon("chev", 20)}</span>
    </button>`;
  }
  const other = () => { tap(); setDidWater(false); setSkip(skip + 1); };
  const water = async () => { await addGlass(); setDidWater(true); toast(`One glass. That counts 💧`); };
  return html`<div class="card reset-step-card" key=${s.id}>
    <div class="card-head">
      <span class="card-kicker">${icon("spark", 14)} Your easiest next step</span>
      ${s.est && html`<span class="tag lav">${s.est}</span>`}
    </div>
    <div class="reset-step-main">
      <span class="reset-step-emoji" aria-hidden="true">${s.emoji}</span>
      <p class="reset-step-title">${s.title}</p>
    </div>
    <p class="reset-step-sub">${s.sub}</p>
    ${s.because.length > 0 && html`<p class="faint xs">Because ${s.because.slice(0, 2).join(" and ")}.</p>`}
    <div class="reset-step-actions">
      ${s.action === "water"
        ? html`<button class="btn lav" disabled=${didWater} onClick=${water}>${didWater ? "Done ✓" : `+1 glass (${glassMl()} ml)`}</button>`
        : html`<button class="btn lav" onClick=${() => { tap(); go(s.to, s.query); }}>${s.cta || "Let's do it"} ${icon("chev", 16)}</button>`}
      ${s.action === "water" && s.to && html`<button class="btn ghost sm" onClick=${() => go(s.to, s.query)}>${s.cta}</button>`}
      <button class="link muted" onClick=${other}>Something else</button>
    </div>
    <div class="reset-tune">
      <span class="faint xs">Tune it — right now I feel</span>
      <div class="chip-wrap">
        ${TUNE.map((t) => {
          const on = Object.entries(t.patch).every(([k, v]) => day[k] === v);
          return html`<button key=${t.id} class=${"chip sm" + (on ? " active" : "")}
            onClick=${async () => { tap(); await updateDay(t.patch); setSkip(0); setDidWater(false); }}>${t.emoji} ${t.label}</button>`;
        })}
      </div>
    </div>
  </div>`;
}

/* The next 30 minutes: three tiny steps, remembered for today. */
function Next30({ day }) {
  const steps = next30(day, { now: new Date(), ateRecently: ateRecently() });
  const done = resetDay().next30 || {};
  const n = steps.filter((s) => done[s.id]).length;
  async function toggle(s, on) {
    tap();
    await patchResetDay((r) => { r.next30 = { ...(r.next30 || {}) }; if (on) r.next30[s.id] = true; else delete r.next30[s.id]; return r; });
    const d = resetDay().next30 || {};
    if (on && steps.every((x) => d[x.id])) {
      success();
      await award("win", { dedupeKey: `reset30:${dateKey()}`, label: "Next 30 minutes, done" });
    }
  }
  return html`<section class="section">
    <div class="section-head"><h2 class="section-title">The next 30 minutes</h2><span class="muted small">${n === 3 ? "All done 🤍" : `${n} of 3`}</span></div>
    <ol class="reset-path">
      ${steps.map((s, i) => html`<li key=${s.id} class=${"reset-path-step" + (done[s.id] ? " done" : "")}>
        <button class="reset-path-dot" aria-pressed=${!!done[s.id]} aria-label=${`${done[s.id] ? "Undo" : "Done"}: ${s.label}`}
          onClick=${() => toggle(s, !done[s.id])}>${done[s.id] ? icon("check", 16) : i + 1}</button>
        <div class="reset-path-body">
          <span class="reset-path-when">${s.when} · ${s.mins} min</span>
          <span class="reset-path-label">${s.emoji} ${s.label}</span>
          <span class="reset-path-sub">${s.sub}</span>
        </div>
        ${s.action === "water" && !done[s.id]
          ? html`<button class="chip sm" onClick=${async () => { await addGlass(); toggle(s, true); }}>+1 glass</button>`
          : s.to && html`<button class="icon-btn sm" aria-label=${`Open: ${s.label}`} onClick=${() => { tap(); go(s.to, s.query); }}>${icon("chev", 16)}</button>`}
      </li>`)}
    </ol>
  </section>`;
}

/* One tap: Minimum Viable Day. */
function ModeCard({ day }) {
  const [change, setChange] = useState(false);
  const set = async (mode) => {
    tap();
    await updateDay({ mode, modeLocked: true });
    setChange(false);
    const m = dayModeFor(mode);
    toast(`Today is now a ${m.label} ${m.emoji}`);
  };
  if (day.mode === "mvd") {
    return html`<div class="card reset-mode on">
      <div class="reset-mode-row">
        <span class="reset-bubble tone-lavender" aria-hidden="true">🤍</span>
        <div><p class="reset-mode-title">Today is a Minimum Viable Day</p><p class="muted small">Five tiny things. That's a full day today.</p></div>
      </div>
      ${change
        ? html`<div class="chip-wrap">${["soft", "battery", "flow"].map((m) => html`<button key=${m} class="chip sm" onClick=${() => set(m)}>${dayModeFor(m).emoji} ${dayModeFor(m).label}</button>`)}</div>`
        : html`<button class="link muted" onClick=${() => setChange(true)}>Feeling better? Change today's mode</button>`}
    </div>`;
  }
  return html`<div class="card reset-mode">
    <div class="reset-mode-row">
      <span class="reset-bubble tone-lavender" aria-hidden="true">🤍</span>
      <div><p class="reset-mode-title">Make today a Minimum Viable Day</p><p class="muted small">Five tiny things. That's a full day today — and it still counts.</p></div>
    </div>
    <button class="btn lav block" onClick=${() => set("mvd")}>Switch today to Minimum Viable Day</button>
  </div>`;
}

/* ═════════ #/reset/<pathwayId> — "Okay. We're in Recovery Mode." ═════════
   One recovery record per start. Leaving and coming back resumes today's.
   Finishing (all steps, or "done enough") awards the recovery XP exactly once. */
const timerId = (p, s) => `${p.id}:${dateKey()}:${s.id}`;
const PHONE = /(0808 801 0677|116 123)/;
const withTel = (text) => text.split(PHONE).map((part, i) =>
  PHONE.test(part) ? html`<a key=${i} href=${"tel:" + part.replace(/\s/g, "")}>${part}</a>` : part);

function PathwayScreen({ p }) {
  const rec = todaysRecovery(p.id);
  const done = rec?.done || {};
  const count = p.steps.filter((s) => done[s.id]).length;
  const complete = !!rec?.completedAt;
  const current = p.steps.find((s) => !done[s.id])?.id;
  const [open, setOpen] = useState({});
  const [celebrate, setCelebrate] = useState(false);
  const [gen, setGen] = useState(0);
  const queue = useRef(Promise.resolve());
  const winRef = useRef(null);

  useEffect(() => {
    if (celebrate && winRef.current) winRef.current.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  }, [celebrate]);

  const enqueue = (fn) => (queue.current = queue.current.then(fn).catch((e) => console.error("recovery", e)));
  const fresh = () => upsert("recoveries", {
    id: uuid(), date: dateKey(), pathway: p.id, done: {}, prep: {}, note: "",
    startedAt: new Date().toISOString(), completedAt: null,
  });
  const ensure = async () => todaysRecovery(p.id) || fresh();
  async function markComplete(cur) {
    const r = await upsert("recoveries", { ...cur, completedAt: new Date().toISOString() });
    success();
    setCelebrate(true);
    await award("recovery", { dedupeKey: "recovery:" + r.id, label: p.win, meta: { pathway: p.id } });
  }
  const patch = (fn, { autoComplete = true } = {}) => enqueue(async () => {
    const cur = await ensure();
    const saved = await upsert("recoveries", fn({ ...cur, done: { ...(cur.done || {}) }, prep: { ...(cur.prep || {}) } }));
    if (autoComplete && !saved.completedAt && p.steps.every((s) => saved.done[s.id])) await markComplete(saved);
  });
  const setStep = (id, on) => patch((r) => { if (on) r.done[id] = true; else delete r.done[id]; return r; });
  const saveNote = (note, tickId) => patch((r) => { r.note = note; if (tickId && note.trim()) r.done[tickId] = true; return r; });
  const setPrep = (id, on) => patch((r) => { if (on) r.prep[id] = true; else delete r.prep[id]; return r; }, { autoComplete: false });
  const finishEarly = () => enqueue(async () => { const cur = await ensure(); if (!cur.completedAt) await markComplete(cur); });
  const startFresh = () => enqueue(async () => {
    p.steps.forEach((s) => clearTimer(timerId(p, s)));
    await fresh();
    setCelebrate(false); setOpen({}); setGen((g) => g + 1);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  });

  return html`<section class="screen reset-screen reset-pathway">
    <div class=${`reset-glow ${p.tone}`} aria-hidden="true"></div>
    <${ResetTop} label=${`${p.emoji} ${p.label}`} />
    <header class="reset-hero">
      <p class="reset-whisper">Okay.</p>
      <h1 class="display reset-mode-head">We're in<br/><em>Recovery Mode</em> 🤍</h1>
      <p class="reset-lede">${p.intro}</p>
    </header>

    <div class="reset-progress" role="img" aria-label=${`${count} of ${p.steps.length} steps done`}>
      <div class="reset-progress-dots">${p.steps.map((s) => html`<span key=${s.id} class=${done[s.id] ? "on" : ""}></span>`)}</div>
      <span class="muted small">${complete ? "Recovered 🤍" : count ? `${count} of ${p.steps.length} · no rush` : "One small step at a time"}</span>
    </div>

    <ol class="reset-steps" key=${gen}>
      ${p.steps.map((s) => html`<${StepItem} key=${s.id} s=${s} p=${p} rec=${rec}
        done=${!!done[s.id]} current=${!complete && s.id === current} open=${!!open[s.id]}
        onOpen=${() => { tap(); setOpen({ ...open, [s.id]: !open[s.id] }); }}
        onToggle=${(on) => { tap(); setStep(s.id, on); }}
        onTick=${() => setStep(s.id, true)} onNote=${saveNote} />`)}
    </ol>

    ${!complete && count > 0 && html`<div class="card reset-enough">
      <p class="reset-enough-title">Done enough for now?</p>
      <p class="muted small">That counts — fully. All-or-nothing is exactly the thing we're unlearning.</p>
      <button class="btn soft reset-soft-lav" onClick=${() => { tap(); finishEarly(); }}>Close this recovery 🤍</button>
    </div>`}

    ${complete && html`<div ref=${winRef} class="reset-win-anchor">
      <${WinCard} p=${p} rec=${rec} onPrep=${setPrep} onFresh=${startFresh} />
    </div>`}

    ${p.support && html`<p class="reset-support">${withTel(p.support)}</p>`}

    <div class="card reset-ai">
      <${AiActions} kind="reset" label="Want this tailored to right now?"
        context=${aiContext({ pathway: p.label, "steps done": p.steps.filter((s) => done[s.id]).map((s) => s.label) })}
        extra=${`I'm in the "${p.label}" recovery pathway in my app. Keep it non-punitive and tiny.${p.id === "binge" ? " No restriction, no skipping meals, no compensating, no calorie talk — the next meal is a normal one." : ""}`} />
    </div>
  </section>`;
}

const PILL = { water: "💧 Glass", breathe: "🌬 Breathe", timer: "⏱ Timer", note: "✍️ Write it", walk: "🌿 Walk timer", meal: "🍽 Meal ideas", room: "🕯 Room flow", mode: "🤍 Switch mode" };

function StepItem({ s, p, rec, done, current, open, onOpen, onToggle, onTick, onNote }) {
  const kind = (s.widget || "").split(":")[0];
  const showWidget = kind && !done && (current || open);
  const showPill = kind && !done && !current;
  return html`<li class=${"reset-stepi" + (done ? " done" : "") + (current ? " current" : "")}>
    <button class="reset-stepi-row" aria-pressed=${done} onClick=${() => onToggle(!done)}>
      <span class=${"tick" + (done ? " on" : "")}>${done ? icon("check", 16) : ""}</span>
      <span class="reset-stepi-text">
        ${(current || s.est) && html`<span class="reset-stepi-kicker">${current ? "Now" : ""}${current && s.est ? " · " : ""}${s.est}</span>`}
        <span class="reset-stepi-label">${s.label}</span>
        ${!done && html`<span class="reset-stepi-sub">${s.sub}</span>`}
        ${done && kind === "note" && rec?.note && html`<span class="reset-stepi-quote">“${rec.note}”</span>`}
      </span>
    </button>
    ${showWidget && html`<div class="reset-widget"><${StepWidget} s=${s} p=${p} rec=${rec} onTick=${onTick} onNote=${onNote} /></div>`}
    ${(showPill || (s.link && !done)) && html`<div class="reset-stepi-tools">
      ${showPill && html`<button class=${"reset-pill" + (open ? " on" : "")} aria-expanded=${open} onClick=${onOpen}>${PILL[kind]}</button>`}
      ${s.link && !done && html`<button class="link small" onClick=${() => { tap(); go(s.link.to); }}>${s.link.label} →</button>`}
    </div>`}
  </li>`;
}

function StepWidget({ s, p, rec, onTick, onNote }) {
  const [kind, arg] = s.widget.split(":");
  if (kind === "water") return html`<${WaterWidget} onTick=${onTick} />`;
  if (kind === "breathe") return html`<${BreathCircle} compact pattern=${s.pattern || "box"} cycles=${s.cycles} onDone=${onTick} />`;
  if (kind === "timer") return html`<${ResetTimer} id=${timerId(p, s)} minutes=${Number(arg) || 10} onDone=${onTick} />`;
  if (kind === "walk") return html`<div class="stack tight">
    <${ResetTimer} id=${timerId(p, s)} minutes=${s.minutes || 10} onDone=${onTick} caption="Slow pace. Look up at the sky." />
    <button class="link small" onClick=${() => { tap(); go("move"); }}>Gentle movement ideas in Move →</button>
  </div>`;
  if (kind === "note") return html`<${NoteWidget} s=${s} rec=${rec} onNote=${onNote} />`;
  if (kind === "meal") return html`<${MealWidget} />`;
  if (kind === "room") {
    const f = roomFlowFor(s.flow || "reset-10");
    return html`<button class="btn sm ghost" onClick=${() => { tap(); go(`reset/room/${f.id}`); }}>${f.emoji} ${f.title} →</button>`;
  }
  if (kind === "mode") return html`<${ModeWidget} s=${s} onTick=${onTick} />`;
  return null;
}

function WaterWidget({ onTick }) {
  const ml = Number(getDay().waterMl) || 0;
  return html`<div class="reset-w-row">
    <button class="btn sm lav" onClick=${async () => { tap(); await addGlass(); toast("One glass. That counts 💧"); onTick(); }}>${icon("drop", 16)} +1 glass</button>
    <span class="muted small">${ml ? `${fmtMl(ml)} so far today` : "Your first glass today"}</span>
  </div>`;
}

function NoteWidget({ s, rec, onNote }) {
  const [text, setText] = useState(rec?.note || "");
  const t = useRef(null);
  useEffect(() => () => clearTimeout(t.current), []);
  const onInput = (e) => {
    const v = e.target.value;
    setText(v);
    clearTimeout(t.current);
    t.current = setTimeout(() => onNote(v), 700);
  };
  const commit = () => { clearTimeout(t.current); if (text.trim()) onNote(text, s.id); };
  return html`<div class="reset-w-note">
    <textarea rows="3" placeholder=${s.placeholder || "One sentence is plenty…"} value=${text} onInput=${onInput} onBlur=${commit}></textarea>
    <div class="reset-w-row between">
      <span class="faint xs">Stays private, on this phone.</span>
      ${text.trim() && html`<button class="btn sm soft reset-soft-lav" onClick=${commit}>Keep it ✓</button>`}
    </div>
  </div>`;
}

function MealWidget() {
  const { slot, tomorrow, ideas } = nextMealSlot();
  const picks = shuffleSeeded(ideas, dateKey() + slot.id).slice(0, 3);
  return html`<div class="reset-w-meal">
    <p class="reset-w-when"><span aria-hidden="true">${slot.emoji}</span> Next: <strong>${slot.label}${tomorrow ? " tomorrow" : ""}</strong> · around ${slot.time}</p>
    <ul class="reset-w-ideas">${picks.map((x) => html`<li key=${x}>${x}</li>`)}</ul>
    <button class="btn sm ghost" onClick=${() => { tap(); go("food"); }}>${icon("food", 16)} Build it from what I have</button>
  </div>`;
}

function ModeWidget({ s, onTick }) {
  const m = dayModeFor(s.mode);
  if (getDay().mode === s.mode) {
    return html`<div class="reset-w-row"><span class="tag lav">✓ Today is a ${m.label} ${m.emoji}</span>
      <button class="link small" onClick=${onTick}>Tick it off</button></div>`;
  }
  return html`<div class="reset-w-mode">
    <button class="btn sm lav" onClick=${async () => { tap(); await updateDay({ mode: s.mode, modeLocked: true }); toast(`Today is now a ${m.label} ${m.emoji}`); onTick(); }}>
      ${m.emoji} Switch to ${m.label}</button>
    <span class="muted small">${m.blurb}</span>
  </div>`;
}

/* The win: "Recovery win. This is what progress actually looks like." */
function WinCard({ p, rec, onPrep, onFresh }) {
  const xp = state.xp.value.find((e) => e.id === `xp:recovery:${rec.id}`);
  const m = dayModeFor(p.suggestMode);
  const modeOn = getDay().mode === p.suggestMode;
  const items = p.tomorrow.map((label, i) => ({ id: String(i), label }));
  const switchMode = async () => { tap(); await updateDay({ mode: p.suggestMode, modeLocked: true }); toast(`Today is now a ${m.label} ${m.emoji}`); };
  return html`<div class="reset-win-wrap">
    <div class="card reset-win">
      <div class="reset-win-bloom" aria-hidden="true"><span>🤍</span></div>
      <p class="reset-win-kicker">Recovery win${xp ? ` · +${xp.xp} XP` : ""}</p>
      <h2 class="reset-win-title">Recovery win.</h2>
      <p class="reset-win-line">This is what progress actually looks like.</p>
      <p class="reset-win-closing">${p.closing}</p>
    </div>

    <section class="section">
      <div class="section-head"><h2 class="section-title">Tomorrow prep</h2><span class="muted small">Any one helps</span></div>
      <${Checklist} compact items=${items} done=${rec.prep || {}} onToggle=${(id, on) => { onPrep(id, on); }} />
    </section>

    ${modeOn
      ? html`<p class="reset-mode-note">${m.emoji} Today is set to <strong>${m.label}</strong>. ${m.blurb}</p>`
      : html`<div class="card reset-mode">
          <div class="reset-mode-row">
            <span class="reset-bubble tone-lavender" aria-hidden="true">${m.emoji}</span>
            <div><p class="reset-mode-title">Make the rest of today a ${m.label}?</p><p class="muted small">${m.blurb}</p></div>
          </div>
          <button class="btn lav block" onClick=${switchMode}>Switch to ${m.label}</button>
        </div>`}

    <div class="reset-after">
      <button class="btn ghost" onClick=${() => go("reset")}>Back to Reset</button>
      <button class="btn soft" onClick=${() => go("home")}>Back to my day</button>
    </div>
    <button class="link muted reset-fresh" onClick=${() => { tap(); onFresh(); }}>Need this again today? Start a fresh one — there's no limit.</button>
  </div>`;
}
