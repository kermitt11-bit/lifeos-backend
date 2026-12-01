// Plan — preset vs actual. "A structured life that bends instead of breaks."
// The original plan always stays visible: moving, skipping or swapping a block
// creates an actual copy and labels the original — nothing is ever deleted.

import { html, useState, useEffect } from "../lib/ui.js";
import { state, getDay, updateDay, upsert, remove, setPref } from "../lib/store.js";
import { go } from "../lib/router.js";
import { Hero, Section, Card, Seg, Sheet, Field, Chip, Empty } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { toast } from "../lib/toast.js";
import { award } from "../lib/bloom.js";
import { AiActions } from "../lib/ai.js";
import { tap, success } from "../lib/haptic.js";
import {
  DAY_TYPES, PRIORITIES, TASK_CATEGORIES, dateKey, parseKey, addDays, startOfWeek, fmtDate, fmtTime,
  nowMinutes, hhmmToMinutes, minutesToHHMM, moodFor, energyFor, dayModeFor, categoryFor, plural,
} from "../lib/utils.js";
import * as P from "../lib/plan-data.js";

const VALID = /^\d{4}-\d{2}-\d{2}$/;
const plus = (t, m) => minutesToHHMM(hhmmToMinutes(t) + m);
const roundUp = (min, step = 15) => Math.ceil(min / step) * step;
const toneOf = (area) => "plan-tone-" + P.areaInfo(area).tone;
const shortDay = (k) => fmtDate(parseKey(k), { weekday: "short" });
const longDay = (k) => fmtDate(parseKey(k), { weekday: "long", day: "numeric", month: "long" });
/** award() already toasts when XP is new; otherwise give a quiet confirmation. */
const say = (ev, msg) => { success(); if (!ev && msg) toast(msg); };

