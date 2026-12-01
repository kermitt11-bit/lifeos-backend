// Reset building blocks shared by views/reset.js and lib/reset-screens.js:
// a wall-clock timer (keeps time while the phone is locked), the breathing
// circle, the quiet top bar, and helpers for Reset's slice of the day record.

import { html, useState, useEffect, useRef } from "./ui.js";
import { state, getDay, updateDay } from "./store.js";
import { go } from "./router.js";
import { icon } from "./icons.js";
import { toast } from "./toast.js";
import { tap, success } from "./haptic.js";
import { dateKey } from "./utils.js";
import { GROUNDING } from "./reset-engine.js";

/* ───────── Reset's slice of today's day record ─────────
   day.reset = { next30: {stepId:true}, room: { [flowId]: { done:{stepId:true}, finishedAt } } } */
export const resetDay = (key = dateKey()) => getDay(key).reset || {};
let chain = Promise.resolve();
/** Serialised read-modify-write of day.reset, so quick taps never lose an update. */
export function patchResetDay(fn) {
  chain = chain
    .then(() => updateDay({ reset: fn(JSON.parse(JSON.stringify(resetDay()))) }))
    .catch((e) => console.error("reset day", e));
  return chain;
}

/**
 * Today's recovery for a pathway: the open one if there is one (so leaving and
 * coming back resumes it), otherwise the latest finished one, otherwise null.
 */
export function todaysRecovery(pathwayId, key = dateKey()) {
  const list = state.recoveries.value
    .filter((r) => r.date === key && r.pathway === pathwayId)
    .sort((a, b) => String(a.startedAt || "").localeCompare(String(b.startedAt || "")));
  return list.filter((r) => !r.completedAt).pop() || list.pop() || null;
}

/** Quiet top bar: back + a small label pill. */
export function ResetTop({ back = "reset", label, right }) {
  return html`<div class="reset-top">
    <button class="icon-btn ghost" onClick=${() => { tap(); go(back); }} aria-label="Back">${icon("back", 20)}</button>
    ${label && html`<span class="reset-top-label">${label}</span>`}
    <span class="reset-top-right">${right}</span>
  </div>`;
}

export const prefersReducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ───────── wall-clock timer ─────────
   iOS pauses JavaScript when the screen locks, so a tick-counting timer drifts.
   This one stores the end time and works it out from the clock, and remembers
   itself across screens and reloads (localStorage, best-effort). */
const TKEY = (id) => `lb-reset-timer:${id}`;
function loadTimer(id) {
  try { const v = JSON.parse(localStorage.getItem(TKEY(id)) || "null"); return v && typeof v === "object" ? v : null; } catch { return null; }
}
function saveTimer(id, v) {
  try { v ? localStorage.setItem(TKEY(id), JSON.stringify(v)) : localStorage.removeItem(TKEY(id)); } catch { /* private mode */ }
}
/** Forget a timer (e.g. when starting a fresh recovery the same day). */
export const clearTimer = (id) => saveTimer(id, null);
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function ResetTimer({ id, minutes = 10, onDone, caption = "When it rings, you're allowed to stop." }) {
  const total = Math.round(minutes * 60);
  const [t, setT] = useState(() => loadTimer(id) || { endsAt: null, left: total });
  const [, rerender] = useState(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const running = !!t.endsAt;
  const left = running ? Math.max(0, Math.ceil((t.endsAt - Date.now()) / 1000)) : Math.min(total, t.left ?? total);

  const set = (v) => { saveTimer(id, v); setT(v); };
  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => rerender((n) => n + 1), 500);
    const vis = () => rerender((n) => n + 1);
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", vis); };
  }, [running]);
  useEffect(() => {
    if (running && left <= 0) {
      set({ endsAt: null, left: 0, finished: true });
      success();
      toast("Time's up — you're allowed to stop 🕯", { tone: "bloom" });
      doneRef.current && doneRef.current();
    }
  }, [running, left <= 0]);

  const start = () => { tap(); set({ endsAt: Date.now() + (left > 0 ? left : total) * 1000, left: null }); };
  const pause = () => { tap(); set({ endsAt: null, left }); };
  const reset = () => { tap(); set(null); setT({ endsAt: null, left: total }); };
  const finished = !running && left === 0;
  const pct = 1 - left / total;
  const R = 24, C = 2 * Math.PI * R;

  return html`<div class=${"reset-timer" + (running ? " running" : "") + (finished ? " finished" : "")}>
    <svg class="reset-timer-ring" width="58" height="58" viewBox="0 0 58 58" aria-hidden="true">
      <circle cx="29" cy="29" r=${R} fill="none" stroke="var(--track)" stroke-width="5" />
      <circle cx="29" cy="29" r=${R} fill="none" stroke="var(--lavender)" stroke-width="5" stroke-linecap="round"
        stroke-dasharray=${C} stroke-dashoffset=${C * (1 - pct)} transform="rotate(-90 29 29)" class="reset-timer-arc" />
    </svg>
    <div class="reset-timer-text">
      <span class="reset-timer-time" aria-live="off">${finished ? "Done" : mmss(left)}</span>
      <span class="reset-timer-cap">${finished ? "Time's up. You can stop here." : caption}</span>
    </div>
    <div class="reset-timer-actions">
      ${finished
        ? html`<button class="btn sm ghost" onClick=${reset}>Again</button>`
        : html`<button class="btn sm lav" onClick=${running ? pause : start}>${running ? "Pause" : left === total ? "Start" : "Resume"}</button>`}
      ${!finished && left !== total && html`<button class="link small muted" onClick=${reset}>Reset</button>`}
    </div>
  </div>`;
}

