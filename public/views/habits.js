// Habits: soft streaks + planned vs actual.   Route: #/me/habits
// Data (v1 shapes, kept): habits {id,name,icon,color,frequency,targetPerWeek,description}
//                         habitLogs {id,habitId,date (ISO),completed:true}
// Streaks here forgive one off day a week; missing once never resets you.

import { html, useState, useMemo } from "../lib/ui.js";
import { state, upsert, remove } from "../lib/store.js";
import { SubHeader, Seg, Ring, Empty, MiniBars } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { award } from "../lib/bloom.js";
import { tap, success } from "../lib/haptic.js";
import { dateKey, addDays, startOfWeek, startOfDay, diffDays, softStreak, clamp, plural, uuid, fmtDate } from "../lib/utils.js";
import { HabitSheet, habitColour, isoForKey } from "./sheets.js";

const DOW = ["M", "T", "W", "T", "F", "S", "S"];
const dowIdx = (d) => (new Date(d).getDay() + 6) % 7; // 0 = Monday
const MAX_FOR = { weekdays: 5, weekends: 2 };

/** Is weekday `i` (0 = Mon) part of this habit's rhythm? Daily/weekly habits can land on any day. */
function scheduled(h, i) {
  if (h.frequency === "weekdays") return i < 5;
  if (h.frequency === "weekends") return i >= 5;
  return true;
}
const targetOf = (h) => clamp(Number(h.targetPerWeek) || { weekdays: 5, weekends: 2, weekly: 1 }[h.frequency] || 7, 1, MAX_FOR[h.frequency] || 7);
const countIn = (keys, weekStart) => { let c = 0; for (let d = 0; d < 7; d++) if (keys.has(dateKey(addDays(weekStart, d)))) c++; return c; };

/** Soft streak for one habit. Daily → utils.softStreak; weekday/weekend → only its own days count;
 *  weekly → weeks in a row meeting the plan (one missed week forgiven per month). */
function habitStreak(h, keys, today = new Date()) {
  const f = h.frequency || "daily";
  if (f === "daily") return softStreak([...keys], today);
  if (f === "weekly") {
    const t = targetOf(h);
    let ws = startOfWeek(today), n = 0, graceAt = null;
    for (let i = 0; i < 60; i++, ws = addDays(ws, -7)) {
      if (countIn(keys, ws) >= t) n++;
      else if (i === 0) continue; // this week is still unfolding
      else if (countIn(keys, addDays(ws, -7)) >= t && (graceAt === null || i - graceAt >= 4)) graceAt = i;
      else break;
    }
    return n;
  }
  let day = startOfDay(today);
  if (!keys.has(dateKey(day))) day = addDays(day, -1); // today never breaks it
  let n = 0, grace = null;
  for (let i = 0; i < 400; i++, day = addDays(day, -1)) {
    if (keys.has(dateKey(day))) { n++; continue; }
    if (!scheduled(h, dowIdx(day))) continue; // free days don't count against you
    if (grace && diffDays(grace, day) < 7) break;
    let prev = addDays(day, -1);
    while (!scheduled(h, dowIdx(prev))) prev = addDays(prev, -1);
    if (!keys.has(dateKey(prev))) break; // two planned misses in a row ends it
    grace = new Date(day);
  }
  return n;
}
const streakUnit = (h, n) => (h.frequency === "weekly" ? plural(n, "week") : plural(n, "day"));

function bestStreak(h, keys) {
  let best = 0;
  for (let i = 0; i < 84; i += h.frequency === "weekly" ? 7 : 1) best = Math.max(best, habitStreak(h, keys, addDays(new Date(), -i)));
  return best;
}

/** Planned vs actual for one habit in the week starting `ws`. */
function weekInfo(h, keys, ws = startOfWeek(new Date())) {
  const todayK = dateKey();
  const days = DOW.map((l, i) => {
    const k = dateKey(addDays(ws, i));
    return { i, k, l, done: keys.has(k), planned: scheduled(h, i), future: k > todayK, today: k === todayK };
  });
  const done = days.filter((d) => d.done).length;
  return { days, done, target: targetOf(h) };
}
function paceLine(w) {
  const { done, target, days } = w;
  if (done > target) return `${done} of ${target} · beyond the plan ✨`;
  if (done === target) return `${done} of ${target} · week's plan met ✨`;
  const togo = target - done;
  const left = days.filter((d) => d.planned && (d.today || d.future) && !d.done).length;
  if (!days.some((d) => d.today || d.future)) return `${done} of ${target} · every tick counted`;
  return togo <= left ? `${done} of ${target} · ${togo} to go, ${plural(left, "day")} left` : `${done} of ${target} · every tick still counts`;
}