export function PlanView({ query = {} }) {
  const today = dateKey();
  const date = VALID.test(query.date || "") ? query.date : today;
  const isToday = date === today;
  const [view, setView] = useState(state.prefs.value.planView === "timeline" ? "timeline" : "side");
  const [open, setOpen] = useState(null); // { kind: "block", key } | { kind: "add" } | { kind: "task", id }
  const [, tick] = useState(0);

  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t); }, []);
  useEffect(() => { if (isToday && !P.hasPlan(date)) P.ensureDayPlan(date); }, [date]);

  const pick = (k) => { tap(); setOpen(null); go("plan", k === today ? {} : { date: k }); };
  const chooseView = (v) => { setView(v); setPref("planView", v); };
  const day = getDay(date);
  const type = P.currentDayType(date);
  const rows = P.timeline(date, { order: view === "side" ? "preset" : "effective" });
  const sum = P.summary(date);
  const nowMin = isToday ? nowMinutes() : null;
  const presets = P.presetsFor(date);
  const mismatch = day.dayType && presets.length > 0 && !presets.some((p) => p.dayType === day.dayType) ? day.dayType : null;
  const openRow = open?.kind === "block" ? rows.find((r) => r.key === open.key) : null;
  const openTask = open?.kind === "task" ? state.tasks.value.find((t) => t.id === open.id) : null;

  async function chooseType(id) {
    if (id === type && presets.length) return;
    const had = presets.some((p) => p.status !== "planned" || p.note);
    await P.switchTemplate(date, id);
    toast(`${P.dayTypeInfo(id).emoji} ${P.dayTypeInfo(id).label} rhythm${had ? " — what you'd touched stays put" : ""}`);
  }

  return html`<section class="screen plan">
    <${Hero} eyebrow=${longDay(date)} title="Plan" italic="bends, never breaks."
      right=${!isToday && html`<button class="pill-btn" onClick=${() => pick(today)}>${icon("sun", 16)} Today</button>`} />

    <${WeekStrip} date=${date} today=${today} onPick=${pick} />

    <div class="chip-row plan-types" role="group" aria-label="Day type">
      ${DAY_TYPES.map((t) => html`<${Chip} key=${t.id} active=${t.id === type && (presets.length > 0 || !rows.length)}
        onClick=${() => chooseType(t.id)}>${t.emoji} ${t.label}</${Chip}>`)}
    </div>

    ${mismatch && html`<div class="card pad-sm tone-sky plan-hint">
      <p class="small">Today's set as <strong>${P.dayTypeInfo(mismatch).emoji} ${P.dayTypeInfo(mismatch).label}</strong> elsewhere. Match the plan?</p>
      <div class="row-flex">
        <button class="btn sm" onClick=${() => chooseType(mismatch)}>Switch</button>
        <button class="link muted" onClick=${() => updateDay({ dayType: type }, date)}>Keep ${P.dayTypeInfo(type).label}</button>
      </div>
    </div>`}

    ${isToday && (day.mode === "battery" || day.mode === "mvd") && !day.planSoftenDismissed && html`<${SoftenCard} date=${date} mode=${day.mode} softened=${!!day.planSoftenedAt} />`}
    ${isToday && html`<${ReentryCard} date=${date} />`}

    ${rows.length
      ? html`<${SummaryCard} date=${date} sum=${sum} type=${type} isToday=${isToday} nowMin=${nowMin} onOpen=${(r) => setOpen({ kind: "block", key: r.key })} />`
      : html`<${EmptyDay} date=${date} today=${today} type=${type} onAdd=${() => setOpen({ kind: "add" })} />`}

    ${rows.length > 0 && html`
      <div class="plan-toolbar">
        <${Seg} value=${view} onChange=${chooseView} options=${[{ id: "side", label: "Side by side" }, { id: "timeline", label: "Timeline" }]} />
        <button class="icon-btn plan-add" aria-label="Add a block" onClick=${() => { tap(); setOpen({ kind: "add" }); }}>${icon("plus", 20)}</button>
      </div>
      ${view === "side"
        ? html`<${SideBySide} rows=${rows} nowMin=${nowMin} onOpen=${(r) => setOpen({ kind: "block", key: r.key })} />`
        : html`<${TimelineList} rows=${rows} nowMin=${nowMin} onOpen=${(r) => setOpen({ kind: "block", key: r.key })} />`}
      <p class="plan-foot faint xs center">The original plan never disappears. Tap any block to bend it.</p>`}

    <${Todos} date=${date} onOpen=${(id) => setOpen({ kind: "task", id })} />
    <${PlanAi} date=${date} sum=${sum} type=${type} />

    ${openRow && html`<${BlockSheet} row=${openRow} date=${date} onClose=${() => setOpen(null)} />`}
    ${open?.kind === "add" && html`<${AddSheet} date=${date} onClose=${() => setOpen(null)} />`}
    ${open?.kind === "task" && html`<${TaskSheet} task=${openTask} date=${date} onClose=${() => setOpen(null)} />`}
  </section>`;
}

/* ───────────── week strip (Monday first) ───────────── */

function WeekStrip({ date, today, onPick }) {
  const start = startOfWeek(parseKey(date));
  const keys = Array.from({ length: 7 }, (_, i) => dateKey(addDays(start, i)));
  const dots = P.plannedDates();
  const end = addDays(start, 6);
  const label = start.getMonth() === end.getMonth()
    ? fmtDate(start, { month: "long", year: "numeric" })
    : `${fmtDate(start, { month: "short" })} – ${fmtDate(end, { month: "short", year: "numeric" })}`;
  const shift = (n) => onPick(dateKey(addDays(parseKey(date), n)));
  return html`<div class="card pad-sm plan-week">
    <div class="plan-week-head">
      <button class="icon-btn sm ghost" aria-label="Previous week" onClick=${() => shift(-7)}>${icon("back", 18)}</button>
      <span class="plan-week-label">${label}</span>
      <button class="icon-btn sm ghost" aria-label="Next week" onClick=${() => shift(7)}>${icon("chev", 18)}</button>
    </div>
    <div class="plan-week-days">
      ${keys.map((k) => {
        const d = parseKey(k);
        const cls = `plan-day ${k === date ? "on" : ""} ${k === today ? "today" : ""} ${k < today ? "past" : ""}`;
        return html`<button key=${k} class=${cls} aria-pressed=${k === date} aria-label=${longDay(k)} onClick=${() => onPick(k)}>
          <span class="plan-wd">${fmtDate(d, { weekday: "narrow" })}</span>
          <span class="plan-dn">${d.getDate()}</span>
          <span class=${"plan-dot " + (dots.has(k) ? "on" : "")}></span>
        </button>`;
      })}
    </div>
  </div>`;
}

