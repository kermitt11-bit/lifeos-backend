// Me — the inner garden. Who you're becoming: your bloom, your rooms,
// a note to future you and three gentle goals for the season.

import { html, useState, useMemo } from "../lib/ui.js";
import { state, setPrefs } from "../lib/store.js";
import { levelInfo, stageFor, nextStage, showUpStreak, recoveryWins, award } from "../lib/bloom.js";
import { Bar } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { go } from "../lib/router.js";
import { dateKey, lastNDays, fmtDate, plural, diffDays, startOfWeek, parseKey } from "../lib/utils.js";
import { tap, success } from "../lib/haptic.js";
import { toast } from "../lib/toast.js";
import { BloomArt, stageIndex, stageGrowth } from "./bloom.js";
import { summarize, wins as winsOf, toKey, fmtMinutes } from "../lib/insights.js";

export function MeView() {
  const info = levelInfo();
  const name = (state.prefs.value.userName || "").trim();
  return html`<section class="screen me-screen">
    <${MeHeader} info=${info} name=${name} />
    <${BloomCard} info=${info} />
    <${Rooms} info=${info} />
    <${WeekTeaser} />
    <${FutureSelf} />
    <${SeasonGoals} />
    <p class="muted xs center me-foot">Everything here lives privately on your phone. 🌿</p>
  </section>`;
}

/* ───────────── header ───────────── */

function MeHeader({ info, name }) {
  const st = stageFor(info.level);
  return html`<header class="me-head">
    <div class="me-head-text">
      <p class="eyebrow">Me · inner garden</p>
      <h1 class="display">${name ? html`Hi, <em>${name}.</em>` : html`Tend to <em>yourself.</em>`}</h1>
      <div class="me-id">
        <span class="me-pill stage">${st.emoji} ${st.name}</span>
        <span class="me-pill">Level ${info.level}</span>
      </div>
      <p class="me-line">${st.line}</p>
    </div>
    <button class=${"me-avatar bloom-tone-" + stageIndex(info.level)} onClick=${() => { tap(); go("me/bloom"); }} aria-label="Open your bloom">
      <${BloomArt} stage=${stageIndex(info.level)} grow=${stageGrowth(info)} size=${112} crop=${true} />
    </button>
  </header>`;
}

/* ───────────── bloom card + streak garden ───────────── */

function BloomCard({ info }) {
  const nx = nextStage(info.level);
  const streak = showUpStreak();
  const rec = recoveryWins();
  const xpLen = state.xp.value.length;
  const garden = useMemo(() => {
    const by = {};
    for (const e of state.xp.value) by[e.date] = (by[e.date] || 0) + (e.xp || 0);
    return lastNDays(28).map((k) => ({ k, xp: by[k] || 0 }));
  }, [xpLen]);
  const weekXp = garden.slice(-7).reduce((s, d) => s + d.xp, 0);
  const peak = Math.max(1, ...garden.map((d) => d.xp));
  const lvl = (x) => (!x ? 0 : Math.min(3, 1 + Math.floor((x / peak) * 2.999)));
  const today = dateKey();
  return html`<button class="card gradient-sage tappable me-bloom" onClick=${() => { tap(); go("me/bloom"); }}>
    <div class="card-head">
      <span class="card-kicker">${icon("leaf", 14)} Streak garden</span>
      <span class="me-chev">${icon("chev", 18)}</span>
    </div>
    <div class="me-bloom-top">
      <div>
        <div class="me-bloom-big serif">${streak ? plural(streak, "day") : "Day one"}</div>
        <p class="muted small">${streak ? "of showing up gently" : "every garden starts with one seed"}</p>
      </div>
      <div class="me-bloom-stats">
        <span title="Recovery wins">🤍 ${rec}</span>
        <span title="XP this week">✨ +${weekXp}</span>
      </div>
    </div>
    <div class="me-garden" aria-label="last 4 weeks">
      ${garden.map((d) => html`<i key=${d.k} class=${`g${lvl(d.xp)} ${d.k === today ? "today" : ""}`}></i>`)}
    </div>
    <div class="me-xp">
      <div class="row-flex between small"><b>Level ${info.level}</b><span class="muted">${info.into} / ${info.need} XP</span></div>
      <${Bar} value=${info.into} max=${info.need} height=${8} color="var(--sage)" />
      <p class="xs muted">${nx ? `${nx.emoji} ${nx.name} at level ${nx.from}` : "🕊 Sanctuary reached — keep tending"}</p>
    </div>
  </button>`;
}