export function HabitsView() {
  const habits = state.habits.value.filter((h) => !h.archived).sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
  const logs = state.habitLogs.value;
  const [tab, setTab] = useState("today");
  const [sheet, setSheet] = useState(null);

  const keysBy = useMemo(() => {
    const m = new Map();
    for (const l of logs) {
      if (!l.completed || !l.habitId) continue;
      if (!m.has(l.habitId)) m.set(l.habitId, new Set());
      m.get(l.habitId).add(dateKey(l.date));
    }
    return m;
  }, [logs]);
  const keysOf = (h) => keysBy.get(h.id) || new Set();

  async function toggle(h, key) {
    const existing = logs.filter((l) => l.habitId === h.id && dateKey(l.date) === key);
    if (existing.length) { tap(); for (const l of existing) await remove("habitLogs", l.id); return; }
    success();
    await upsert("habitLogs", { id: uuid(), habitId: h.id, date: isoForKey(key), completed: true });
    if (key === dateKey()) await award("habit", { dedupeKey: "habit:" + h.id + ":" + dateKey() });
  }

  const todayIdx = dowIdx(new Date());
  const plannedToday = habits.filter((h) => scheduled(h, todayIdx));
  const freeToday = habits.filter((h) => !scheduled(h, todayIdx));
  const weeks = habits.map((h) => weekInfo(h, keysOf(h)));
  const weekPlanned = weeks.reduce((s, w) => s + w.target, 0);
  const weekDone = weeks.reduce((s, w) => s + Math.min(w.done, w.target), 0);
  const doneToday = plannedToday.filter((h) => keysOf(h).has(dateKey())).length;
  const streaks = habits.map((h) => ({ h, n: habitStreak(h, keysOf(h)) })).sort((a, b) => b.n - a.n);
  const top = streaks[0];
  const openNew = () => setSheet({});

  return html`<section class="screen body-screen">
    <${SubHeader} title="Habits" italic="that bend" sub="Soft streaks · planned vs actual" backTo="me"
      right=${html`<button class="icon-btn" onClick=${openNew} aria-label="New habit">${icon("plus", 20)}</button>`} />

    ${habits.length === 0
      ? html`<div class="card gradient-sage"><${Empty} emoji="🌱" title="Plant your first tiny habit"
          sub="Something so small it's almost silly. That's the point." action="Add a habit" onAction=${openNew} /></div>`
      : html`
      <div class="card gradient-sage body-summary">
        <div class="body-summary-row">
          <${Ring} value=${weekDone} max=${weekPlanned || 1} size=${104} stroke=${10}
            center=${html`${weekDone}<small>of ${weekPlanned}</small>`} />
          <div class="body-summary-text">
            <p class="card-kicker">This week</p>
            <p class="card-title">${weekDone >= weekPlanned ? html`Plan met. <em>Lovely.</em>` : weekDone ? html`${weekDone} ticks <em>so far</em>` : html`A fresh <em>week</em>`}</p>
            <div class="body-mini-stats">
              <span><strong>${doneToday}/${plannedToday.length}</strong> today</span>
              ${top && top.n > 0 && html`<span><strong>${top.n}</strong> ${top.h.frequency === "weekly" ? "wk" : "day"} best streak</span>`}
            </div>
          </div>
        </div>
        <p class="body-grace">${icon("leaf", 16)} Streaks here forgive one off day a week. Missing once never resets you.</p>
      </div>

      <${Seg} value=${tab} onChange=${setTab} options=${[
        { id: "today", label: "Today" }, { id: "week", label: "Planned vs actual" }, { id: "history", label: "History" }]} />

      ${tab === "today" && html`<div class="stack">
        ${plannedToday.map((h) => html`<${HabitCard} key=${h.id} habit=${h} keys=${keysOf(h)} onToggle=${toggle} onEdit=${() => setSheet({ habit: h })} />`)}
        ${freeToday.length > 0 && html`<p class="section-title body-sub-title">Free day for these · tick anyway if you like</p>`}
        ${freeToday.map((h) => html`<${HabitCard} key=${h.id} habit=${h} keys=${keysOf(h)} free onToggle=${toggle} onEdit=${() => setSheet({ habit: h })} />`)}
        <button class="card flat body-add-card" onClick=${openNew}>${icon("plus", 18)} Plant a new habit</button>
      </div>`}
      ${tab === "week" && html`<${WeekGrid} habits=${habits} keysOf=${keysOf} onToggle=${toggle} />`}
      ${tab === "history" && html`<div class="stack">
        ${habits.map((h) => html`<div class="card body-habit" key=${h.id} style=${`--hc:${habitColour(h.color)}`}>
          <div class="body-habit-top">
            <span class="body-bubble">${h.icon || "🌿"}</span>
            <button class="body-habit-text" onClick=${() => setSheet({ habit: h })}>
              <span class="body-habit-name">${h.name}</span>
              <span class="body-habit-why">${streakUnit(h, habitStreak(h, keysOf(h)))} soft streak · best ${streakUnit(h, bestStreak(h, keysOf(h)))}</span>
            </button>
          </div>
          <${HabitHistory} habit=${h} keys=${keysOf(h)} />
        </div>`)}
      </div>`}`}

    ${sheet && html`<${HabitSheet} habit=${sheet.habit} onClose=${() => setSheet(null)} />`}
  </section>`;
}