/* ───────────── summary + right now ───────────── */

function summaryLine(s, isPast, isToday) {
  const bent = s.moved + s.replaced + s.skipped;
  if (!s.done && !bent) {
    if (isToday) return "Nothing ticked yet — the plan is a map, not a test.";
    return isPast ? "Tick what happened, if you like. Gently." : "A gentle shape for the day. It can bend.";
  }
  const parts = [`${s.done} of ${s.total} done`];
  if (s.moved) parts.push(`${s.moved} moved`);
  if (s.replaced) parts.push(`${s.replaced} swapped`);
  if (s.skipped) parts.push(`${s.skipped} skipped`);
  const tail = bent ? " — that's flexibility, not failure." : s.done === s.total ? " — all of it. Gently done 🌸" : ".";
  return parts.join(" · ") + tail;
}

function SummaryCard({ date, sum, type, isToday, nowMin, onOpen }) {
  const t = P.dayTypeInfo(type);
  const next = isToday ? P.nextUp(date, 1)[0] : null;
  const nb = next && (next.actual && !next.away ? next.actual : next.preset || next.actual);
  const isNow = next && hhmmToMinutes(next.start) <= nowMin;
  const seg = (n, cls) => n > 0 && html`<span class=${cls} style=${`flex-grow:${n}`}></span>`;
  const rest = Math.max(0, sum.total - sum.done - sum.skipped - (sum.moved + sum.replaced));
  const legend = [["done", sum.done, "Done"], ["moved", sum.moved, "Moved"], ["replaced", sum.replaced, "Swapped"], ["skipped", sum.skipped, "Skipped"]]
    .filter(([, n]) => n > 0);
  return html`<div class="card gradient-dawn plan-summary">
    <div class="plan-sum-top">
      <div>
        <p class="card-kicker">${t.emoji} ${t.label} rhythm</p>
        <p class="plan-sum-line">${summaryLine(sum, date < dateKey(), isToday)}</p>
      </div>
      <span class="plan-sum-count">${sum.done}<small>/${sum.total}</small></span>
    </div>
    <div class="plan-stack" role="img" aria-label=${summaryLine(sum, false, false)}>
      ${seg(sum.done, "s-done")}${seg(sum.moved, "s-moved")}${seg(sum.replaced, "s-replaced")}${seg(sum.skipped, "s-skipped")}${seg(rest, "s-rest")}
    </div>
    ${legend.length > 0 && html`<div class="plan-legend">${legend.map(([k, n, l]) => html`<span key=${k}><i class=${"s-" + k}></i>${n} ${l.toLowerCase()}</span>`)}</div>`}
    ${nb && html`<div class=${"plan-next " + toneOf(nb.area)}>
      <button class="plan-next-main" onClick=${() => onOpen(next)}>
        <span class="plan-next-emo">${nb.emoji}</span>
        <span class="plan-next-text">
          <span class="plan-next-kicker">${isNow ? "Right now" : `Next · ${next.start}`}</span>
          <span class="plan-next-title">${nb.title}</span>
        </span>
      </button>
      <button class="btn sm sage" onClick=${async () => say(await P.markDone(next.key), "Done ✓")}>${icon("check", 16)} Done</button>
    </div>`}
  </div>`;
}

