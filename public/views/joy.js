// Joy — the hobby engine. Routes: #/joy (hub) and #/joy/<hobbyRefId> (hobby page).
// "Hobbies are a major pillar, equal in importance to food and workout."

import { html, useState, useEffect, useMemo, useRef } from "../lib/ui.js";
import { state, upsert, getDay, updateDay } from "../lib/store.js";
import { go } from "../lib/router.js";
import { Hero, SubHeader, Section, Ring, Bar, Chip, Seg, Timer, Empty, MiniBars } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { toast } from "../lib/toast.js";
import { award, streakOf } from "../lib/bloom.js";
import { AiActions } from "../lib/ai.js";
import { MOODS, ENERGY, moodFor, energyFor, dateKey, parseKey, fmtDate, pickDaily, timePeriod, plural } from "../lib/utils.js";
import { tap, success } from "../lib/haptic.js";
import {
  HOBBIES, hobbyRef, CATEGORY_META, CATEGORIES, KIND_META, LEVEL_NAMES, MAX_LEVEL, WEEKLY_TARGET,
  TIME_OPTIONS, JOY_PROMPTS, suggestHobbies, topPicks, entryOfKind, minutesThisWeek, weekByDay,
  levelProgress, fmtMinutes,
} from "../lib/joy-data.js";

export function JoyView({ path = [], query = {} }) {
  const id = path[1];
  return id ? html`<${HobbyPage} id=${id} query=${query} />` : html`<${JoyHub} />`;
}

/* ───────────── tiny helpers ───────────── */

const lsGet = (k, d = null) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: fine */ } };

const mineFor = (refId) => state.hobbies.value.find((h) => h.refId === refId) || null;
const activeMine = () => state.hobbies.value.filter((h) => !h.resting && hobbyRef(h.refId));
const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

function defaultMinutes(day) {
  const saved = lsGet("joy:minutes");
  if (saved && saved.date === dateKey()) return saved.minutes;
  if (day.mode === "battery" || day.mode === "mvd") return 5;
  if (day.mode === "soft") return 15;
  return { morning: 15, afternoon: 15, evening: 30, night: 5 }[timePeriod()];
}

/* ───────────── actions (shared by hub + hobby page) ───────────── */

async function adopt(ref, { quiet = false } = {}) {
  const cur = mineFor(ref.id);
  if (cur) {
    if (cur.resting) { const r = await upsert("hobbies", { ...cur, resting: false }); if (!quiet) toast(`${ref.name} is back 🌱`); return r; }
    return cur;
  }
  const now = new Date().toISOString();
  const rec = await upsert("hobbies", {
    refId: ref.id, name: ref.name, emoji: ref.emoji, category: ref.category,
    level: 1, startedAt: now, minutesTotal: 0, levelBase: 0, levelAt: now,
  });
  if (!quiet) { success(); toast(`${ref.name} is one of yours now 🌱`); }
  return rec;
}

/** Log a finished session: hobbyLogs + minutesTotal + joy XP (once per hobby/kind/day). */
async function logSession(ref, kind, minutes) {
  const rec = await adopt(ref, { quiet: true });
  await upsert("hobbyLogs", { hobbyId: rec.id, refId: ref.id, date: dateKey(), minutes, kind, note: "" });
  const cur = mineFor(ref.id) || rec;
  await upsert("hobbies", { ...cur, minutesTotal: (Number(cur.minutesTotal) || 0) + minutes, lastAt: new Date().toISOString() });
  const ev = await award("joy", { dedupeKey: `joy:${dateKey()}:${ref.id}:${kind}`, label: `${ref.name} · ${KIND_META[kind].short}` });
  if (!ev) toast(`${minutes} min of ${ref.name.toLowerCase()} logged`, { icon: ref.emoji });
  success();
}

async function levelUp(ref) {
  const rec = await adopt(ref, { quiet: true });
  const cur = mineFor(ref.id) || rec;
  const from = Math.min(MAX_LEVEL, cur.level || 1);
  const done = from >= MAX_LEVEL;
  const now = new Date().toISOString();
  await upsert("hobbies", {
    ...cur, level: done ? MAX_LEVEL : from + 1, pathDone: done || !!cur.pathDone,
    levelBase: Number(cur.minutesTotal) || 0, levelAt: now,
    levelHistory: [...(cur.levelHistory || []), { level: from, at: now }],
  });
  const ev = await award("win", {
    xp: 20, dedupeKey: `joy-level:${ref.id}:${from}`, silent: true,
    label: done ? `${ref.name}: path complete` : `${ref.name}: level ${from + 1}`,
  });
  success();
  return { from, to: done ? MAX_LEVEL : from + 1, done, xp: ev ? ev.xp : 0 };
}