function HabitCard({ habit: h, keys, free, onToggle, onEdit }) {
  const [open, setOpen] = useState(false);
  const w = weekInfo(h, keys);
  const doneToday = keys.has(dateKey());
  const streak = habitStreak(h, keys);
  return html`<div class=${"card body-habit " + (free ? "free " : "") + (doneToday ? "is-done" : "")} style=${`--hc:${habitColour(h.color)}`}>
    <div class="body-habit-top">
      <span class="body-bubble">${h.icon || "🌿"}</span>
      <button class="body-habit-text" onClick=${onEdit} aria-label=${"Edit " + h.name}>
        <span class="body-habit-name">${h.name}</span>
        ${h.description && html`<span class="body-habit-why">${h.description}</span>`}
      </button>
      <button class=${"body-check " + (doneToday ? "on" : "")} onClick=${() => onToggle(h, dateKey())}
        aria-label=${(doneToday ? "Untick " : "Tick ") + h.name} aria-pressed=${doneToday}>${icon("check", 22)}</button>
    </div>
    <${WeekDots} w=${w} habit=${h} onToggle=${onToggle} />
    <div class="body-habit-meta">
      <span class=${"body-streak " + (streak ? "" : "zero")} title="Streaks here forgive one off day a week">
        ${streak ? html`🌱 ${streakUnit(h, streak)}` : "🌱 Starts with one tick"}</span>
      <span class="body-pace">${paceLine(w)}</span>
      <button class="icon-btn sm ghost body-more" onClick=${() => setOpen(!open)} aria-expanded=${open} aria-label="History">
        <span class=${open ? "body-rot" : ""}>${icon("chev", 16)}</span></button>
    </div>
    ${open && html`<${HabitHistory} habit=${h} keys=${keys} />`}
  </div>`;
}

/** Mon–Sun: planned days as rings, done days filled. Past days can be ticked late. */
function WeekDots({ w, habit, onToggle, compact }) {
  return html`<div class=${"body-week " + (compact ? "compact" : "")}>
    ${w.days.map((d) => html`<button key=${d.k} disabled=${d.future}
      class=${["body-wd", d.done && "done", d.planned && "planned", d.future && "future", d.today && "today"].filter(Boolean).join(" ")}
      onClick=${() => onToggle(habit, d.k)} aria-label=${`${fmtDate(d.k + "T12:00")}: ${d.done ? "done" : d.planned ? "planned" : "free day"}`}>
      ${!compact && html`<span class="body-wd-l">${d.l}</span>`}
      <span class="body-wd-dot">${d.done ? icon("check", compact ? 12 : 14) : ""}</span>
    </button>`)}
  </div>`;
}