/* ───────────── rooms ───────────── */

function Rooms({ info }) {
  const today = dateKey();
  const weekStart = dateKey(startOfWeek(new Date()));
  const habitsDone = state.habitLogs.value.filter((l) => l.completed && toKey(l.date) === today).length;
  const habitsN = state.habits.value.filter((h) => !h.archived).length;
  const entriesWeek = state.entries.value.filter((e) => (toKey(e.date) || "") >= weekStart).length;
  const goalsActive = state.goals.value.filter((g) => !g.completed).length;
  const st = stageFor(info.level);
  const rooms = [
    { to: "me/bloom", title: "Bloom", ico: "spark", tone: "sage", sub: `${st.emoji} Level ${info.level}` },
    { to: "me/reviews", title: "Reviews", ico: "chart", tone: "lavender", sub: "Week & month" },
    { to: "me/health", title: "Health", ico: "heart", tone: "blush", sub: "Body, cycle, sleep" },
    { to: "me/habits", title: "Habits", ico: "check", tone: "butter", sub: habitsN ? `${habitsDone} of ${habitsN} today` : "Tiny anchors" },
    { to: "me/journal", title: "Journal", ico: "book", tone: "peach", sub: entriesWeek ? `${plural(entriesWeek, "entry", "entries")} this week` : "One line is enough" },
    { to: "me/goals", title: "Goals", ico: "star", tone: "sky", sub: goalsActive ? `${goalsActive} in motion` : "Dreams, made small" },
    { to: "reset/room", title: "Space", ico: "room", tone: "dawn", sub: "Reset your room" },
    { to: "me/settings", title: "Settings", ico: "gear", tone: "plain", sub: "Data, AI & backups" },
  ];
  return html`<section class="section">
    <div class="section-head"><h2 class="section-title">Your rooms</h2></div>
    <div class="grid-2 me-rooms">
      ${rooms.map((r) => html`<button key=${r.to} class=${"me-room me-room-" + r.tone} onClick=${() => { tap(); go(r.to); }}>
        <span class="me-room-ico">${icon(r.ico, 20)}</span>
        <span class="me-room-title">${r.title}</span>
        <span class="me-room-sub">${r.sub}</span>
      </button>`)}
    </div>
  </section>`;
}

/* ───────────── this week teaser ───────────── */

function WeekTeaser() {
  const s = useMemo(() => summarize("week"), [state.xp.value, state.days.value, state.mealLogs.value, state.hobbyLogs.value, state.workouts.value]);
  const top = winsOf(s).slice(0, 3);
  return html`<button class="card tone-lavender tappable me-week" onClick=${() => { tap(); go("me/reviews"); }}>
    <div class="card-head">
      <span class="card-kicker">${icon("chart", 14)} This week so far</span>
      <span class="me-chev">${icon("chev", 18)}</span>
    </div>
    ${s.empty
      ? html`<p class="card-title">Your first review is <em>ready when you are.</em></p>
        <p class="card-sub">Check in a few times and it starts noticing patterns for you.</p>`
      : html`<ul class="me-week-list">${top.map((w, i) => html`<li key=${i}><span>${w.emoji}</span>${w.text}</li>`)}</ul>
        <p class="xs muted">${s.label} · +${s.xp.total} XP · tap for patterns & one upgrade</p>`}
  </button>`;
}

/* ───────────── future self ───────────── */

const FUTURE_PROMPTS = ["Dear future me, I hope you…", "Remember that you…", "I'm proud of you for…", "When it gets hard, …"];

/** What has grown since the note was written — "future self" tracking. */
function sinceNote(writtenAt) {
  const since = writtenAt || "";
  const evs = state.xp.value.filter((e) => (e.at || e.date) >= since);
  const c = (k) => evs.filter((e) => e.kind === k).length;
  const joyMin = state.hobbyLogs.value.filter((h) => (h.date || "") >= since.slice(0, 10)).reduce((s, h) => s + (h.minutes || 0), 0);
  return {
    xp: evs.reduce((s, e) => s + (e.xp || 0), 0),
    days: new Set(evs.map((e) => e.date)).size,
    rec: c("recovery"), move: c("move"), joyMin,
  };
}

