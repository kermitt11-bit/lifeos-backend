// Reviews — weekly & monthly summaries: wins, patterns, friction, one upgrade.
// "Summarise my week with wins, problems, patterns, and one useful upgrade."
// Kind and specific; deficits are friction with an easy fix, never a verdict.

import { html, useState, useMemo } from "../lib/ui.js";
import { state, upsert } from "../lib/store.js";
import { award } from "../lib/bloom.js";
import { SubHeader, Seg, MiniBars, Bar } from "../lib/components.js";
import { AiActions } from "../lib/ai.js";
import { icon } from "../lib/icons.js";
import { go } from "../lib/router.js";
import { MOODS, fmtHours, fmtMl, fmtSteps, fmtDate, plural } from "../lib/utils.js";
import {
  summarize, patterns, wins, friction, oneUpgrade, aiContext, keyFor, shiftKey, rangeFor, fmtMinutes, timesWord,
} from "../lib/insights.js";
import { tap, success } from "../lib/haptic.js";
import { toast } from "../lib/toast.js";

const MOOD_COLOUR = {
  radiant: "var(--butter)", calm: "var(--sage)", okay: "var(--blush)",
  low: "var(--sky)", foggy: "var(--ink-3)", anxious: "var(--lavender)",
};

export function ReviewsView({ query = {} }) {
  const [period, setPeriod] = useState(query.period === "month" ? "month" : "week");
  const [key, setKey] = useState(query.key || keyFor(query.period === "month" ? "month" : "week"));
  const S = state;
  const deps = [period, key, S.days.value, S.xp.value, S.mealLogs.value, S.workouts.value, S.hobbyLogs.value,
    S.recoveries.value, S.planBlocks.value, S.tasks.value, S.entries.value, S.habitLogs.value, S.habits.value, S.prefs.value];
  const s = useMemo(() => summarize(period, key), deps);
  const prev = useMemo(() => summarize(period, shiftKey(period, key, -1)), deps);
  const pats = patterns(s, prev);
  const atNow = key >= keyFor(period);
  const savedAll = S.reviews.value.slice().sort((a, b) => String(b.key).localeCompare(String(a.key)));
  const historyDays = useMemo(() => new Set(S.xp.value.map((e) => e.date)).size, [S.xp.value]);
  const firstEver = !savedAll.length && historyDays < 8;
  const early = !firstEver && s.range.isCurrent && s.elapsed <= 2;

  function switchPeriod(p) {
    // keep context: the month that holds this week, or the first week of this month (or now)
    const anchor = rangeFor(period, key).start;
    const k = keyFor(p, anchor);
    setPeriod(p);
    setKey(k > keyFor(p) ? keyFor(p) : k);
  }
  const move = (d) => { tap(); setKey(shiftKey(period, key, d)); };

  return html`<section class="screen review-screen">
    <${SubHeader} title="Your" italic="reviews" sub="Wins, patterns & one upgrade" backTo="me" />
    <${Seg} options=${[{ id: "week", label: "Week" }, { id: "month", label: "Month" }]} value=${period} onChange=${switchPeriod} />

    <div class="review-nav">
      <button class="icon-btn" onClick=${() => move(-1)} aria-label="Previous">${icon("back", 18)}</button>
      <div class="review-nav-text">
        <strong class="serif">${s.title}</strong>
        <span class="muted xs">${s.title === s.label ? s.key.replace("-W", " · week ") : s.label}</span>
      </div>
      <button class="icon-btn" disabled=${atNow} onClick=${() => !atNow && move(1)} aria-label="Next">${icon("chev", 18)}</button>
    </div>

    ${firstEver && html`<div class="card gradient-dawn review-first">
      <p class="card-kicker">🌱 Your first review</p>
      <p class="card-title">Here's what we can see <em>so far.</em></p>
      <p class="card-sub">Reviews get sharper with every check-in. Nothing here is a grade — it's a mirror, held kindly.</p>
    </div>`}
    ${early && html`<button class="review-early" onClick=${() => move(-1)}>
      <span>🌤 It's early in the ${s.word} — here's the picture so far.</span>
      <span class="link small">See last ${s.word}'s full review ${icon("chev", 14)}</span>
    </button>`}

    <${Headline} s=${s} />
    <${StatGrid} s=${s} />
    ${s.mood.total > 0 && html`<${MoodMix} s=${s} />`}

    <${ListCard} title="Patterns" ico="brain" tone="lavender" items=${pats.map((p) => ({ emoji: p.emoji, text: p.text }))} />
    <${ListCard} title="Wins" ico="star" tone="sage" items=${wins(s)} max=${6} />
    <${FrictionCard} s=${s} />
    <${UpgradeCard} s=${s} />
    <${PlannedActual} s=${s} />

    <${Reflection} key=${period + ":" + key} s=${s} pats=${pats} />

    <div class="card review-ai">
      <div class="card-head"><span class="card-kicker">${icon("spark", 14)} Ask for a second opinion</span></div>
      <p class="card-sub">Opens ChatGPT or Claude with this ${s.word}'s summary and your rules already written in.</p>
      <${AiActions} kind="review" context=${aiContext(s)}
        extra=${period === "month" ? "This is a MONTHLY review: summarise the month, its rhythm and one upgrade for next month." : ""} />
    </div>

    <${PastReviews} list=${savedAll} current=${period + ":" + key}
      onOpen=${(r) => { tap(); setPeriod(r.period); setKey(r.key); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
  </section>`;
}