function WeekGrid({ habits, keysOf, onToggle }) {
  const [offset, setOffset] = useState(0);
  const ws = addDays(startOfWeek(new Date()), offset * 7);
  const infos = habits.map((h) => ({ h, w: weekInfo(h, keysOf(h), ws) }));
  const planned = infos.reduce((s, x) => s + x.w.target, 0);
  const done = infos.reduce((s, x) => s + Math.min(x.w.done, x.w.target), 0);
  const perDay = DOW.map((_, i) => infos.filter((x) => x.w.days[i].done).length);
  const best = infos.slice().sort((a, b) => b.w.done / b.w.target - a.w.done / a.w.target)[0];
  const label = offset === 0 ? "This week" : offset === -1 ? "Last week" : `Week of ${fmtDate(ws, { day: "numeric", month: "short" })}`;
  return html`<div class="stack">
    <div class="card body-grid-card">
      <div class="card-head">
        <button class="icon-btn sm ghost" aria-label="Previous week" onClick=${() => setOffset(offset - 1)}>${icon("back", 16)}</button>
        <div class="center"><p class="card-kicker body-center">${label}</p>
          <p class="small muted">${fmtDate(ws, { day: "numeric", month: "short" })} – ${fmtDate(addDays(ws, 6), { day: "numeric", month: "short" })}</p></div>
        <button class="icon-btn sm ghost" aria-label="Next week" disabled=${offset >= 0} onClick=${() => setOffset(Math.min(0, offset + 1))}>${icon("chev", 16)}</button>
      </div>
      <div class="body-grid">
        <span></span>${DOW.map((d, i) => html`<span class="body-grid-day" key=${i}>${d}</span>`)}<span class="body-grid-day">Done</span>
        ${infos.map(({ h, w }) => html`
          <span class="body-grid-ico" style=${`--hc:${habitColour(h.color)}`} title=${h.name}>${h.icon || "🌿"}</span>
          ${w.days.map((d) => html`<span class="body-grid-cell" style=${`--hc:${habitColour(h.color)}`}>
            <${WeekCell} d=${d} onClick=${() => onToggle(h, d.k)} /></span>`)}
          <span class=${"body-grid-score " + (w.done >= w.target ? "met" : "")}>${w.done}/${w.target}</span>`)}
      </div>
      <div class="body-legend">
        <span><i class="body-lg done"></i>done</span><span><i class="body-lg planned"></i>planned</span>
        <span><i class="body-lg future"></i>to come</span><span><i class="body-lg free"></i>free day</span>
      </div>
    </div>
    <div class="grid-2">
      <div class="card tone-sage pad-sm">
        <p class="card-kicker">Planned vs actual</p>
        <p class="body-big">${done}<span class="muted"> / ${planned}</span></p>
        <div class="bar" style="height:8px"><div class="bar-fill" style=${`width:${planned ? Math.min(100, (done / planned) * 100) : 0}%;background:var(--sage)`}></div></div>
        <p class="xs muted body-gap">${planned && done >= planned ? "Everything you planned. Gorgeous." : "Showing up counts more than a perfect week."}</p>
      </div>
      <div class="card tone-lavender pad-sm">
        <p class="card-kicker">Ticks by day</p>
        <${MiniBars} values=${perDay} labels=${DOW} color="var(--lavender)" height=${54} />
      </div>
    </div>
    ${best && best.w.done > 0 && html`<div class="card pad-sm tone-butter body-note">
      <span class="body-note-ico">${best.h.icon}</span>
      <p class="small"><strong>${best.h.name}</strong> was your steadiest habit ${offset === 0 ? "this week" : "that week"} · ${best.w.done} of ${best.w.target}.</p>
    </div>`}
  </div>`;
}

function WeekCell({ d, onClick }) {
  const cls = ["body-cell", d.done ? "done" : d.future ? (d.planned ? "future" : "free") : d.planned ? "planned" : "free", d.today && "today"].filter(Boolean).join(" ");
  return html`<button class=${cls} disabled=${d.future} onClick=${onClick} aria-label=${d.k}>${d.done ? icon("check", 12) : ""}</button>`;
}

/** 14-day strip + 12-week heatmap (weeks as columns, Mon–Sun as rows). */
function HabitHistory({ habit: h, keys }) {
  const today = startOfDay(new Date());
  const strip = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const first = addDays(startOfWeek(today), -77);
  const cols = Array.from({ length: 12 }, (_, c) => addDays(first, c * 7));
  const todayK = dateKey(today);
  let ticks = 0, plannedPast = 0;
  for (let i = 0; i < 84; i++) {
    const d = addDays(first, i), k = dateKey(d);
    if (k > todayK) break;
    if (keys.has(k)) ticks++;
    if (scheduled(h, dowIdx(d))) plannedPast++;
  }
  const weeksPast = Math.max(1, Math.ceil((diffDays(today, first) + 1) / 7));
  const planTotal = Math.min(plannedPast, targetOf(h) * weeksPast);
  return html`<div class="body-history">
    <p class="kicker">Last 14 days</p>
    <div class="body-strip">${strip.map((d) => {
      const k = dateKey(d);
      return html`<span key=${k} class=${"body-strip-cell " + (keys.has(k) ? "on" : "") + (k === todayK ? " today" : "")} title=${fmtDate(d)}>
        <i>${d.getDate()}</i></span>`;
    })}</div>
    <div class="row-flex between"><p class="kicker">12 weeks</p>
      <p class="xs muted">${plural(ticks, "tick")} · ${planTotal ? Math.round(Math.min(1, ticks / planTotal) * 100) : 0}% of planned</p></div>
    <div class="body-heat">
      <span></span>
      ${cols.map((c, i) => html`<span class="body-heat-month" key=${"m" + i}>${i === 0 || c.getDate() <= 7 ? fmtDate(c, { month: "short" }) : ""}</span>`)}
      ${DOW.map((l, r) => html`
        <span class="body-heat-day" key=${"d" + r}>${r % 2 === 0 ? l : ""}</span>
        ${cols.map((c, ci) => {
          const d = addDays(c, r), k = dateKey(d);
          const cls = k > todayK ? "future" : keys.has(k) ? "on" : scheduled(h, r) ? "" : "free";
          return html`<span key=${k} class=${"body-heat-cell " + cls + (k === todayK ? " today" : "")} title=${fmtDate(d)}></span>`;
        })}`)}
    </div>
  </div>`;
}