/** "Already there? Start here" — moves the marker without XP. */
async function setLevel(ref, level) {
  const rec = await adopt(ref, { quiet: true });
  const cur = mineFor(ref.id) || rec;
  await upsert("hobbies", { ...cur, level, pathDone: false, levelBase: Number(cur.minutesTotal) || 0, levelAt: new Date().toISOString() });
  toast(`Starting ${ref.name.toLowerCase()} at level ${level} 🌿`);
}

async function setResting(ref, resting) {
  const cur = mineFor(ref.id);
  if (!cur) return;
  await upsert("hobbies", { ...cur, resting });
  toast(resting ? `${ref.name} is resting. It'll be here when you want it 🤍` : `${ref.name} is back 🌱`);
}

/* ───────────── shared bits ───────────── */

function LevelBadge({ rec, tone, short }) {
  if (!rec) return null;
  const lvl = Math.min(MAX_LEVEL, rec.level || 1);
  const text = rec.pathDone ? (short ? "🌸 Done" : "🌸 Path complete") : short ? `Lv ${lvl}` : `Lv ${lvl} · ${LEVEL_NAMES[lvl]}`;
  return html`<span class=${"joy-lvl " + (tone ? "joy-t-" + tone : "")}>${text}</span>`;
}

function EmojiTile({ hb: ref, size = "" }) {
  return html`<span class=${`joy-tile joy-t-${ref.tone} ${size}`} aria-hidden="true">${ref.emoji}</span>`;
}

/* ───────────── hub: #/joy ───────────── */