function FutureSelf() {
  const fs = state.prefs.value.futureSelf;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(fs?.text || "");
  const open = !fs?.text || editing;
  async function save() {
    const t = text.trim();
    await setPrefs({ futureSelf: t ? { text: t, writtenAt: new Date().toISOString() } : null });
    setEditing(false);
    if (t) { success(); toast("Sealed for future you 💌", { tone: "bloom" }); }
  }
  const g = fs?.text ? sinceNote(fs.writtenAt) : null;
  const ago = fs?.writtenAt ? diffDays(new Date(), new Date(fs.writtenAt)) : 0;
  return html`<div class="card gradient-dawn me-future">
    <div class="card-head">
      <span class="card-kicker">💌 Future self</span>
      ${!open && html`<button class="link small" onClick=${() => { setText(fs.text); setEditing(true); }}>${icon("edit", 14)} Rewrite</button>`}
    </div>
    ${open
      ? html`<p class="card-title">A note to <em>future you.</em></p>
        <p class="card-sub">Who are you becoming? Write to her like a kind friend would.</p>
        <textarea class="me-future-input" rows="4" value=${text} maxlength="600" aria-label="Note to future you"
          placeholder="Dear future me…" onInput=${(e) => setText(e.target.value)}></textarea>
        <div class="chip-wrap">${FUTURE_PROMPTS.map((p) => html`<button key=${p} class="chip sm" onClick=${() => { tap(); setText((text ? text.trimEnd() + " " : "") + p); }}>${p}</button>`)}</div>
        <div class="row-flex me-future-actions">
          <button class="btn sage" disabled=${!text.trim()} onClick=${save}>Seal it ✨</button>
          ${editing && html`<button class="btn ghost" onClick=${() => setEditing(false)}>Cancel</button>`}
        </div>`
      : html`<blockquote class="me-future-note">${fs.text}</blockquote>
        <p class="xs muted">Written ${fmtDate(fs.writtenAt, { day: "numeric", month: "long" })}${ago > 0 ? ` · ${plural(ago, "day")} ago` : " · today"}</p>
        ${g && (g.xp > 0 || ago > 0) && html`<div class="me-since">
          <p class="kicker">Since you wrote this</p>
          <div class="me-since-row">
            <span><b class="serif">${g.days}</b> days showing up</span>
            <span><b class="serif">+${g.xp}</b> XP</span>
            ${g.rec > 0 && html`<span><b class="serif">${g.rec}</b> ${g.rec === 1 ? "recovery" : "recoveries"}</span>`}
            ${g.joyMin > 0 && html`<span><b class="serif">${fmtMinutes(g.joyMin)}</b> of joy</span>`}
          </div>
          <p class="xs muted">She's getting closer. 🌱</p>
        </div>`}`}
  </div>`;
}

/* ───────────── seasonal goals ───────────── */

const SEASONS = {
  winter: { name: "Winter", vibe: "cosy season", emoji: "❄️", tone: "sky",
    ideas: ["A cosy Sunday reset every week", "Finish one book under a blanket", "Learn three songs I love", "Daylight walk, three mornings a week"] },
  spring: { name: "Spring", vibe: "fresh start", emoji: "🌷", tone: "sage",
    ideas: ["Declutter one corner a week", "Try one new hobby class", "Walk to Tottenham Marshes", "A new morning routine"] },
  summer: { name: "Summer", vibe: "golden season", emoji: "☀️", tone: "butter",
    ideas: ["A picnic in Bruce Castle Park", "Photograph golden hour", "Sunday swims or long walks", "Finish a creative project"] },
  autumn: { name: "Autumn", vibe: "harvest season", emoji: "🍂", tone: "peach",
    ideas: ["Batch-cook one cosy meal a week", "Start a crochet project", "Read by lamplight", "Plan a calm winter wardrobe"] },
};