function EmptyDay({ date, today, type, onAdd }) {
  const t = P.dayTypeInfo(type);
  const past = date < today;
  return html`<${Card} cls="plan-empty">
    <${Empty} emoji=${past ? "🍃" : "🌤"}
      title=${past ? "Nothing was planned — that's okay." : `No plan for ${fmtDate(parseKey(date), { weekday: "long" })} yet`}
      sub=${past ? "Add what you did, if you like. Every bit counts." : `Start from your ${t.label.toLowerCase()} rhythm — it'll bend around you.`}
      action=${past ? "Add what happened" : `Use my ${t.emoji} ${t.label} rhythm`}
      onAction=${() => (past ? onAdd() : P.ensureDayPlan(date, type))} />
  </${Card}>`;
}

/* ───────────── battery saver / minimum viable day ───────────── */

function SoftenCard({ date, mode, softened }) {
  const [show, setShow] = useState(false);
  const [off, setOff] = useState({});
  const skips = P.softenPlan(date, mode);
  const swaps = P.softenSwaps(date, mode);
  const m = dayModeFor(mode);
  if (!skips.length && !swaps.length) {
    return softened ? html`<div class="card pad-sm tone-lavender plan-soft-done">
      <p class="small">${m.emoji} <strong>Softened.</strong> Meals, sleep, one movement and one joy — that's a full day today.</p>
    </div>` : null;
  }
  const byKey = Object.fromEntries(P.timeline(date).map((r) => [r.key, r]));
  const items = [
    ...swaps.map((s) => ({ key: "swap:" + s.id, kind: "swap", s, r: byKey[s.id] })),
    ...skips.map((id) => ({ key: "skip:" + id, kind: "skip", id, r: byKey[id] })),
  ].filter((it) => it.r);
  const chosen = items.filter((it) => !off[it.key]);
  async function apply() {
    const ev = await P.applySoften(date, chosen.filter((i) => i.kind === "skip").map((i) => i.id), chosen.filter((i) => i.kind === "swap").map((i) => i.s));
    say(ev, "Softened — the originals are still there 🤍");
  }
  return html`<${Card} tone="lavender" cls="plan-soften">
    <div class="row-flex between">
      <p class="card-kicker">${m.emoji} ${m.label}</p>
      <button class="link muted" onClick=${() => updateDay({ planSoftenDismissed: true }, date)}>Not today</button>
    </div>
    <p class="card-title">${mode === "mvd" ? "Minimum viable day" : "Battery saver"} — want me to soften today?</p>
    <p class="card-sub">Meals, sleep, one movement and one joy stay. Everything else can rest. Nothing gets deleted.</p>
    ${!show ? html`<button class="btn sm lav plan-soft-btn" onClick=${() => { tap(); setShow(true); }}>Show me</button>` : html`
      <ul class="plan-soft-list">
        ${items.map((it) => {
          const b = it.r.preset || it.r.actual;
          const on = !off[it.key];
          return html`<li key=${it.key}><button class="plan-soft-item" aria-pressed=${on} onClick=${() => { tap(); setOff({ ...off, [it.key]: on }); }}>
            <span class=${"tick " + (on ? "on" : "")}>${on && icon("check", 14)}</span>
            <span class="plan-soft-text">${it.kind === "swap"
              ? html`<strong>Swap</strong> ${b.emoji} ${b.title} → ${it.s.idea.emoji} ${it.s.idea.title}`
              : html`<strong>Rest</strong> ${b.emoji} ${b.title}`}</span>
            <span class="faint xs">${b.start}</span>
          </button></li>`;
        })}
      </ul>
      <button class="btn block lav" disabled=${!chosen.length} onClick=${apply}>Soften ${plural(chosen.length, "thing")}</button>`}
  </${Card}>`;
}

/* ───────────── re-entry after drifting ───────────── */

function ReentryCard({ date }) {
  const missed = P.missed(date);
  if (missed.length < 2) return null;
  const next = P.nextUp(date, 1)[0];
  const nb = next && (next.actual || next.preset);
  const act = async (fn, msg) => say(await fn(), msg);
  return html`<${Card} tone="blush" cls="plan-reentry">
    <p class="card-kicker">${icon("heart", 14)} Re-entry</p>
    <p class="card-title">You drifted — that's okay.</p>
    <p class="card-sub">${plural(missed.length, "block")} slipped by. You're not behind${nb ? html`; start here: <strong>${nb.emoji} ${nb.title}</strong>` : ""}.</p>
    <div class="chip-wrap plan-reentry-actions">
      <button class="chip sm" onClick=${() => act(() => P.shiftRemaining(date, 30), "Shifted +30 min — originals kept")}>Shift the rest +30 min</button>
      <button class="chip sm" onClick=${() => act(() => P.shiftRemaining(date, 60), "Shifted +1 hour — originals kept")}>+1 hour</button>
      <button class="chip sm" onClick=${() => act(() => P.letGo(date), "Let go. Fresh start from here 🤍")}>Let the missed ones go</button>
    </div>
  </${Card}>`;
}