/* ───────────── headline ───────────── */

function Headline({ s }) {
  const days = s.perDay;
  const labels = s.period === "week"
    ? s.xp.byDay.map((d) => "MTWTFSS"[s.range.keys.indexOf(d.key)])
    : s.xp.byDay.map((d, i) => (i % 7 === 0 ? String(i + 1) : ""));
  return html`<div class="card review-head">
    <div class="review-head-top">
      <div>
        <p class="card-kicker">${s.range.isCurrent ? `${s.word} so far` : s.word === "week" ? "the week" : "the month"}</p>
        <p class="review-head-big serif">${s.showUp}<span class="muted"> / ${s.elapsed || s.daysInPeriod}</span></p>
        <p class="muted small">days showing up</p>
      </div>
      <div class="review-head-xp">
        <span class="serif">+${s.xp.total}</span><small>XP earned</small>
      </div>
    </div>
    <div class=${"review-dots " + s.period}>
      ${s.range.keys.map((k) => {
        const d = days.find((x) => x.key === k);
        return html`<i key=${k} class=${!d ? "future" : d.showedUp ? (d.recovered ? "on rec" : "on") : ""}></i>`;
      })}
    </div>
    <${MiniBars} values=${s.xp.byDay.map((d) => d.xp)} labels=${labels} height=${52}
      color="linear-gradient(180deg, var(--sage), color-mix(in srgb, var(--sage) 55%, var(--sage-soft)))" />
  </div>`;
}

/* ───────────── stat tiles ───────────── */

