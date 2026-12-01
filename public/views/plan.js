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
const say = (ev, msg) => { success(); if (!(ev && ev.xp) && msg) toast(msg); };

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
      ${DAY_TYPES.map((t) => html`<${Chip} key=${t.id} active=${t.id === type}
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
        ? html`<${SideBySide} rows=${rows} nowMin=${nowMin} pastDay=${date < today} onOpen=${(r) => setOpen({ kind: "block", key: r.key })} />`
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
    return html`<div class="card pad-sm tone-lavender plan-soft-done">
      <p class="small">${m.emoji} ${softened
        ? html`<strong>Softened.</strong> Meals, sleep, one movement and one joy — that's a full day today.`
        : html`<strong>${m.label}.</strong> What's left today is already gentle. Skip anything else with a tap — the original stays.`}</p>
    </div>`;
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

/* ───────────── side by side: preset | actual ───────────── */

/** Insert a "now" marker before the first row that starts after now. */
function withNow(rows, nowMin, keyOf) {
  if (nowMin == null) return rows;
  const i = rows.findIndex((r) => hhmmToMinutes(keyOf(r)) > nowMin);
  const marker = { now: true, key: "now", label: minutesToHHMM(nowMin) };
  return i < 0 ? [...rows, marker] : [...rows.slice(0, i), marker, ...rows.slice(i)];
}
const FLAGS = { moved: ["lav", "moved"], replaced: ["peach", "swapped"], skipped: ["blush", "skipped"] };
const flagFor = (r) => FLAGS[r.change] || (r.status === "skipped" ? FLAGS.skipped : null);
const okMark = (on) => on && html` <span class="plan-ok">${icon("check", 12)}</span>`;

function SideBySide({ rows, nowMin, pastDay, onOpen }) {
  const keyOf = (r) => (r.preset && !r.incoming ? r.preset.start : r.start);
  return html`<div class="plan-sbs">
    <div class="plan-sbs-head"><span>Preset</span><span>Actual</span></div>
    ${withNow(rows, nowMin, keyOf).map((r) => r.now
      ? html`<div key="now" class="plan-now" aria-label="Now"><span>Now · ${r.label}</span></div>`
      : html`<button key=${r.key} class=${"plan-sbs-row st-" + r.status} onClick=${() => { tap(); onOpen(r); }}>
          <${PresetCell} r=${r} />
          <${ActualCell} r=${r} past=${nowMin == null ? pastDay : hhmmToMinutes(r.end) <= nowMin} />
        </button>`)}
  </div>`;
}

function PresetCell({ r }) {
  if (r.adhoc) return html`<div class="plan-cell pre gap"><span class="plan-time">${r.start}</span><span class="plan-sub">not in the plan</span></div>`;
  const p = r.preset;
  const f = r.incoming ? ["sky", `from ${shortDay(p.date)}`] : flagFor(r);
  const was = !!f;
  return html`<div class=${`plan-cell pre ${toneOf(p.area)} ${was ? "was" : ""}`}>
    <span class="plan-time">${r.incoming ? shortDay(p.date) + " " : ""}${p.start}${okMark(r.status === "done" && !r.change)}</span>
    <span class="plan-title"><span class="plan-emo">${p.emoji}</span>${p.title}</span>
    ${f && html`<span class=${"tag plan-flag " + f[0]}>${f[1]}</span>`}
    ${p.note && html`<span class="plan-note">✎ ${p.note}</span>`}
  </div>`;
}

function ActualCell({ r, past }) {
  const a = r.actual;
  if (r.status === "skipped") {
    return html`<div class="plan-cell act skip"><span class="plan-time">↷ Skipped</span>
      <span class="plan-sub">${(r.preset || a).reason || "and that's allowed"}</span></div>`;
  }
  if (r.away) {
    return html`<div class="plan-cell act moved"><span class="plan-time">${shortDay(r.away)} · ${a.start}${okMark(a.status === "done")}</span>
      <span class="plan-title">→ ${a.title}</span><span class="plan-sub">moved to ${shortDay(r.away)}</span></div>`;
  }
  if (a) {
    const kind = r.adhoc ? "added" : r.change === "replaced" ? "swap" : "moved";
    const label = r.adhoc ? "added" : r.change === "replaced" ? "swapped in" : r.incoming ? "moved here" : "moved";
    return html`<div class=${`plan-cell act ${kind} ${a.status === "done" ? "done" : ""}`}>
      <span class="plan-time">${a.start}${okMark(a.status === "done")}</span>
      <span class="plan-title"><span class="plan-emo">${a.emoji}</span>${a.title}</span>
      <span class="plan-sub">${a.status === "done" ? "done · " : ""}${label}</span>
      ${r.adhoc && a.note && html`<span class="plan-note">✎ ${a.note}</span>`}
    </div>`;
  }
  if (r.status === "done") return html`<div class="plan-cell act ok"><span class="plan-big-ok">${icon("check", 16)}</span><span class="plan-title">Done</span></div>`;
  return past
    ? html`<div class="plan-cell act same past" aria-label="Not ticked yet"><span class="plan-hollow"></span></div>`
    : html`<div class="plan-cell act same"><span class="plan-sub">as planned</span></div>`;
}

/* ───────────── timeline: one list, originals with their changes ───────────── */

function TimelineList({ rows, nowMin, onOpen }) {
  return html`<ol class="plan-tl">
    ${withNow(rows, nowMin, (r) => r.start).map((r) => r.now
      ? html`<li key="now" class="plan-tl-now" aria-label="Now"><span class="plan-tl-time">${r.label}</span><span class="plan-tl-nowdot"></span><span class="plan-tl-nowline">now</span></li>`
      : html`<li key=${r.key} class=${"plan-tl-item st-" + r.status}>
          <button class="plan-tl-row" onClick=${() => { tap(); onOpen(r); }}>
            <span class="plan-tl-time">${r.start}<small>${r.end}</small></span>
            <span class=${"plan-tl-dot " + toneOf((r.actual || r.preset).area)}>${r.status === "done" ? icon("check", 11) : ""}</span>
            <${TlBody} r=${r} />
          </button>
        </li>`)}
  </ol>`;
}

function TlBody({ r }) {
  const o = r.preset || r.actual; // the original (or her own ad-hoc block)
  const a = r.actual;
  const was = !!(r.change || r.status === "skipped");
  let arrow = null;
  if (r.incoming) arrow = ["moved", `→ moved here from ${shortDay(r.incoming)} ${o.start}`];
  else if (r.status === "skipped") arrow = ["skip", `↷ skipped${o.reason ? " — " + o.reason : ""}`];
  else if (r.away) arrow = ["moved", `→ moved to ${shortDay(r.away)} ${a.start}`];
  else if (r.change === "replaced") arrow = ["swap", `→ swapped for ${a.emoji} ${a.title}${a.start !== o.start ? " · " + a.start : ""}`];
  else if (r.change === "moved") arrow = ["moved", `→ moved to ${a.start}`];
  else if (r.adhoc) arrow = ["added", "+ added to your day"];
  return html`<span class="plan-tl-body">
    <span class=${"plan-tl-title " + (was ? "was" : "")}><span class="plan-emo">${o.emoji}</span>${o.title}</span>
    ${r.change === "moved" && !r.incoming && !r.away && html`<span class="plan-tl-hint">planned ${o.start}–${o.end}</span>`}
    ${!was && !r.adhoc && o.hint && r.status !== "done" && html`<span class="plan-tl-hint">${o.hint}</span>`}
    ${arrow && html`<span class=${"plan-arrow " + arrow[0]}>${arrow[1]}${a && a.status === "done" && r.change ? " · done ✓" : ""}</span>`}
    ${o.note && html`<span class="plan-note">✎ ${o.note}</span>`}
  </span>`;
}

/* ───────────── the block sheet: done · move · skip · replace · note · undo ───────────── */

const SKIP_REASONS = ["Low energy", "Plans changed", "Rest instead", "Not today", "Ran out of time"];

function statusWords(r) {
  if (r.incoming) return `Moved here from ${shortDay(r.incoming)}.`;
  if (r.status === "done") return r.change ? "Adapted and done — that's the skill." : "Done ✓";
  if (r.status === "skipped") return `Skipped${(r.preset || r.actual).reason ? ` — ${(r.preset || r.actual).reason}` : ""}. Still here, still yours.`;
  if (r.change === "moved") return r.away ? `Moved to ${shortDay(r.away)} — you adjusted, not failed.` : "Moved — you adjusted, not failed.";
  if (r.change === "replaced") return "Swapped for something that fit today better.";
  return "";
}

function BlockSheet({ row: r, date, onClose }) {
  const cur = r.actual || r.preset; // what's live right now
  const [mode, setMode] = useState(null);
  const [start, setStart] = useState(cur.start);
  const [end, setEnd] = useState(cur.end);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState((r.preset || cur).note || "");
  const [custom, setCustom] = useState("");
  const [sure, setSure] = useState(false);
  const isToday = date === dateKey();
  const done = r.status === "done";
  const changed = r.status !== "planned";
  const len = P.durationOf(cur);
  const run = async (fn, msg) => { const ev = await fn(); say(ev, msg); onClose(); };
  const nowMin = nowMinutes();
  const evening = isToday && nowMin > 18 * 60 ? minutesToHHMM(roundUp(nowMin + 30)) : "18:30";
  const quick = [
    hhmmToMinutes(cur.start) + 30 < 1440 && ["+30 min", plus(cur.start, 30)],
    hhmmToMinutes(cur.start) + 60 < 1440 && ["+1 h", plus(cur.start, 60)],
    hhmmToMinutes(cur.start) < 18 * 60 && hhmmToMinutes(evening) <= 22 * 60 + 30 && ["This evening", evening],
    ["Tomorrow", cur.start, dateKey(addDays(parseKey(date), 1))],
  ].filter(Boolean);
  const moveTo = (s, d) => run(() => P.moveTo(r.key, s, plus(s, len), d), `Moved to ${d ? shortDay(d) + " " : ""}${s} — original kept`);
  const ideas = P.REPLACE_IDEAS[cur.area] || P.REPLACE_IDEAS.care;
  const actions = [
    !done && ["done", "Done", icon("check", 18), () => run(() => P.markDone(r.key), "Done ✓")],
    ["move", "Move", icon("clock", 18)],
    r.status !== "skipped" && ["skip", "Skip", icon("skip", 18)],
    ["replace", "Replace", icon("swap", 18)],
    ["note", "Note", icon("note", 18)],
    changed && ["undo", "Undo", html`<span class="plan-undo-glyph">↺</span>`,
      () => run(() => P.undo(r.key), r.adhoc ? "Back to planned" : "Back to the original plan 🤍")],
  ].filter(Boolean);

  return html`<${Sheet} title=${r.adhoc ? "Your block" : "Plan block"} onClose=${onClose}>
    <div class=${"plan-sheet-hero " + toneOf(cur.area)}>
      <span class="plan-sheet-emo">${cur.emoji}</span>
      <div class="plan-sheet-text">
        <p class="plan-sheet-time">${r.away ? shortDay(r.away) + " · " : ""}${cur.start}–${cur.end} · ${P.areaInfo(cur.area).label}</p>
        <p class="card-title">${cur.title}</p>
        ${cur.hint && html`<p class="card-sub">${cur.hint}</p>`}
      </div>
    </div>
    ${r.preset && changed && html`<div class="plan-orig">
      <p class="kicker">Original plan · always kept</p>
      <p class="plan-orig-line">${r.preset.emoji} ${r.preset.title} <span class="muted">· ${r.incoming ? shortDay(r.preset.date) + " " : ""}${r.preset.start}–${r.preset.end}</span></p>
      <p class="muted xs">${statusWords(r)}</p>
    </div>`}
    <div class="plan-actions">
      ${actions.map(([id, label, ico, fn]) => html`<button key=${id} class=${`plan-act act-${id} ${mode === id ? "on" : ""}`}
        aria-expanded=${fn ? null : mode === id} onClick=${() => { tap(); if (fn) fn(); else setMode(mode === id ? null : id); }}>
        <span class="plan-act-ico">${ico}</span>${label}</button>`)}
    </div>

    ${mode === "move" && html`<div class="plan-panel">
      <p class="plan-panel-copy">Moving keeps the original visible. You're adjusting, not failing.</p>
      <div class="chip-wrap">${quick.map(([l, s, d]) => html`<button key=${l} class="chip sm" onClick=${() => moveTo(s, d)}>${l}</button>`)}</div>
      <div class="grid-2">
        <${Field} label="Start"><input type="time" value=${start} onInput=${(e) => { const v = e.target.value; setStart(v); if (v) setEnd(plus(v, len)); }} /></${Field}>
        <${Field} label="End"><input type="time" value=${end} onInput=${(e) => setEnd(e.target.value)} /></${Field}>
      </div>
      <button class="btn block sage" disabled=${!start} onClick=${() => run(() => P.moveTo(r.key, start, end), `Moved to ${start} — original kept`)}>Move to ${start || "…"}</button>
    </div>`}

    ${mode === "skip" && html`<div class="plan-panel">
      <p class="plan-panel-copy">Skipping is information, not failure. It stays on your plan, gently marked.</p>
      <div class="chip-wrap">${SKIP_REASONS.map((t) => html`<${Chip} key=${t} cls="sm" active=${reason === t} onClick=${() => setReason(reason === t ? "" : t)}>${t}</${Chip}>`)}</div>
      <textarea rows="2" placeholder="A note for future you (optional)" value=${reason} onInput=${(e) => setReason(e.target.value)}></textarea>
      <button class="btn block" onClick=${() => run(() => P.skip(r.key, reason), "Skipped — it's still on your plan")}>Skip it gently</button>
    </div>`}

    ${mode === "replace" && html`<div class="plan-panel">
      <p class="plan-panel-copy">Swap it for something that fits today. The original stays, labelled.</p>
      <div class="plan-ideas">${ideas.map((i) => html`<button key=${i.title} class="plan-idea"
        onClick=${() => run(() => P.replaceWith(r.key, { ...i, area: cur.area }), `Swapped for ${i.title}`)}>
        <span class="plan-idea-emo">${i.emoji}</span><span class="plan-idea-title">${i.title}</span><small>${i.mins} min</small></button>`)}</div>
      <form class="plan-inline" onSubmit=${(e) => { e.preventDefault(); if (custom.trim()) run(() => P.replaceWith(r.key, { title: custom }), `Swapped for ${custom.trim()}`); }}>
        <input placeholder="Or your own…" aria-label="Your own swap" value=${custom} onInput=${(e) => setCustom(e.target.value)} />
        <button class="btn sm sage" type="submit" disabled=${!custom.trim()}>Swap</button>
      </form>
    </div>`}

    ${mode === "note" && html`<div class="plan-panel">
      <textarea rows="3" placeholder="How did it go? What helped?" aria-label="Note" value=${note} onInput=${(e) => setNote(e.target.value)}></textarea>
      <button class="btn block" onClick=${() => run(async () => { await P.addNote(r.key, note); }, note.trim() ? "Note saved ✎" : "Note cleared")}>Save note</button>
    </div>`}

    ${r.adhoc && html`<button class="btn block danger plan-remove" onClick=${() => (sure
      ? run(async () => { await P.removeBlock(r.key); }, "Removed from your day")
      : setSure(true))}>${icon("trash", 16)} ${sure ? "Tap again to remove" : "Remove this block"}</button>`}
  </${Sheet}>`;
}

/* ───────────── add an ad-hoc block ───────────── */

function AddSheet({ date, onClose }) {
  const isToday = date === dateKey();
  const s0 = isToday ? minutesToHHMM(Math.min(roundUp(nowMinutes()), 23 * 60)) : "12:00";
  const [title, setTitle] = useState("");
  const [emoji, setEmoji] = useState("");
  const [area, setArea] = useState("joy");
  const [start, setStart] = useState(s0);
  const [end, setEnd] = useState(plus(s0, 30));
  async function save() {
    if (!title.trim()) return;
    await P.addBlock(date, { title, area, start, end, ...(emoji ? { emoji } : {}) });
    say(null, "Added to your day ✨");
    onClose();
  }
  return html`<${Sheet} title="Add to your day" onClose=${onClose}
    actions=${html`<button class="link" disabled=${!title.trim()} onClick=${save}>Add</button>`}>
    <p class="muted small">Extra things go on your actual timeline — the preset plan isn't touched.</p>
    <${Field} label="What"><input value=${title} placeholder="e.g. Coffee with a friend" onInput=${(e) => { setTitle(e.target.value); setEmoji(""); }} /></${Field}>
    <div class="field"><span class="field-label">Area</span>
      <div class="chip-wrap">${P.AREAS.map((a) => html`<${Chip} key=${a.id} cls="sm" active=${area === a.id} onClick=${() => setArea(a.id)}>${a.emoji} ${a.label}</${Chip}>`)}</div>
    </div>
    <div class="field"><span class="field-label">Ideas</span>
      <div class="chip-wrap">${(P.REPLACE_IDEAS[area] || []).slice(0, 4).map((i) => html`<button key=${i.title} class="chip sm"
        onClick=${() => { tap(); setTitle(i.title); setEmoji(i.emoji); setEnd(plus(start, i.mins || 30)); }}>${i.emoji} ${i.title}</button>`)}</div>
    </div>
    <div class="grid-2">
      <${Field} label="Start"><input type="time" value=${start} onInput=${(e) => { const v = e.target.value; if (v) { setEnd(plus(v, Math.max(5, hhmmToMinutes(end) - hhmmToMinutes(start)))); setStart(v); } }} /></${Field}>
      <${Field} label="End"><input type="time" value=${end} onInput=${(e) => setEnd(e.target.value)} /></${Field}>
    </div>
    <button class="btn block sage" disabled=${!title.trim()} onClick=${save}>Add to ${isToday ? "today" : shortDay(date)}</button>
  </${Sheet}>`;
}

/* ───────────── to-dos (v1 task shape) ───────────── */

const dueKey = (t) => (t.dueDate ? dateKey(new Date(t.dueDate)) : null);
/** ISO for a local date, at "HH:MM" or midday when there's no time. */
function dueIso(key, time) {
  const d = parseKey(key);
  if (time) { const [h, m] = time.split(":").map(Number); d.setHours(h, m, 0, 0); } else d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

function Todos({ date, onOpen }) {
  const [text, setText] = useState("");
  const isToday = date === dateKey();
  const all = state.tasks.value;
  const list = all.filter((t) => dueKey(t) === date).sort((a, b) =>
    (a.completed - b.completed) || ((b.priority ?? 1) - (a.priority ?? 1)) || String(a.dueDate).localeCompare(String(b.dueDate)));
  const carried = isToday ? all.filter((t) => !t.completed && dueKey(t) && dueKey(t) < date)
    .sort((a, b) => String(b.dueDate).localeCompare(String(a.dueDate))) : [];
  const doneN = list.filter((t) => t.completed).length;

  async function add(e) {
    e.preventDefault();
    const title = text.trim();
    if (!title) return;
    await upsert("tasks", { title, notes: "", dueDate: dueIso(date), allDay: true, priority: 1, category: "personal",
      estimateMinutes: 0, completed: false, completedAt: null });
    setText("");
    success();
  }
  async function toggle(t) {
    const completed = !t.completed;
    await upsert("tasks", { ...t, completed, completedAt: completed ? new Date().toISOString() : null });
    if (completed) say(await award("task", { dedupeKey: `task:${t.id}`, label: t.title }), "Ticked ✓");
    else tap();
  }
  const bring = (t) => upsert("tasks", { ...t, dueDate: dueIso(date, t.allDay ? "" : fmtTime(t.dueDate)) });
  async function bringAll() { for (const t of carried) await bring(t); say(null, `Brought ${plural(carried.length, "to-do")} into today`); }

  return html`<${Section} title="To-dos" hint=${list.length ? `${doneN} of ${list.length} done` : ""}>
    <form class="plan-quickadd" onSubmit=${add}>
      <input value=${text} onInput=${(e) => setText(e.target.value)} aria-label="New to-do"
        placeholder=${`Add a to-do for ${isToday ? "today" : fmtDate(parseKey(date), { weekday: "long" })}…`} />
      <button class="icon-btn" type="submit" aria-label="Add to-do" disabled=${!text.trim()}>${icon("plus", 18)}</button>
    </form>

    ${carried.length > 0 && html`<div class="card pad-sm tone-butter plan-carry">
      <div class="row-flex between">
        <p class="small"><strong>${carried.length} carried over</strong> <span class="muted">— not behind, just waiting.</span></p>
        ${carried.length > 1 && html`<button class="link" onClick=${bringAll}>Bring all</button>`}
      </div>
      ${carried.slice(0, 4).map((t) => html`<div key=${t.id} class="plan-carry-row">
        <span class="plan-carry-title">${t.title}<small class="faint"> · ${fmtDate(t.dueDate, { weekday: "short", day: "numeric", month: "short" })}</small></span>
        <button class="chip sm" onClick=${async () => { await bring(t); say(null, "Brought forward to today"); }}>Bring forward to today</button>
      </div>`)}
      ${carried.length > 4 && html`<p class="faint xs">+ ${carried.length - 4} more, whenever you're ready.</p>`}
    </div>`}

    ${list.length ? html`<ul class="plan-todos">
      ${list.map((t) => {
        const cat = categoryFor(t.category);
        const meta = [`${cat.icon} ${cat.label}`, !t.allDay && t.dueDate && fmtTime(t.dueDate), t.estimateMinutes && `${t.estimateMinutes} min`].filter(Boolean).join(" · ");
        return html`<li key=${t.id} class=${"plan-todo " + (t.completed ? "done" : "")}>
          <button class="plan-tick" aria-label=${(t.completed ? "Untick " : "Tick ") + t.title} onClick=${() => toggle(t)}>
            <span class=${"tick " + (t.completed ? "on" : "")}>${t.completed && icon("check", 16)}</span>
          </button>
          <button class="plan-todo-main" onClick=${() => { tap(); onOpen(t.id); }}>
            <span class="plan-todo-title">${t.title}</span>
            <span class="plan-todo-meta">${meta}</span>
          </button>
          ${t.priority >= 2 && !t.completed && html`<span class=${"tag " + (t.priority === 3 ? "blush" : "butter")}>${PRIORITIES[t.priority].label}</span>`}
        </li>`;
      })}
    </ul>` : html`<p class="plan-todo-empty muted small">${isToday ? "Nothing on the list today." : "Nothing on the list yet."} One small thing is plenty.</p>`}
  </${Section}>`;
}

const ESTIMATES = [0, 10, 15, 30, 45, 60, 90];

function TaskSheet({ task, date, onClose }) {
  const d0 = task?.dueDate ? new Date(task.dueDate) : parseKey(date);
  const [title, setTitle] = useState(task?.title || "");
  const [notes, setNotes] = useState(task?.notes || "");
  const [due, setDue] = useState(dateKey(d0));
  const [time, setTime] = useState(task?.dueDate && !task.allDay ? fmtTime(d0) : "");
  const [priority, setPriority] = useState(task?.priority ?? 1);
  const [category, setCategory] = useState(task?.category || "personal");
  const [est, setEst] = useState(task?.estimateMinutes || 0);
  const [sure, setSure] = useState(false);
  async function save() {
    if (!title.trim()) return;
    await upsert("tasks", {
      ...(task || {}), title: title.trim(), notes, dueDate: dueIso(due || date, time), allDay: !time, priority, category,
      estimateMinutes: Number(est) || 0, completed: task?.completed || false, completedAt: task?.completedAt || null,
    });
    say(null, task ? "Saved" : "Added ✨");
    onClose();
  }
  async function del() {
    if (!sure) return setSure(true);
    await remove("tasks", task.id);
    toast("Deleted");
    onClose();
  }
  return html`<${Sheet} title=${task ? "Edit to-do" : "New to-do"} onClose=${onClose}
    actions=${html`<button class="link" disabled=${!title.trim()} onClick=${save}>Save</button>`}>
    <${Field} label="Title"><input value=${title} onInput=${(e) => setTitle(e.target.value)} placeholder="What's the to-do?" /></${Field}>
    <${Field} label="Notes"><textarea rows="2" value=${notes} onInput=${(e) => setNotes(e.target.value)} placeholder="Anything future-you should know"></textarea></${Field}>
    <div class="grid-2">
      <${Field} label="Day"><input type="date" value=${due} onInput=${(e) => setDue(e.target.value)} /></${Field}>
      <${Field} label="Time" hint=${time ? "" : "Any time that day"}><input type="time" value=${time} onInput=${(e) => setTime(e.target.value)} /></${Field}>
    </div>
    <div class="field"><span class="field-label">Priority</span>
      <div class="chip-wrap">${PRIORITIES.map((p) => html`<${Chip} key=${p.id} cls="sm" active=${priority === p.id} onClick=${() => setPriority(p.id)}>${p.label}</${Chip}>`)}</div>
    </div>
    <div class="field"><span class="field-label">Category</span>
      <div class="chip-wrap">${TASK_CATEGORIES.map((c) => html`<${Chip} key=${c.id} cls="sm" active=${category === c.id} onClick=${() => setCategory(c.id)}>${c.icon} ${c.label}</${Chip}>`)}</div>
    </div>
    <div class="field"><span class="field-label">Estimate</span>
      <div class="chip-wrap">${ESTIMATES.map((m) => html`<${Chip} key=${m} cls="sm" active=${Number(est) === m} onClick=${() => setEst(m)}>${m ? `${m} min` : "—"}</${Chip}>`)}</div>
    </div>
    <button class="btn block sage" disabled=${!title.trim()} onClick=${save}>Save</button>
    ${task && html`<button class="btn block danger" onClick=${del}>${icon("trash", 16)} ${sure ? "Tap again to delete" : "Delete to-do"}</button>`}
  </${Sheet}>`;
}

/* ───────────── AI: next best action, preset kept visible ───────────── */

function PlanAi({ date, sum, type }) {
  const day = getDay(dateKey());
  const now = new Date();
  const next = P.nextUp(date, 4);
  const open = state.tasks.value.filter((t) => !t.completed && dueKey(t) && dueKey(t) <= date).slice(0, 6);
  const context = {
    "time now": `${fmtDate(now, { weekday: "long", day: "numeric", month: "long" })}, ${fmtTime(now)}`,
    "planning for": date !== dateKey() ? longDay(date) : "",
    mood: moodFor(day.mood)?.label,
    energy: day.energy ? energyFor(day.energy).label : "",
    "day mode": day.mode ? dayModeFor(day.mode).label : "",
    "day type": P.dayTypeInfo(type).label,
    "plan so far": `${sum.done} of ${sum.total} done, ${sum.moved} moved, ${sum.replaced} swapped, ${sum.skipped} skipped`,
    "next blocks": next.map((r) => { const b = r.actual || r.preset; return `${r.start}–${r.end} ${b.title}`; }),
    "preset plan (keep it visible)": P.planText(date),
    "open to-dos": open.map((t) => t.title),
  };
  return html`<${Card} tone="lavender" cls="plan-ai">
    <p class="card-kicker">${icon("spark", 14)} Next best action</p>
    <p class="card-title">Re-plan from right now</p>
    <p class="card-sub">Uses the time, your mood and energy. Your preset stays visible — it suggests moves and swaps, never deletes.</p>
    <div class="plan-ai-actions"><${AiActions} kind="planner" context=${context} /></div>
  </${Card}>`;
}
