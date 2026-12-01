// Goals: timeframes, areas, milestones, gentle dates.   Route: #/me/goals
// Data (v1 shape, kept): goals {id,title,description,area,timeframe,targetDate,progress 0–1,completed,milestones,createdAt}
// milestones are stored as [{id,text,done}]; the v1 free-text string is still read (one step per line).

import { html, useState } from "../lib/ui.js";
import { state, upsert } from "../lib/store.js";
import { SubHeader, Empty, Ring } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { award } from "../lib/bloom.js";
import { tap, success } from "../lib/haptic.js";
import { GOAL_TIMEFRAMES, areaFor, diffDays, fmtDate, plural, uuid } from "../lib/utils.js";
import { GoalSheet, milestonesOf, goalProgress, AREA_TONE } from "./sheets.js";

const IDEAS = [
  { title: "Walk 8k steps most days", area: "health", timeframe: "month", description: "Fresh air, clear head." },
  { title: "Finish a crochet project", area: "creative", timeframe: "quarter", description: "Something I made with my own hands." },
  { title: "Read 12 books this year", area: "learning", timeframe: "year", description: "One a month, slowly." },
  { title: "Save a little every payday", area: "finance", timeframe: "month", description: "Future me, looked after." },
];
const tfLabel = (id) => GOAL_TIMEFRAMES.find((t) => t.id === id)?.label || "Someday";
const toneOf = (g) => AREA_TONE[g.area] || "sage";
const fixId = (id) => (/^(legacy-|m\d+$)/.test(id) ? uuid() : id);

function dueLine(g) {
  if (!g.targetDate) return { text: "No date. That's fine too", passed: false };
  const days = diffDays(g.targetDate, new Date());
  const when = fmtDate(g.targetDate, { day: "numeric", month: "short", year: days > 300 ? "numeric" : undefined });
  if (days < 0) return { text: `${when} · date passed, move it if you like`, passed: true };
  if (days === 0) return { text: `${when} · today`, passed: false };
  if (days === 1) return { text: `by ${when} · tomorrow`, passed: false };
  if (days > 60) return { text: `by ${when} · about ${Math.round(days / 30)} months`, passed: false };
  return { text: `by ${when} · ${plural(days, "day")}`, passed: false };
}