function JoyHub() {
  const day = getDay();
  const [mood, setMood] = useState(day.mood || null);
  const [energy, setEnergy] = useState(day.energy || "medium");
  const [minutes, setMinutes] = useState(() => defaultMinutes(day));
  const [cat, setCat] = useState(() => lsGet("joy:cat", "all"));

  const hobbies = state.hobbies.value;
  const logs = state.hobbyLogs.value;
  const mine = hobbies.filter((h) => !h.resting && hobbyRef(h.refId))
    .sort((a, b) => String(b.lastAt || b.startedAt || "").localeCompare(String(a.lastAt || a.startedAt || "")));
  const resting = hobbies.filter((h) => h.resting && hobbyRef(h.refId));

  const picks = useMemo(
    () => topPicks(suggestHobbies({ mood, energy, minutes, adopted: hobbies }), 3),
    [mood, energy, minutes, hobbies],
  );
  const wk = minutesThisWeek(logs);
  const streak = streakOf("joy");

  function pickMood(id) { setMood(id); updateDay({ mood: id }); }
  function pickEnergy(id) { setEnergy(id); updateDay({ energy: id }); }
  function pickMinutes(m) { setMinutes(m); lsSet("joy:minutes", { date: dateKey(), minutes: m }); }
  function pickCat(c) { setCat(c); lsSet("joy:cat", c); }

  const aiContext = {
    mood: moodFor(mood)?.label,
    energy: energyFor(energy).label,
    "time I have": `${minutes} min`,
    "my hobbies": mine.map((h) => `${h.name} (level ${h.level || 1}${hobbyRef(h.refId) ? ": " + hobbyRef(h.refId).path[Math.min(MAX_LEVEL, h.level || 1) - 1].title : ""})`),
    "joy minutes this week": `${wk} of a gentle ${WEEKLY_TARGET}`,
  };

  return html`<section class="screen joy">
    <${Hero} eyebrow="Hobbies · a major pillar" title="Joy" italic="your joy engine."
      sub="As important as food and movement." />

    <div class="card joy-check">
      <p class="card-kicker">${icon("spark", 14)} Joy check</p>
      <h2 class="card-title">How are you, <em>really?</em></h2>
      <div class="joy-moods scroll-x" role="radiogroup" aria-label="Mood">
        ${MOODS.map((m) => html`<button key=${m.id} role="radio" aria-checked=${mood === m.id}
          class=${"joy-mood " + (mood === m.id ? "on" : "")} onClick=${() => { tap(); pickMood(m.id); }}>
          <span class="joy-mood-emoji">${m.emoji}</span><span>${m.label}</span></button>`)}
      </div>
      <p class="joy-label">Energy</p>
      <${Seg} cls="joy-seg" value=${energy} onChange=${pickEnergy}
        options=${ENERGY.map((e) => ({ id: e.id, label: e.short, emoji: e.emoji }))} />
      <p class="joy-label">Time I have</p>
      <div class="chip-wrap joy-times">
        ${TIME_OPTIONS.map((t) => html`<${Chip} key=${t.id} active=${minutes === t.id} onClick=${() => pickMinutes(t.id)}>${t.label}</${Chip}>`)}
      </div>
    </div>

    <${Section} title="Right now, try…" hint=${`${minutes} min · ${energyFor(energy).short.toLowerCase()}`}>
      <div class="stack joy-picks">
        ${picks.map((p, i) => html`<${PickCard} key=${p.hobby.id} pick=${p} first=${i === 0} />`)}
      </div>
    </${Section}>

    <div class="card joy-week">
      <${Ring} value=${wk} max=${WEEKLY_TARGET} size=${104} stroke=${10} color="var(--lavender)"
        center=${html`${wk}<small>min</small>`} />
      <div class="joy-week-text">
        <p class="card-kicker">This week</p>
        <p class="card-title">${wk >= WEEKLY_TARGET ? html`Joy cup <em>full</em> 🌸` : wk ? html`${fmtMinutes(wk)} of <em>joy</em>` : html`A fresh <em>week</em>`}</p>
        <p class="card-sub">${wk >= WEEKLY_TARGET ? "Anything more is a bonus." : `A gentle ${WEEKLY_TARGET}-minute target — ${fmtMinutes(Math.max(0, WEEKLY_TARGET - wk))} to go.`}</p>
        <${MiniBars} values=${weekByDay(logs)} labels=${DAY_LETTERS} height=${34} color="var(--lavender)" />
        <p class="joy-streak">${streak ? `🌸 ${plural(streak, "day")} of joy (soft streak)` : "🌱 One session starts a soft streak"}</p>
      </div>
    </div>

    <${Section} title="My hobbies" hint=${mine.length ? `${mine.length} growing` : ""}>
      ${mine.length ? html`<div class="stack">${mine.map((h) => html`<${MineRow} key=${h.id} rec=${h} />`)}</div>`
        : html`<div class="card joy-empty"><${Empty} emoji="🌱" title="Your joy shelf is waiting"
            sub="Adopt one hobby from the menu below. Five minutes is the whole commitment."
            action=${picks[0] ? `Try ${picks[0].hobby.name.toLowerCase()} for 5 min` : null}
            onAction=${() => picks[0] && go(["joy", picks[0].hobby.id], { start: "5min" })} /></div>`}
      ${resting.length > 0 && html`<div class="joy-resting">
        <span class="muted small">Resting:</span>
        ${resting.map((h) => html`<${Chip} key=${h.id} cls="sm" onClick=${() => go(["joy", h.refId])}>${h.emoji} ${h.name}</${Chip}>`)}
      </div>`}
    </${Section}>

    <${Section} title="Joy menu" hint=${`${HOBBIES.length} hobbies`}>
      <div class="chip-row">
        <${Chip} active=${cat === "all"} onClick=${() => pickCat("all")}>All</${Chip}>
        ${CATEGORIES.map((c) => html`<${Chip} key=${c.id} active=${cat === c.id} onClick=${() => pickCat(c.id)}>${c.emoji} ${c.label}</${Chip}>`)}
      </div>
      ${cat !== "all" && html`<p class="joy-cat-blurb">${CATEGORY_META[cat].blurb}</p>`}
      <div class="joy-board">
        ${HOBBIES.filter((h) => cat === "all" || h.category === cat).map((h, i) => html`<${Pin} key=${h.id} hb=${h} i=${i} />`)}
      </div>
    </${Section}>

    <div class="card tone-lavender joy-ai">
      <p class="card-kicker">${icon("spark", 14)} Ask for a hobby moment</p>
      <p class="card-sub">Your mood, energy, time and hobbies go with it. You'll get a 5-minute start.</p>
      <${AiActions} kind="hobby" context=${aiContext} extra="Include a 5-minute start I can do right now." />
    </div>

    <p class="joy-nudge">${pickDaily(JOY_PROMPTS, "joy")}</p>
  </section>`;
}