/* ───────── breathing circle ─────────
   JS drives the phase; CSS transitions the scale over exactly that phase's
   seconds. With reduced motion the circle stays still and the words lead. */
export function BreathCircle({ pattern = "box", cycles, compact = false, onDone }) {
  const pat = GROUNDING[pattern] || GROUNDING.box;
  const goal = cycles || pat.cycles;
  const [run, setRun] = useState(false);
  const [s, setS] = useState({ phase: 0, left: pat.phases[0].secs, cycle: 0 });
  const doneRef = useRef(false);
  const cb = useRef(onDone);
  cb.current = onDone;

  useEffect(() => {
    if (!run) return;
    const iv = setInterval(() => setS((cur) => {
      if (cur.left > 1) return { ...cur, left: cur.left - 1 };
      const phase = (cur.phase + 1) % pat.phases.length;
      return { phase, left: pat.phases[phase].secs, cycle: phase === 0 ? cur.cycle + 1 : cur.cycle };
    }), 1000);
    return () => clearInterval(iv);
  }, [run, pattern]);

  useEffect(() => {
    if (s.cycle >= goal && !doneRef.current) {
      doneRef.current = true;
      success();
      if (compact) setRun(false);
      cb.current && cb.current();
    }
  }, [s.cycle]);

  const ph = pat.phases[s.phase];
  const size = run ? ph.size : 0.62;
  const dur = run ? ph.secs : 0.8;
  const toggle = () => {
    tap();
    if (!run && s.cycle >= goal && compact) { doneRef.current = false; setS({ phase: 0, left: pat.phases[0].secs, cycle: 0 }); }
    else if (!run) setS((c) => ({ ...c, phase: 0, left: pat.phases[0].secs }));
    setRun(!run);
  };
  const reached = s.cycle >= goal;

  return html`<div class=${"reset-breath" + (compact ? " compact" : "") + (run ? " on" : "")}>
    <div class="reset-breath-stage" aria-hidden="true">
      <div class="reset-breath-halo" style=${`transform:scale(${Math.min(1.18, size * 1.18)});transition-duration:${dur}s`}></div>
      <div class="reset-breath-circle" style=${`transform:scale(${size});transition-duration:${dur}s`}></div>
      <div class="reset-breath-words">
        <span class="reset-breath-phase">${run ? ph.label : reached ? "Lovely." : "Ready when you are"}</span>
        ${run && html`<span class="reset-breath-count">${s.left}</span>`}
      </div>
    </div>
    <p class="reset-breath-meta" aria-live="polite">
      ${reached ? `${s.cycle} ${s.cycle === 1 ? "round" : "rounds"}. Notice your shoulders.` : `Round ${Math.min(s.cycle + 1, goal)} of ${goal}`}
      <span class="reset-sr">${run ? ` · ${ph.label}` : ""}</span>
    </p>
    <button class=${"btn " + (compact ? "sm " : "") + (run ? "ghost" : "lav")} onClick=${toggle}>
      ${run ? "Pause" : reached ? (compact ? "Again" : "Keep going") : s.cycle || s.left !== pat.phases[0].secs ? "Resume" : "Begin"}
    </button>
  </div>`;
}