export function seasonOf(d = new Date()) {
  const m = d.getMonth(), y = d.getFullYear();
  const id = m === 11 || m <= 1 ? "winter" : m <= 4 ? "spring" : m <= 7 ? "summer" : "autumn";
  const startYear = m <= 1 ? y - 1 : y;
  const ends = { winter: new Date(startYear + 1, 2, 0), spring: new Date(y, 5, 0), summer: new Date(y, 8, 0), autumn: new Date(y, 11, 0) }[id];
  return { id, key: `${startYear}-${id}`, ends, daysLeft: diffDays(ends, d), ...SEASONS[id] };
}

function SeasonGoals() {
  const season = seasonOf();
  const all = state.prefs.value.seasonGoals || {};
  const goals = (all[season.key] || []).filter(Boolean).slice(0, 3);
  const [edit, setEdit] = useState(null);
  const [draft, setDraft] = useState("");
  const persist = (next) => setPrefs({ seasonGoals: { ...all, [season.key]: next } });

  async function saveSlot(i) {
    const t = draft.trim();
    const next = [...goals];
    if (t) next[i] = { text: t, done: next[i]?.done || false };
    else next.splice(i, 1);
    await persist(next.filter(Boolean));
    setEdit(null); setDraft("");
  }
  async function toggle(i) {
    const g = goals[i];
    const next = goals.map((x, j) => (j === i ? { ...x, done: !x.done } : x));
    await persist(next);
    if (!g.done) {
      success();
      await award("win", { label: `Seasonal goal: ${g.text}`, dedupeKey: `season:${season.key}:${g.text.toLowerCase()}` });
    } else tap();
  }
  const doneN = goals.filter((g) => g.done).length;
  const unused = season.ideas.filter((x) => !goals.some((g) => g.text === x));

  return html`<div class=${"card me-season tone-" + season.tone}>
    <div class="card-head">
      <span class="card-kicker">${season.emoji} ${season.name} · ${season.vibe}</span>
      <span class="muted xs">${season.daysLeft > 0 ? `${season.daysLeft} days left` : "last day"}</span>
    </div>
    <p class="card-title">Three gentle goals <em>for the season.</em></p>
    <p class="card-sub">Not resolutions. Just things future-you will be glad you did.</p>
    <ul class="me-season-list">
      ${[0, 1, 2].map((i) => {
        const g = goals[i];
        if (edit === i || (!g && edit === "new" && i === goals.length)) {
          return html`<li key=${"e" + i} class="me-season-edit">
            <input value=${draft} maxlength="80" placeholder=${unused[0] || "A gentle goal"} autofocus aria-label="Seasonal goal"
              onInput=${(e) => setDraft(e.target.value)} onKeyDown=${(e) => e.key === "Enter" && saveSlot(i)} />
            <div class="chip-wrap">${unused.slice(0, 3).map((x) => html`<button key=${x} class="chip sm" onClick=${() => { tap(); setDraft(x); }}>${x}</button>`)}</div>
            <div class="row-flex">
              <button class="btn sm sage" onClick=${() => saveSlot(i)}>${draft.trim() ? "Save" : g ? "Remove" : "Done"}</button>
              <button class="link muted" onClick=${() => { setEdit(null); setDraft(""); }}>Cancel</button>
            </div>
          </li>`;
        }
        if (g) return html`<li key=${"g" + i} class=${"me-season-goal " + (g.done ? "done" : "")}>
          <button class="me-season-tick" onClick=${() => toggle(i)} aria-label=${g.done ? "Mark not done" : "Mark done"}>
            <span class=${"tick " + (g.done ? "on" : "")}>${g.done ? icon("check", 16) : ""}</span>
            <span class="me-season-text">${g.text}</span>
          </button>
          <button class="icon-btn ghost sm" onClick=${() => { setEdit(i); setDraft(g.text); }} aria-label="Edit goal">${icon("edit", 16)}</button>
        </li>`;
        if (i === goals.length) return html`<li key=${"a" + i}>
          <button class="me-season-add" onClick=${() => { tap(); setEdit("new"); setDraft(""); }}>${icon("plus", 16)} Add a gentle goal</button>
        </li>`;
        return null;
      })}
    </ul>
    ${goals.length > 0 && html`<p class="xs muted">${doneN === goals.length ? "All done — what a season. 🌸" : `${doneN} of ${goals.length} done · ticking one off is +8 XP`}</p>`}
  </div>`;
}