function PickCard({ pick, first }) {
  const { hobby: h, entry, reason } = pick;
  const k = KIND_META[entry.kind];
  const rec = mineFor(h.id);
  return html`<article class=${`joy-pick joy-t-${h.tone} ${first ? "first" : ""}`}>
    <button class="joy-pick-main" onClick=${() => { tap(); go(["joy", h.id]); }} aria-label=${`Open ${h.name}`}>
      <${EmojiTile} hb=${h} />
      <span class="joy-pick-text">
        <span class="joy-pick-name">${h.name} ${rec && html`<${LevelBadge} rec=${rec} />`}</span>
        <span class="joy-pick-why">${reason}</span>
      </span>
    </button>
    <div class="joy-pick-entry"><span class="joy-kind">${k.emoji} ${k.label} · ${entry.minutes} min</span>
      ${entry.plan ? html`<ol class="joy-pick-plan">${entry.plan.slice(0, 3).map((s) => html`<li key=${s}>${s}</li>`)}</ol>` : entry.text}</div>
    <button class="btn sm sage joy-pick-go" onClick=${() => { tap(); go(["joy", h.id], { start: entry.kind }); }}>
      ${icon("timer", 16)} Start ${entry.minutes} min
    </button>
  </article>`;
}

function MineRow({ rec }) {
  const ref = hobbyRef(rec.refId);
  const lvl = Math.min(MAX_LEVEL, rec.level || 1);
  const step = ref.path[lvl - 1];
  const prog = levelProgress(rec);
  return html`<button class=${`card pad-sm tappable joy-mine joy-t-${ref.tone}`} onClick=${() => { tap(); go(["joy", ref.id]); }}>
    <div class="joy-mine-top">
      <${EmojiTile} hb=${ref} />
      <span class="joy-mine-text">
        <span class="joy-mine-name">${ref.name}</span>
        <span class="joy-mine-sub">${fmtMinutes(rec.minutesTotal || 0)} total</span>
      </span>
      <${LevelBadge} rec=${rec} tone=${ref.tone} />
    </div>
    ${rec.pathDone
      ? html`<p class="joy-mine-goal">Every level done. Keep it as pure joy, or start a new hobby path.</p>`
      : html`<p class="joy-mine-goal"><strong>${step.title}:</strong> ${step.goal}</p>
        <div class="joy-mine-bar"><${Bar} value=${prog.into} max=${prog.need} color="var(--t)" height=${6} />
          <span class="joy-mine-pct">${prog.ready ? "ready when you are ✨" : `${fmtMinutes(prog.into)} / ~${fmtMinutes(prog.need)}`}</span></div>`}
  </button>`;
}

const ART_H = [132, 98, 156, 112, 140, 104, 124, 150];

function Pin({ hb: ref, i }) {
  const rec = mineFor(ref.id);
  const cat = CATEGORY_META[ref.category];
  return html`<article class=${`joy-pin joy-t-${ref.tone}`}>
    <button class="joy-pin-main" onClick=${() => { tap(); go(["joy", ref.id]); }} aria-label=${`Open ${ref.name}`}>
      <span class="joy-pin-art" style=${`height:${ART_H[i % ART_H.length]}px`}>
        <span class="joy-pin-cat">${cat.emoji} ${cat.label}</span><span class="joy-pin-emoji">${ref.emoji}</span></span>
      <span class="joy-pin-body">
        <span class="joy-pin-name">${ref.name}</span>
        <span class="joy-pin-tag">${ref.tagline}</span>
      </span>
    </button>
    <div class="joy-pin-foot">
      <span class="joy-pin-five">${rec && !rec.resting ? `✓ ${fmtMinutes(rec.minutesTotal || 0)} so far` : "🌱 5-min start"}</span>
      ${rec && !rec.resting ? html`<${LevelBadge} rec=${rec} tone=${ref.tone} short />`
        : html`<button class="joy-adopt" onClick=${() => adopt(ref)} aria-label=${`Adopt ${ref.name}`}>${icon("plus", 14)} Adopt</button>`}
    </div>
  </article>`;
}

/* ───────────── hobby page: #/joy/<refId> ───────────── */

const KINDS = ["5min", "practice", "deep"];