function StatGrid({ s }) {
  const none = "—";
  const tiles = [
    { e: s.mood.top ? s.mood.top.emoji : "🤍", label: "Mood", value: s.mood.top ? s.mood.top.label : none,
      sub: s.mood.total ? `most often · ${plural(s.mood.total, "check-in")}` : "not logged yet" },
    { e: s.energy.label ? s.energy.label.emoji : "🌤", label: "Energy", value: s.energy.label ? s.energy.label.short : none,
      sub: s.energy.days ? `average of ${plural(s.energy.days, "day")}` : "not logged yet" },
    { e: "🌙", label: "Sleep", value: s.sleep.avg ? fmtHours(s.sleep.avg) : none,
      sub: s.sleep.avg ? `avg · aim ${s.sleep.target}h` : "not logged yet", tone: "sky" },
    { e: "💧", label: "Water", value: s.water.avg ? fmtMl(s.water.avg) : none,
      sub: s.water.avg ? `avg of ${fmtMl(s.water.target)}` : "not logged yet", tone: "sky" },
    { e: "👟", label: "Steps", value: s.steps.avg ? fmtSteps(s.steps.avg) : none,
      sub: s.steps.avg ? `avg · goal ${fmtSteps(s.steps.target)}` : "not synced yet" },
    { e: "🍓", label: "Meals", value: s.meals.perDay ? `${s.meals.perDay}/day` : s.meals.eaten || none,
      sub: s.meals.days ? `regular on ${plural(s.meals.regularDays, "day")}` : "not logged yet", tone: "peach" },
    { e: "🌿", label: "Movement", value: s.workouts.count || none,
      sub: s.workouts.count ? (s.workouts.minutes ? fmtMinutes(s.workouts.minutes) : "sessions") : "a walk counts", tone: "sage" },
    { e: "🎨", label: "Joy", value: s.joy.sessions || none,
      sub: s.joy.sessions ? (s.joy.minutes ? fmtMinutes(s.joy.minutes) : "sessions") : "5 min counts", tone: "lavender" },
    { e: "✅", label: "Habits", value: s.habits.pct != null ? `${Math.round(s.habits.pct * 100)}%` : none,
      sub: s.habits.planned ? `${s.habits.done} of ${s.habits.planned}` : "none planned" },
    { e: "☑️", label: "Tasks", value: s.tasks.done || none, sub: s.tasks.done ? "done" : "nothing ticked" },
    { e: "🤍", label: "Recoveries", value: s.recoveries.completed || none,
      sub: s.recoveries.completed ? "the real skill" : "ready if needed", tone: "blush", hl: s.recoveries.completed > 0 },
    { e: "📓", label: "Journal", value: s.journal.entries || none, sub: s.journal.entries ? plural(s.journal.entries, "entry", "entries") : "one line counts" },
    { e: "🕯", label: "Space", value: s.room.resets || none, sub: s.room.resets ? (s.room.resets === 1 ? "room reset" : "room resets") : "10 min counts" },
    { e: "🍫", label: "Snack box", value: s.snackbox.uses || none, sub: s.snackbox.uses ? `enjoyed ${timesWord(s.snackbox.uses)}` : "planned treats" },
    { e: "✨", label: "Glow", value: s.glow ? ((s.glow.skin + s.glow.hair + s.glow.confidence + s.glow.energy) / 4).toFixed(1) : none,
      sub: s.glow ? `avg of 5 · ${plural(s.glowDays, "check-in")}` : "how you feel" },
  ];
  return html`<div class="grid-3 review-stats">
    ${tiles.map((t) => html`<div key=${t.label} class=${`review-stat ${t.tone ? "tone-" + t.tone : ""} ${t.hl ? "hl" : ""} ${t.value === none ? "empty" : ""}`}>
      <span class="review-stat-label"><span class="review-stat-emoji">${t.e}</span>${t.label}</span>
      <strong class="review-stat-value serif">${t.value}</strong>
      <span class="review-stat-sub">${t.sub}</span>
    </div>`)}
  </div>`;
}

function MoodMix({ s }) {
  const rows = MOODS.filter((m) => s.mood.counts[m.id]);
  return html`<div class="card pad-sm review-mood">
    <div class="card-head"><span class="card-kicker">${icon("heart", 14)} Mood mix</span>
      <span class="muted xs">${plural(s.mood.total, "day")} logged</span></div>
    <div class="review-moodbar">
      ${rows.map((m) => html`<span key=${m.id} style=${`flex:${s.mood.counts[m.id]};background:${MOOD_COLOUR[m.id]}`} title=${m.label}></span>`)}
    </div>
    <div class="chip-wrap review-mood-legend">
      ${rows.map((m) => html`<span key=${m.id} class="tag"><i style=${`background:${MOOD_COLOUR[m.id]}`}></i>${m.emoji} ${m.label} ×${s.mood.counts[m.id]}</span>`)}
    </div>
  </div>`;
}

/* ───────────── patterns / wins / friction / upgrade ───────────── */

function ListCard({ title, ico, tone, items, max = 99 }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, max);
  return html`<div class=${`card review-list tone-${tone}`}>
    <div class="card-head"><span class="card-kicker">${icon(ico, 14)} ${title}</span>
      ${items.length > 1 && html`<span class="muted xs">${items.length}</span>`}</div>
    <ul>${shown.map((it, i) => html`<li key=${i}><span class="review-li-emoji">${it.emoji}</span><span>${it.text}</span></li>`)}</ul>
    ${items.length > max && html`<button class="link small review-more" onClick=${() => { tap(); setAll(!all); }}>
      ${all ? "Show fewer" : `+ ${items.length - max} more`}</button>`}
  </div>`;
}