export function GoalsView() {
  const goals = state.goals.value;
  const [filter, setFilter] = useState(null);
  const [sheet, setSheet] = useState(null);

  const byDate = (a, b) => String(a.targetDate || "9999").localeCompare(String(b.targetDate || "9999"));
  const active = goals.filter((g) => !g.completed).sort(byDate);
  const reached = goals.filter((g) => g.completed).sort((a, b) => String(b.completedAt || b.updatedAt || "").localeCompare(String(a.completedAt || a.updatedAt || "")));
  const shown = filter ? active.filter((g) => g.timeframe === filter) : active;
  const avg = active.length ? active.reduce((s, g) => s + goalProgress(g), 0) / active.length : 0;
  const next = active.find((g) => g.targetDate && diffDays(g.targetDate, new Date()) >= 0);

  async function toggleStep(g, idx) {
    const list = milestonesOf(g).map((m, i) => ({ id: fixId(m.id), text: m.text, done: i === idx ? !m.done : m.done }));
    const nowDone = list[idx].done;
    nowDone ? success() : tap();
    await upsert("goals", { ...g, milestones: list, progress: list.filter((m) => m.done).length / list.length });
  }
  async function complete(g) {
    success();
    const hasSteps = Array.isArray(g.milestones) && g.milestones.length;
    await upsert("goals", { ...g, completed: true, completedAt: new Date().toISOString(), progress: hasSteps ? goalProgress({ ...g, completed: false }) : 1 });
    await award("win", { label: "Goal reached: " + g.title, dedupeKey: "goal:" + g.id });
  }
  async function reopen(g) { tap(); await upsert("goals", { ...g, completed: false, completedAt: null }); }

  return html`<section class="screen body-screen">
    <${SubHeader} title="Goals," italic="gently" sub="Small steps toward future you." backTo="me"
      right=${html`<button class="icon-btn" onClick=${() => setSheet({})} aria-label="New goal">${icon("plus", 20)}</button>`} />

    ${goals.length === 0 ? html`
      <div class="card gradient-dawn"><${Empty} emoji="🌷" title="What would future you thank you for?"
        sub="One goal is plenty. Break it into tiny steps and let it grow." action="Set a goal" onAction=${() => setSheet({})} /></div>
      <section class="section"><div class="section-head"><h2 class="section-title">Ideas to start from</h2></div>
        <div class="stack">${IDEAS.map((i) => html`<button key=${i.title} class="row" onClick=${() => setSheet({ goal: i })}>
          <span class="body-bubble sm" style=${`--hc:var(--${AREA_TONE[i.area]})`}>${areaFor(i.area).icon}</span>
          <span class="row-text"><span class="row-title">${i.title}</span><span class="row-sub">${tfLabel(i.timeframe)} · ${i.description}</span></span>
          <span class="row-chev">${icon("plus", 18)}</span></button>`)}</div>
      </section>` : html`
      <div class="card gradient-sage body-summary">
        <div class="body-summary-row">
          <${Ring} value=${avg} max=${1} size=${100} stroke=${10} color="var(--sage)"
            center=${html`${Math.round(avg * 100)}%<small>on average</small>`} />
          <div class="body-summary-text">
            <p class="card-kicker">In motion</p>
            <p class="card-title">${plural(active.length, "goal")} <em>growing</em></p>
            <div class="body-mini-stats">
              <span><strong>${reached.length}</strong> reached</span>
              ${next && html`<span>Next: <strong>${next.title}</strong> ${fmtDate(next.targetDate, { day: "numeric", month: "short" })}</span>`}
            </div>
          </div>
        </div>
      </div>

      <div class="chip-row">
        <button class=${"chip sm " + (!filter ? "active" : "")} onClick=${() => setFilter(null)}>All · ${active.length}</button>
        ${GOAL_TIMEFRAMES.map((t) => {
          const n = active.filter((g) => g.timeframe === t.id).length;
          return html`<button key=${t.id} class=${"chip sm " + (filter === t.id ? "active " : "") + (n ? "" : "body-dim")}
            onClick=${() => setFilter(filter === t.id ? null : t.id)}>${t.label} · ${n}</button>`;
        })}
      </div>

      ${shown.length === 0 && html`<div class="card flat"><${Empty} emoji="🌱" title=${active.length ? "Nothing in this timeframe yet" : "Everything's reached. Wow."}
        sub=${active.length ? "Want to plant one here?" : "Rest in it for a moment, then dream a new one."} action="Set a goal" onAction=${() => setSheet({ goal: filter ? { timeframe: filter } : undefined })} /></div>`}
      <div class="stack">${shown.map((g) => html`<${GoalCard} key=${g.id} g=${g} onEdit=${() => setSheet({ goal: g })}
        onStep=${(i) => toggleStep(g, i)} onComplete=${() => complete(g)} />`)}</div>

      ${reached.length > 0 && html`<section class="section">
        <div class="section-head"><h2 class="section-title">Reached ✨</h2><span class="muted small">${reached.length}</span></div>
        <div class="list-group">${reached.map((g) => html`<div class="row body-reached" key=${g.id} style=${`--hc:var(--${toneOf(g)})`}>
          <span class="body-bubble sm">${areaFor(g.area).icon}</span>
          <button class="row-text" onClick=${() => setSheet({ goal: g })}>
            <span class="row-title">${g.title}</span>
            <span class="row-sub">${g.completedAt ? "Reached " + fmtDate(g.completedAt, { day: "numeric", month: "short", year: "numeric" }) : "Reached"} · ${areaFor(g.area).label}</span>
          </button>
          <button class="link small muted" onClick=${() => reopen(g)}>Reopen</button>
        </div>`)}</div>
      </section>`}`}

    ${sheet && html`<${GoalSheet} goal=${sheet.goal} onClose=${() => setSheet(null)} />`}
  </section>`;
}

function GoalCard({ g, onEdit, onStep, onComplete }) {
  const area = areaFor(g.area);
  const tone = toneOf(g);
  const ms = milestonesOf(g);
  const pct = Math.round(goalProgress(g) * 100);
  const due = dueLine(g);
  const doneSteps = ms.filter((m) => m.done).length;
  const allDone = ms.length > 0 && doneSteps === ms.length;
  return html`<div class="card body-goal" style=${`--hc:var(--${tone})`}>
    <div class="body-goal-top">
      <span class="body-bubble">${area.icon}</span>
      <button class="body-goal-text" onClick=${onEdit} aria-label=${"Edit " + g.title}>
        <span class="body-goal-meta">${area.label} · ${tfLabel(g.timeframe)}</span>
        <span class="body-goal-title">${g.title}</span>
        ${g.description && html`<span class="body-goal-why">${g.description}</span>`}
      </button>
    </div>
    <div class="body-goal-prog">
      <div class="bar" style="height:8px"><div class="bar-fill" style=${`width:${pct}%;background:var(--hc)`}></div></div>
      <span class="body-goal-pct">${pct}%</span>
    </div>
    <p class=${"body-goal-due " + (due.passed ? "passed" : "")}>${icon("clock", 14)} ${due.text}</p>
    ${ms.length > 0 && html`<div class="body-ms">
      <p class="kicker">Steps · ${doneSteps} of ${ms.length}</p>
      ${ms.map((m, i) => html`<button key=${m.id} class=${"body-ms-row " + (m.done ? "done" : "")} onClick=${() => onStep(i)}>
        <span class=${"tick " + (m.done ? "on" : "")}>${m.done ? icon("check", 14) : ""}</span><span>${m.text}</span></button>`)}
    </div>`}
    <div class="body-goal-actions">
      ${allDone ? html`<p class="small body-goal-ready">Every step done 🌸</p>` : html`<button class="link small" onClick=${onEdit}>${ms.length ? "Edit steps" : "＋ Add steps"}</button>`}
      <button class=${"btn sm " + (allDone ? "sage" : "soft")} onClick=${onComplete}>Mark reached ✨</button>
    </div>
  </div>`;
}