function HobbyPage({ id, query }) {
  const ref = hobbyRef(id);
  const [open, setOpen] = useState(KIND_META[query.start] ? query.start : null);
  const [logged, setLogged] = useState(null);
  const [party, setParty] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [jump, setJump] = useState(false);
  const waysEl = useRef(null);

  useEffect(() => {
    if (!KIND_META[query.start]) return;
    setOpen(query.start);
    const t = setTimeout(() => waysEl.current && waysEl.current.scrollIntoView({ behavior: "smooth", block: "start" }), 320);
    return () => clearTimeout(t);
  }, [query.start]);

  if (!ref) {
    return html`<section class="screen joy">
      <${SubHeader} title="Joy" italic="menu" backTo="joy" />
      <div class="card"><${Empty} emoji="🍃" title="This hobby wandered off"
        sub="It isn't in the joy menu any more. Plenty more are waiting for you."
        action="Back to the joy menu" onAction=${() => go("joy")} /></div>
    </section>`;
  }

  const rec = mineFor(id);
  const adopted = !!rec && !rec.resting;
  const level = Math.min(MAX_LEVEL, rec?.level || 1);
  const now = ref.path[level - 1];
  const next = rec?.pathDone ? null : ref.path[level] || null;
  const prog = levelProgress(rec || {});
  const cat = CATEGORY_META[ref.category];
  const day = getDay();
  const logs = state.hobbyLogs.value.filter((l) => l.refId === id)
    .sort((a, b) => `${b.date}${b.createdAt || ""}`.localeCompare(`${a.date}${a.createdAt || ""}`));

  async function finish(kind, minutes) {
    await logSession(ref, kind, minutes);
    setLogged(kind);
    setOpen(null);
  }
  async function doLevelUp() {
    setConfirm(false);
    const r = await levelUp(ref);
    setParty(r);
  }
  function openWay(kind) {
    setOpen(open === kind ? null : kind);
    setLogged(null);
  }

  return html`<section class="screen joy joy-page">
    <${SubHeader} title=${ref.name} sub=${`${cat.emoji} ${cat.label}`} backTo="joy"
      right=${adopted ? html`<${LevelBadge} rec=${rec} tone=${ref.tone} />` : null} />

    <div class=${`card joy-hero joy-t-${ref.tone}`}>
      <span class="joy-hero-ghost" aria-hidden="true">${ref.emoji}</span>
      <div class="joy-hero-art" aria-hidden="true"><span>${ref.emoji}</span></div>
      <p class="joy-hero-tag">${ref.tagline}</p>
      <p class="joy-hero-why"><strong>Why it's yours · </strong>${ref.why}</p>
      ${adopted
        ? html`<div class="joy-hero-stats">
            <span><strong>${rec.pathDone ? "🌸" : level}</strong><small>${rec.pathDone ? "complete" : LEVEL_NAMES[level]}</small></span>
            <span><strong>${fmtMinutes(rec.minutesTotal || 0)}</strong><small>practised</small></span>
            <span><strong>${logs.length}</strong><small>${logs.length === 1 ? "session" : "sessions"}</small></span>
          </div>`
        : rec?.resting
          ? html`<div class="joy-hero-cta"><button class="btn sage" onClick=${() => setResting(ref, false)}>${icon("leaf", 16)} Wake it up</button>
              <span class="small muted">Resting, not gone — your level and minutes are safe.</span></div>`
          : html`<div class="joy-hero-cta"><button class="btn sage" onClick=${() => adopt(ref)}>${icon("plus", 16)} Adopt ${ref.name.toLowerCase()}</button>
              <span class="small muted">Or just do the 5-minute start — it adopts itself.</span></div>`}
    </div>

    <div ref=${waysEl} class="joy-anchor">
      <${Section} title="Three ways to start" hint="pick your size">
        <div class="stack">
          ${KINDS.map((k) => html`<${WayCard} key=${k} hb=${ref} kind=${k} open=${open === k} logged=${logged === k}
            onOpen=${() => openWay(k)} onFinish=${finish} />`)}
        </div>
      </${Section}>
    </div>

    <${Section} title="Your path" hint=${rec?.pathDone ? "complete 🌸" : `level ${level} of ${MAX_LEVEL}`}>
      <ol class=${`joy-vine joy-t-${ref.tone}`}>
        ${ref.path.map((p) => {
          const st = rec?.pathDone || p.level < level ? "done" : p.level === level ? "now" : "next";
          return html`<li key=${p.level} class=${"joy-step " + st}>
            <span class="joy-node">${st === "done" ? icon("check", 14) : p.level}</span>
            <div class="joy-step-card">
              <p class="joy-step-kicker">Level ${p.level} · ${LEVEL_NAMES[p.level]}${st === "now" ? html` <span class="joy-here">you are here</span>` : ""}</p>
              <p class="joy-step-title">${p.title}</p>
              <p class="joy-step-goal">${p.goal}</p>
              ${st === "now" && html`<div class="joy-step-now">
                <div class="joy-mine-bar"><${Bar} value=${prog.into} max=${prog.need} color="var(--t)" height=${6} />
                  <span class="joy-mine-pct">${prog.ready ? "plenty of practice ✨" : `${fmtMinutes(prog.into)} / ~${fmtMinutes(prog.need)} practice`}</span></div>
                ${confirm
                  ? html`<div class="joy-confirm">
                      <p class="small">Did you do it? <em>${p.goal}</em></p>
                      <div class="row-flex"><button class="btn sm sage" onClick=${doLevelUp}>Yes — level up 🌸</button>
                        <button class="link small muted" onClick=${() => setConfirm(false)}>Not yet</button></div>
                    </div>`
                  : html`<button class="btn sage block joy-levelup" onClick=${() => { tap(); setConfirm(true); }}>${icon("check", 16)} I did this → level up</button>`}
              </div>`}
              ${st === "next" && jump && html`<button class="btn sm ghost joy-start-here" onClick=${() => { setJump(false); setLevel(ref, p.level); }}>Start here</button>`}
            </div>
          </li>`;
        })}
        ${rec?.pathDone && html`<li class="joy-step bloom"><span class="joy-node">🌸</span>
          <div class="joy-step-card"><p class="joy-step-title">Flourishing</p>
          <p class="joy-step-goal">You walked the whole path. Keep it as pure joy, teach someone, or start a new hobby.</p></div></li>`}
      </ol>
      ${!rec?.pathDone && level < MAX_LEVEL && html`<button class="link small muted joy-jump" onClick=${() => setJump(!jump)}>
        ${jump ? "Done choosing" : "Already further along? Choose your starting level"}</button>`}
    </${Section}>

    <${Section} title="Project ideas" hint="for where you are">
      <div class="joy-ideas">
        ${now.ideas.map((t) => html`<div key=${"n" + t} class=${`joy-idea joy-t-${ref.tone}`}><span class="joy-idea-lv">Now</span>${t}</div>`)}
        ${next && next.ideas.map((t) => html`<div key=${"x" + t} class="joy-idea soon"><span class="joy-idea-lv">Next</span>${t}</div>`)}
      </div>
    </${Section}>

    <div class="joy-duo">
      <div class="card pad-sm joy-supplies">
        <p class="card-kicker">${icon("bag", 14)} What you need</p>
        <ul>${ref.supplies.map((s) => html`<li key=${s}>${s}</li>`)}</ul>
      </div>
      <div class="card pad-sm tone-blush joy-social">
        <p class="card-kicker">${icon("heart", 14)} Make it social</p>
        <p class="small">${ref.social}</p>
      </div>
    </div>

    <${Section} title="Recent sessions" hint=${logs.length ? fmtMinutes(logs.reduce((s, l) => s + (Number(l.minutes) || 0), 0)) + " logged" : ""}>
      ${logs.length
        ? html`<div class="list-group">${logs.slice(0, 8).map((l) => html`<div key=${l.id} class="row joy-log">
            <span class="row-ico">${KIND_META[l.kind]?.emoji || "🌱"}</span>
            <span class="row-text"><span class="row-title">${KIND_META[l.kind]?.label || "Session"}</span>
              <span class="row-sub">${l.date === dateKey() ? "Today" : fmtDate(parseKey(l.date))}</span></span>
            <span class="joy-log-min">${fmtMinutes(l.minutes)}</span></div>`)}</div>`
        : html`<div class="card"><${Empty} emoji="🌱" title="No sessions yet"
            sub="The smallest start counts. Five minutes, then you're officially a person who does this."
            action="Start 5 minutes" onAction=${() => { openWay("5min"); waysEl.current && waysEl.current.scrollIntoView({ behavior: "smooth" }); }} /></div>`}
    </${Section}>

    <div class="card tone-lavender joy-ai">
      <p class="card-kicker">${icon("spark", 14)} Ask about ${ref.name.toLowerCase()}</p>
      <${AiActions} kind="hobby" extra=${`Focus on ${ref.name.toLowerCase()}. Give me a 5-minute start, a practice version, and help with my current goal: ${now.goal}`}
        context=${{ hobby: ref.name, "my level": `${level} (${now.title})`, "current goal": now.goal,
          "minutes practised": rec?.minutesTotal || 0, mood: moodFor(day.mood)?.label, energy: energyFor(day.energy).label }} />
    </div>

    ${adopted && html`<button class="link muted small joy-rest" onClick=${() => setResting(ref, true)}>Let ${ref.name.toLowerCase()} rest for now</button>`}

    ${party && html`<${Celebrate} party=${party} hb=${ref} onClose=${() => setParty(null)} />`}
  </section>`;
}