function FrictionCard({ s }) {
  const items = friction(s);
  return html`<div class="card review-list review-friction tone-peach">
    <div class="card-head"><span class="card-kicker">${icon("wind", 14)} Friction</span><span class="muted xs">with an easy fix</span></div>
    ${items.length
      ? html`<ul>${items.map((f) => html`<li key=${f.id}>
          <span class="review-li-emoji">${f.emoji}</span>
          <span><span>${f.text}</span><span class="review-fix">${icon("leaf", 13)} ${f.fix}</span></span>
        </li>`)}</ul>`
      : html`<p class="small muted">Nothing snagged${s.sparse ? " that we can see yet" : ""}. A smooth ${s.word} — notice what made it easy.</p>`}
  </div>`;
}

function UpgradeCard({ s }) {
  const u = oneUpgrade(s);
  return html`<div class="card gradient-sage review-upgrade">
    <p class="card-kicker">${icon("spark", 14)} One upgrade for next ${s.word}</p>
    <div class="review-upgrade-body">
      <span class="review-upgrade-emoji">${u.emoji}</span>
      <div>
        <p class="card-title">${u.title}</p>
        <p class="card-sub">${u.why}</p>
      </div>
    </div>
    <button class="btn sm sage" onClick=${() => { tap(); go(u.action.to); }}>${u.action.label} ${icon("chev", 16)}</button>
  </div>`;
}

/* ───────────── planned vs actual ───────────── */

function PlannedActual({ s }) {
  const p = s.plan;
  const segs = [
    { id: "done", label: "Done", n: p.done, c: "var(--sage)" },
    { id: "moved", label: "Moved", n: p.moved, c: "var(--sky)" },
    { id: "replaced", label: "Swapped", n: p.replaced, c: "var(--lavender)" },
    { id: "skipped", label: "Let go", n: p.skipped, c: "var(--peach)" },
    { id: "planned", label: "Untouched", n: p.planned, c: "var(--track)" },
  ].filter((x) => x.n);
  return html`<div class="card review-pva">
    <div class="card-head"><span class="card-kicker">${icon("plan", 14)} Planned vs actual</span></div>
    <p class="card-sub review-pva-sub">The original plan stays visible — this is how the days bent around it.</p>
    ${p.total
      ? html`<div class="review-pva-bar">${segs.map((x) => html`<span key=${x.id} style=${`flex:${x.n};background:${x.c}`}></span>`)}</div>
        <div class="chip-wrap review-pva-legend">${segs.map((x) => html`<span key=${x.id} class="tag"><i style=${`background:${x.c}`}></i>${x.label} ${x.n}</span>`)}</div>
        <p class="small">${p.adjusted
          ? html`<b>Bending, not breaking:</b> ${plural(p.adjusted, "block")} adjusted instead of dropped${p.actualDone ? `, and ${p.actualDone} done in their new spot` : ""}.`
          : html`${plural(p.done, "block")} done as planned out of ${p.total}.`}</p>`
      : html`<p class="small muted">No plan blocks this ${s.word}. The Plan tab keeps your original plan visible while the day bends around it.</p>`}
    ${s.habits.planned > 0 && html`<div class="review-pva-row">
      <div class="row-flex between small"><span>✅ Habits</span><span class="muted">${s.habits.done} of ${s.habits.planned} planned</span></div>
      <${Bar} value=${s.habits.done} max=${s.habits.planned} color="var(--butter)" />
    </div>`}
    ${s.meals.days > 0 && html`<div class="review-pva-row">
      <div class="row-flex between small"><span>🍓 Regular eating days</span><span class="muted">${s.meals.regularDays} of ${s.meals.days} logged</span></div>
      <${Bar} value=${s.meals.regularDays} max=${s.meals.days} color="var(--peach)" />
    </div>`}
    ${s.water.days > 0 && html`<div class="review-pva-row">
      <div class="row-flex between small"><span>💧 Water target reached</span><span class="muted">${s.water.hit} of ${s.water.days} days</span></div>
      <${Bar} value=${s.water.hit} max=${s.water.days} color="var(--sky)" />
    </div>`}
  </div>`;
}

/* ───────────── reflection (saved to `reviews`) ───────────── */

function Reflection({ s, pats }) {
  const id = `${s.period}:${s.key}`;
  const saved = state.reviews.value.find((r) => r.id === id);
  const [f, setF] = useState(() => ({
    wins: saved?.wins || "", friction: saved?.friction || "", upgrade: saved?.upgrade || "",
    note: saved?.note || "", aiSummary: saved?.aiSummary || "",
  }));
  const [showAi, setShowAi] = useState(!!saved?.aiSummary);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const auto = { wins: wins(s), friction: friction(s), upgrade: oneUpgrade(s) };
  const hasText = Object.values(f).some((v) => v.trim());

  function prefill() {
    tap();
    setF({
      ...f,
      wins: f.wins || auto.wins.slice(0, 4).map((w) => `${w.emoji} ${w.text}`).join("\n"),
      friction: f.friction || auto.friction.slice(0, 2).map((x) => `${x.emoji} ${x.text} → ${x.fix}`).join("\n"),
      upgrade: f.upgrade || `${auto.upgrade.emoji} ${auto.upgrade.title}`,
    });
  }
  async function save() {
    await upsert("reviews", {
      ...(saved || {}), id, period: s.period, key: s.key,
      wins: f.wins.trim(), friction: f.friction.trim(), upgrade: f.upgrade.trim(), note: f.note.trim(), aiSummary: f.aiSummary.trim(),
      patterns: pats.map((p) => p.text).join("\n"), label: s.label, savedAt: new Date().toISOString(),
    });
    success();
    const ev = await award("review", { dedupeKey: "review:" + id });
    if (!ev) toast("Review updated 🪞");
  }
  const W = s.word;
  return html`<div class="card review-reflect">
    <div class="card-head">
      <span class="card-kicker">🪞 Your reflection</span>
      ${saved?.savedAt
        ? html`<span class="tag sage">${icon("check", 12)} saved ${fmtDate(saved.savedAt, { day: "numeric", month: "short" })}</span>`
        : html`<span class="tag">+15 XP</span>`}
    </div>
    <p class="card-sub">In your words. A few lines is plenty.</p>
    <button class="btn sm soft review-prefill" onClick=${prefill}>${icon("spark", 16)} Start from what we noticed</button>
    <label class="field"><span class="field-label">Wins</span>
      <textarea rows="3" value=${f.wins} onInput=${set("wins")} placeholder=${`What went well this ${W}? Emotional wins count.`}></textarea></label>
    <label class="field"><span class="field-label">Friction</span>
      <textarea rows="2" value=${f.friction} onInput=${set("friction")} placeholder="What made things harder? (Not what you did wrong.)"></textarea></label>
    <label class="field"><span class="field-label">One upgrade</span>
      <input value=${f.upgrade} onInput=${set("upgrade")} placeholder=${auto.upgrade.title} /></label>
    <label class="field"><span class="field-label">Note to self</span>
      <textarea rows="2" value=${f.note} onInput=${set("note")} placeholder="Anything you want to remember?"></textarea></label>
    ${showAi
      ? html`<label class="field"><span class="field-label">AI summary (optional)</span>
          <textarea rows="3" value=${f.aiSummary} onInput=${set("aiSummary")} placeholder="Paste what ChatGPT or Claude said, to keep it with this review."></textarea></label>`
      : html`<button class="link small review-ai-link" onClick=${() => setShowAi(true)}>+ Keep an AI summary with this review</button>`}
    <button class="btn block sage" disabled=${!hasText} onClick=${save}>${saved ? "Update reflection" : `Save my ${W} · +15 XP`}</button>
  </div>`;
}

/* ───────────── past reviews ───────────── */

function PastReviews({ list, current, onOpen }) {
  if (!list.length) return html`<p class="muted small center review-past-empty">Saved reviews collect here, like chapters. 📖</p>`;
  return html`<section class="section">
    <div class="section-head"><h2 class="section-title">Past reviews</h2><span class="muted small">${list.length}</span></div>
    <div class="list-group">
      ${list.map((r) => {
        const label = r.label || rangeFor(r.period, r.key).label;
        const first = (r.wins || r.note || r.upgrade || "").split("\n")[0];
        return html`<button key=${r.id} class=${"row review-past " + (r.id === current ? "on" : "")} onClick=${() => onOpen(r)}>
          <span class="row-ico">${r.period === "month" ? "🗓" : "🪞"}</span>
          <span class="row-text">
            <span class="row-title">${r.period === "month" ? label : `Week of ${label}`}</span>
            <span class="row-sub">${first || "Reflection saved"}</span>
          </span>
          <span class="row-chev">${icon("chev", 18)}</span>
        </button>`;
      })}
    </div>
  </section>`;
}