function WayCard({ hb: ref, kind, open, logged, onOpen, onFinish }) {
  const k = KIND_META[kind];
  const e = entryOfKind(ref, kind);
  const [busy, setBusy] = useState(false);
  async function done() {
    if (busy) return;
    setBusy(true);
    try { await onFinish(kind, e.minutes); } finally { setBusy(false); }
  }
  return html`<article class=${`joy-way joy-t-${k.tone} ${open ? "open" : ""}`} data-kind=${kind}>
    <button class="joy-way-head" onClick=${() => { tap(); onOpen(); }} aria-expanded=${open}>
      <span class="joy-way-emoji">${k.emoji}</span>
      <span class="joy-way-title"><strong>${k.label}</strong><span>${k.line}</span></span>
      <span class="joy-way-min">${e.minutes} min</span>
    </button>
    ${kind === "practice"
      ? html`<ol class="joy-way-plan">${e.plan.map((s) => html`<li key=${s}>${s}</li>`)}</ol>`
      : html`<p class="joy-way-text">${e.text}</p>`}
    ${logged && html`<p class="joy-way-done">${icon("check", 16)} Logged. That's joy in the bank 🌸</p>`}
    ${open
      ? html`<div class="joy-way-timer">
          <${Timer} minutes=${e.minutes} label="Start" onDone=${done} />
          <button class="link small" disabled=${busy} onClick=${done}>Finished, or did it already? Log ${e.minutes} min</button>
        </div>`
      : html`<button class=${`btn sm ${kind === "5min" ? "sage" : "ghost"} joy-way-go`} onClick=${() => { tap(); onOpen(); }}>
          ${icon("timer", 16)} ${logged ? "Go again" : kind === "5min" ? "Start 5 minutes" : `Start ${e.minutes} min`}</button>`}
  </article>`;
}

const PETALS = [
  [6, 0, 20, "🌸"], [18, 0.5, -30, "🌿"], [30, 0.15, 45, "✨"], [42, 0.8, -10, "🌸"], [54, 0.3, 60, "🍃"],
  [66, 0.65, -45, "🌸"], [78, 0.1, 15, "✨"], [90, 0.45, -60, "🌷"], [12, 1.1, 35, "🌷"], [48, 1.25, -25, "🌿"],
  [72, 1.0, 50, "🌸"], [84, 1.4, -15, "✨"], [24, 1.6, 10, "🌸"], [60, 1.8, -40, "🍃"],
];

function Celebrate({ party, hb: ref, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 7000); return () => clearTimeout(t); }, []);
  const nxt = party.done ? null : ref.path[party.to - 1];
  return html`<div class="joy-party" role="dialog" aria-label="Level up" onClick=${onClose}>
    <div class="joy-petals" aria-hidden="true">
      ${PETALS.map(([x, d, r, e], i) => html`<span key=${i} style=${`--x:${x}%;--d:${d}s;--r:${r}deg`}>${e}</span>`)}
    </div>
    <div class=${`joy-party-card joy-t-${ref.tone}`} onClick=${(ev) => ev.stopPropagation()}>
      <div class="joy-party-emoji">${ref.emoji}</div>
      <p class="eyebrow">${party.done ? "Path complete" : `${ref.name} · level up`}</p>
      <h2 class="display sm">${party.done ? html`You're <em>flourishing.</em>` : html`Level ${party.to} · <em>${LEVEL_NAMES[party.to]}</em>`}</h2>
      <p class="muted small">${party.done ? "Every level done. That's real, patient growth — be proud." : html`Next up: <strong>${nxt.title}</strong> — ${nxt.goal}`}</p>
      ${party.xp > 0 && html`<p class="joy-party-xp">+${party.xp} XP · a win for your Bloom</p>`}
      <button class="btn sage block" onClick=${onClose}>Lovely 🌸</button>
    </div>
  </div>`;
}
