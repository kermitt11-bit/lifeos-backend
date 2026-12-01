// Bloom — the visual progress identity. "A calm RPG instead of a guilt simulator."
// A plant that grows with you (seed → sprout → bud → bloom → garden → sanctuary),
// soft streaks with grace days, recovery wins, a wins wall, a glow check-in
// and gentle achievements. Celebratory, calm, never comparative.

import { html, useState, useMemo } from "../lib/ui.js";
import { state, getDay, updateDay } from "../lib/store.js";
import {
  XP, award, levelInfo, STAGES, stageFor, nextStage, daysWith, xpByDay, recoveryWins, daysSinceStart,
} from "../lib/bloom.js";
import { SubHeader, Section, Ring, MiniBars } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { go } from "../lib/router.js";
import { dateKey, parseKey, addDays, lastNDays, softStreak, startOfWeek, fmtDate, plural, seeded } from "../lib/utils.js";
import { tap, success } from "../lib/haptic.js";
import { toast } from "../lib/toast.js";

/* ───────────── stage helpers ───────────── */

export const stageIndex = (level) => STAGES.indexOf(stageFor(level));
/** 0..1 progress through the current stage (levels + XP into level). */
export function stageGrowth(info = levelInfo()) {
  const s = stageFor(info.level), n = nextStage(info.level);
  const span = n ? n.from - s.from : 8;
  return Math.max(0, Math.min(1, (info.level - s.from + info.pct) / span));
}
export const STAGE_ART = ["seed", "sprout", "bud", "bloom", "garden", "sanctuary"];

/* ───────────── the plant (inline SVG, colours from tokens via CSS) ───────────── */

const leafD = (s) => `M0 0C${s * 0.25} ${-s * 0.42} ${s * 0.75} ${-s * 0.46} ${s} 0C${s * 0.75} ${s * 0.46} ${s * 0.25} ${s * 0.42} 0 0Z`;
const Leaf = (x, y, rot, s, cls = "") =>
  html`<path class=${"ba-leaf " + cls} d=${leafD(s)} transform=${`translate(${x} ${y}) rotate(${rot})`} />`;
const Stem = (bx, by, h, w = 3) =>
  html`<path class="ba-stem" stroke-width=${w} d=${`M${bx} ${by}C${bx - 5} ${by - h * 0.35} ${bx + 5} ${by - h * 0.7} ${bx} ${by - h}`} />`;
const Spark = (x, y, s = 1, delay = 0) =>
  html`<path class="ba-spark" style=${`animation-delay:${delay}s`} transform=${`translate(${x} ${y}) scale(${s})`}
    d="M0 -6L1.4 -1.4L6 0L1.4 1.4L0 6L-1.4 1.4L-6 0L-1.4 -1.4Z" />`;

function Flower(x, y, r = 1, tone = "blush", petals = 6) {
  const ps = Array.from({ length: petals }, (_, i) => (i * 360) / petals);
  return html`<g class=${"ba-flower ba-" + tone} transform=${`translate(${x} ${y}) scale(${r})`}>
    ${ps.map((a) => html`<ellipse class="ba-petal" cx="0" cy="-12" rx="8.5" ry="13" transform=${`rotate(${a})`} />`)}
    ${ps.map((a) => html`<ellipse class="ba-petal-in" cx="0" cy="-7" rx="4.6" ry="7.5" transform=${`rotate(${a + 180 / petals})`} />`)}
    <circle class="ba-centre" r="6.5" />
    <circle class="ba-centre-dot" r="2" cx="-2" cy="-2" />
  </g>`;
}
function Bud(x, y, r = 1, tone = "blush") {
  return html`<g class=${"ba-flower ba-" + tone} transform=${`translate(${x} ${y}) scale(${r})`}>
    <path class="ba-petal" d="M0 2C-10 -5 -10 -21 0 -32C10 -21 10 -5 0 2Z" />
    <path class="ba-petal-in" d="M0 0C-4 -6 -4 -16 0 -24C3 -16 3 -7 0 0Z" />
    ${Leaf(0, 2, -128, 13, "l2")}${Leaf(0, 2, -52, 13, "l2")}
  </g>`;
}
/** A single plant from its base. kind: sprout | bud | bloom. */
function Plant(bx, by, h, kind, tone = "blush", fr = 1) {
  const top = by - h;
  return html`<g>
    ${Stem(bx, by, h, kind === "sprout" ? 2.6 : 3)}
    ${kind !== "sprout" && html`${Leaf(bx, by - h * 0.28, -150, 22 * fr)}${Leaf(bx, by - h * 0.38, -28, 24 * fr)}`}
    ${kind === "bloom" && html`${Leaf(bx, by - h * 0.62, -160, 17 * fr, "l2")}${Leaf(bx, by - h * 0.55, -18, 16 * fr, "l2")}`}
    ${kind === "bud" && Leaf(bx, by - h * 0.6, -150, 15 * fr, "l2")}
    ${kind === "sprout" && html`${Leaf(bx, top + 2, -155, 20 * fr)}${Leaf(bx, top + 2, -25, 22 * fr, "l2")}`}
    ${kind === "bud" && Bud(bx, top, fr, tone)}
    ${kind === "bloom" && Flower(bx, top, fr, tone)}
  </g>`;
}
const Pot = () => html`<g>
  <path class="ba-pot" d="M67 179H133L126 213Q125 218 119 218H81Q75 218 74 213Z" />
  <path class="ba-pot-shine" d="M78 186L81.5 210" />
  <path class="ba-pot-band" d="M69.5 190H130.5" />
  <rect class="ba-pot-rim" x="61" y="168" width="78" height="13" rx="5" />
  <ellipse class="ba-soil" cx="100" cy="169.5" rx="33" ry="3.4" />
</g>`;
const Bed = () => html`<g>
  <path class="ba-bed" d="M14 218Q100 172 186 218Z" />
  <path class="ba-bed-top" d="M28 210Q100 180 172 210" />
  ${[[34, 206], [58, 196], [148, 197], [168, 206], [118, 191]].map(([x, y]) =>
    html`<path class="ba-grass" d=${`M${x} ${y}l-3 -9M${x} ${y}l1 -11M${x} ${y}l4 -8`} />`)}
</g>`;

/**
 * The bloom illustration. `stage` 0–5, `grow` 0–1 within the stage.
 * Pure SVG; motion (sway, twinkle, drifting petals) lives in styles/me.css
 * and switches off under prefers-reduced-motion.
 */
let artSeq = 0;
export function BloomArt({ stage = 0, grow = 0.5, size = 220, still = false, crop = false, cls = "" }) {
  const uid = useMemo(() => "ba" + ++artSeq, []);
  const g = Math.max(0, Math.min(1, grow));
  const k = 0.84 + 0.16 * g; // the plant visibly fills out within a stage
  const art = STAGE_ART[Math.max(0, Math.min(5, stage))];
  const potted = stage <= 3;
  const base = potted ? 170 : 200;
  const scaleT = `translate(100 ${base}) scale(${k}) translate(-100 -${base})`;
  let plant;
  if (art === "seed") plant = html`<g>
      <ellipse class="ba-seed" cx="100" cy="168" rx="8" ry="5.5" transform="rotate(-12 100 168)" />
      <path class="ba-stem" stroke-width="2.4" d=${`M101 165C101 ${160 - 6 * g} ${102} ${156 - 8 * g} ${105} ${153 - 9 * g}`} />
      ${Leaf(105, 153 - 9 * g, -38, 9 + 5 * g, "l2")}
    </g>`;
  else if (art === "sprout") plant = Plant(100, 170, 34 + 22 * g, "sprout", "blush", 0.75 + 0.25 * g);
  else if (art === "bud") plant = Plant(100, 170, 62 + 18 * g, "bud", "blush", 0.85 + 0.15 * g);
  else if (art === "bloom") plant = Plant(100, 170, 78 + 14 * g, "bloom", "blush", 0.95 + 0.15 * g);
  else plant = html`<g>
      ${Plant(62, 206, 64 + 10 * g, art === "sanctuary" ? "bloom" : "bud", "lavender", 0.8)}
      ${Plant(141, 206, 74 + 8 * g, "bloom", "peach", 0.82)}
      ${Plant(100, 200, 98 + 8 * g, "bloom", "blush", 1.1)}
      ${Plant(80, 212, 30, "sprout", "blush", 0.6)}
      ${art === "sanctuary" && Plant(160, 214, 36, "bud", "butter", 0.62)}
    </g>`;
  const sparks = [[42, 70, 0.9, 0], [158, 58, 1.1, 1.1], [150, 120, 0.7, 2.2], [52, 132, 0.8, 0.6], [100, 34, 0.7, 1.7], [176, 92, 0.6, 2.8]]
    .slice(0, 2 + stage);
  return html`<svg class=${`bloom-art stage-${art} ${still ? "still" : ""} ${cls}`} width=${size} height=${size}
      viewBox=${crop ? (stage >= 4 ? "10 14 180 210" : "26 44 148 180") : "0 0 200 220"} role="img" aria-label=${`Your bloom: ${STAGES[stage].name}`}>
    <defs><radialGradient id=${uid + "-glow"}>
      <stop offset="0" class="ba-glow-a" /><stop offset=".62" class="ba-glow-b" /><stop offset="1" class="ba-glow-c" />
    </radialGradient></defs>
    <circle cx="100" cy="112" r=${84 + stage * 3} fill=${`url(#${uid}-glow)`} />
    <ellipse class="ba-shadow" cx="100" cy="219" rx=${potted ? 42 : 84} ry="4" />
    ${art === "sanctuary" && html`<g>
      <path class="ba-arch" d="M34 216V112A66 66 0 0 1 166 112V216" />
      ${[[34, 150], [36, 118], [48, 84], [72, 58], [100, 47], [128, 58], [152, 84], [164, 118], [166, 150]].map(([x, y], i) =>
        html`<circle class=${"ba-vine " + (i % 3 === 0 ? "bloom" : "")} cx=${x} cy=${y} r=${i % 3 === 0 ? 4.2 : 3.2} />`)}
      <g class="ba-dove"><path d="M148 40c6-1 10 2 13 5l7-1-5 4c-1 5-7 8-14 7l-8 3 3-5c-3-3-2-8 4-13z" />
        <path class="ba-wing" d="M152 44c2-6 8-10 15-9-4 3-7 7-8 11z" /></g>
    </g>`}
    ${sparks.map(([x, y, s, d]) => Spark(x, y, s, d))}
    ${stage >= 3 && html`<g>
      <ellipse class="ba-float" style="animation-delay:0s" cx="150" cy="40" rx="3" ry="5" />
      <ellipse class="ba-float" style="animation-delay:3s" cx="60" cy="30" rx="2.6" ry="4.4" />
      ${stage >= 4 && html`<ellipse class="ba-float lav" style="animation-delay:5.5s" cx="120" cy="20" rx="2.6" ry="4.4" />`}
    </g>`}
    <g class="bloom-sway" style=${`transform-origin:100px ${base}px`}>
      <g transform=${scaleT}>${plant}</g>
    </g>
    ${potted ? Pot() : Bed()}
  </svg>`;
}

/* ───────────── the view ───────────── */

export function BloomView() {
  const info = levelInfo();
  const days = daysSinceStart();
  return html`<section class="screen bloom-screen">
    <${SubHeader} title="Your" italic="bloom" backTo="me"
      sub=${days ? `Day ${days} of your bloom` : "Where your growth becomes visible"} />
    <${StageHero} info=${info} />
    <${StagePath} info=${info} />
    <${RecoveryCard} />
    <${Streaks} />
    <${XpCard} />
    <${WinsWall} />
    <${GlowCheck} />
    <${Achievements} info=${info} />
    <p class="bloom-foot muted small center">XP never goes down. Off days cost nothing — coming back is what grows you. 🤍</p>
  </section>`;
}

function StageHero({ info }) {
  const st = stageFor(info.level), idx = stageIndex(info.level), nx = nextStage(info.level);
  const toNext = nx ? nx.from - info.level : 0;
  return html`<div class=${"card bloom-hero bloom-tone-" + idx}>
    <div class="bloom-hero-art"><${BloomArt} stage=${idx} grow=${stageGrowth(info)} size=${232} /></div>
    <p class="eyebrow center">Stage ${idx + 1} of ${STAGES.length}</p>
    <h2 class="display center bloom-stage-name">${st.name} <span class="bloom-stage-emoji">${st.emoji}</span></h2>
    <p class="bloom-stage-line center">${st.line}</p>
    <div class="bloom-level-row">
      <${Ring} value=${info.into} max=${info.need} size=${92} stroke=${8} color="var(--sage)"
        center=${html`${info.level}<small>level</small>`} />
      <div class="bloom-level-text">
        <strong class="serif bloom-level-xp">${info.into}<span class="muted"> / ${info.need} XP</span></strong>
        <span class="muted small">${info.need - info.into} XP until level ${info.level + 1}</span>
        <span class="bloom-next small">${nx
          ? html`Next: ${nx.emoji} <b>${nx.name}</b> at level ${nx.from} · ${plural(toNext, "level")} to grow`
          : html`🕊 You've reached the sanctuary. Keep tending it.`}</span>
      </div>
    </div>
    <p class="faint xs center bloom-alltime">${info.xp.toLocaleString("en-GB")} XP all-time · it never goes down</p>
  </div>`;
}

function StagePath({ info }) {
  const idx = stageIndex(info.level);
  const fill = Math.min(100, ((idx + (idx < STAGES.length - 1 ? stageGrowth(info) : 0)) / (STAGES.length - 1)) * 100);
  return html`<div class="card bloom-path">
    <div class="card-head"><span class="card-kicker">${icon("leaf", 14)} The path</span><span class="muted xs">who you're becoming</span></div>
    <div class="bloom-path-track">
      <div class="bloom-path-line"><div class="bloom-path-fill" style=${`width:${fill}%`}></div></div>
      ${STAGES.map((s, i) => html`<div key=${s.name} class=${`bloom-path-node ${i < idx ? "past" : i === idx ? "now" : "future"}`}
          style=${`left:${(i / (STAGES.length - 1)) * 100}%`}>
        <span class="bloom-path-dot">${s.emoji}</span>
        <span class="bloom-path-name">${s.name}</span>
        <span class="bloom-path-lvl">${i === idx ? "you" : "Lv " + s.from}</span>
      </div>`)}
    </div>
  </div>`;
}

function RecoveryCard() {
  const n = recoveryWins();
  const recent = state.xp.value.filter((e) => e.kind === "recovery")
    .sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date)).slice(0, 3);
  return html`<div class="card bloom-recovery">
    <div class="bloom-recovery-top">
      <div class="bloom-recovery-heart">🤍</div>
      <div>
        <p class="card-kicker">Your most valuable stat</p>
        <div class="bloom-recovery-num"><span class="serif">${n}</span> recovery ${n === 1 ? "win" : "wins"}</div>
      </div>
    </div>
    <p class="bloom-recovery-line">${n
      ? "Each one is worth more than a perfect day. Coming back is the whole skill."
      : "None yet — and that's okay. When a day goes sideways, a recovery path turns it into your biggest XP of the day (+25)."}</p>
    ${recent.length > 0 && html`<ul class="bloom-recovery-list">${recent.map((e) => html`<li key=${e.id}>
      <span>${e.label}</span><span class="faint xs">${fmtDate(parseKey(e.date), { day: "numeric", month: "short" })}</span></li>`)}</ul>`}
    <button class="btn sm ghost" onClick=${() => go("reset")}>${icon("moon", 16)} Recovery paths</button>
  </div>`;
}

/* ───────────── soft streaks ───────────── */

const STREAKS = [
  { kind: null,      label: "Showing up",  emoji: "🌤", tone: "butter",   hint: "any gentle action" },
  { kind: "move",    label: "Movement",    emoji: "🌿", tone: "sage",     hint: "a walk counts" },
  { kind: "joy",     label: "Joy time",    emoji: "🎨", tone: "lavender", hint: "5 minutes counts" },
  { kind: "meal",    label: "Nourish",     emoji: "🍓", tone: "peach",    hint: "one logged meal" },
  { kind: "journal", label: "Journaling",  emoji: "📓", tone: "sky",      hint: "one line counts" },
  { kind: "room",    label: "Room resets", emoji: "🕯", tone: "blush",    hint: "10 minutes counts" },
];

function Streaks() {
  const week = lastNDays(7);
  const today = dateKey();
  return html`<${Section} title="Soft streaks" hint="1 grace day a week">
    <div class="grid-2 bloom-streaks">
      ${STREAKS.map((s) => {
        const keys = daysWith(s.kind);
        const set = new Set(keys);
        const n = softStreak(keys);
        const wk = week.filter((k) => set.has(k)).length;
        return html`<div class=${`card pad-sm tone-${s.tone} bloom-streak`} key=${s.label}>
          <div class="row-flex between">
            <span class="bloom-streak-emoji">${s.emoji}</span>
            ${n >= 3 && html`<span class="bloom-roll">${icon("flame", 12)} ${n >= 7 ? "blooming" : "on a roll"}</span>`}
          </div>
          ${n
            ? html`<div class="bloom-streak-num serif">${n}<small>${n === 1 ? " day" : " days"}</small></div>`
            : wk
              ? html`<div class="bloom-streak-num serif">${wk}<small> of last 7</small></div>`
              : html`<div class="bloom-streak-num serif fresh">Fresh start</div>`}
          <div class="bloom-streak-label">${s.label}</div>
          <div class="bloom-week" aria-label="last 7 days">
            ${week.map((k) => html`<i key=${k} class=${(set.has(k) ? "on " : "") + (k === today ? "today" : "")}></i>`)}
          </div>
          ${!n && html`<span class="xs muted">${wk ? "streak restarts with your next one" : s.hint}</span>`}
        </div>`;
      })}
    </div>
  </${Section}>`;
}

/* ───────────── XP: 14 days + legend ───────────── */

function XpCard() {
  const [legend, setLegend] = useState(false);
  const data = xpByDay(14);
  const total = data.reduce((s, d) => s + d.xp, 0);
  const best = data.reduce((m, d) => (d.xp > m.xp ? d : m), data[0]);
  const labels = data.map((d) => "MTWTFSS"[(parseKey(d.key).getDay() + 6) % 7]);
  const kinds = Object.entries(XP).sort((a, b) => b[1].xp - a[1].xp);
  return html`<div class="card bloom-xp">
    <div class="card-head">
      <span class="card-kicker">${icon("chart", 14)} Last 14 days</span>
      <span class="tag sage">+${total} XP</span>
    </div>
    <${MiniBars} values=${data.map((d) => d.xp)} labels=${labels} height=${64}
      color="linear-gradient(180deg, var(--sage), color-mix(in srgb, var(--sage) 55%, var(--sage-soft)))" />
    <p class="muted small bloom-xp-note">${total
      ? `Your brightest day was ${fmtDate(parseKey(best.key), { weekday: "long", day: "numeric", month: "short" })} (+${best.xp}). Quiet days are part of the rhythm.`
      : "Your first XP is one gentle action away."}</p>
    <div class="divider"></div>
    <p class="card-kicker bloom-legend-head">${icon("spark", 14)} What earns XP</p>
    <div class="bloom-legend">
      ${(legend ? kinds : kinds.slice(0, 1)).map(([k, d]) => html`<div key=${k} class=${"bloom-legend-row " + (k === "recovery" ? "top" : "")}>
        <span class="bloom-legend-emoji">${d.emoji}</span><span class="bloom-legend-label">${d.label}</span><b>+${d.xp}</b>
      </div>`)}
    </div>
    ${legend
      ? html`<p class="xs muted bloom-legend-note">Recovery earns the most, on purpose. Moving or skipping a plan block earns XP too — adapting is a skill, not a failure.</p>`
      : null}
    <button class="link small bloom-legend-toggle" onClick=${() => { tap(); setLegend(!legend); }}>
      ${legend ? "Show less" : `See all ${kinds.length} ways to earn XP`}</button>
  </div>`;
}

/* ───────────── wins wall ───────────── */

const WIN_IDEAS = ["Stopped a spiral early", "Ate regularly today", "Said no, kindly", "Felt good in my outfit",
  "Spoke up at work", "Went to bed on time", "Asked for help", "Came back after an off day"];
const NOTE_TONES = ["butter", "blush", "lavender", "sage", "peach", "sky"];

function WinsWall() {
  const [text, setText] = useState("");
  const list = state.xp.value.filter((e) => e.kind === "win" || e.kind === "recovery")
    .sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date)).slice(0, 12);
  async function log() {
    const label = text.trim();
    if (!label) return;
    success();
    await award("win", { label });
    setText("");
  }
  return html`<${Section} title="Wins wall" hint="confidence moments count">
    <div class="card bloom-winbox">
      <p class="card-title">What went well? <em>Even tiny.</em></p>
      <div class="bloom-win-input">
        <input value=${text} placeholder="I noticed… I chose… I did…" maxlength="120" aria-label="Log a win"
          onInput=${(e) => setText(e.target.value)} onKeyDown=${(e) => e.key === "Enter" && log()} />
        <button class="btn sage" disabled=${!text.trim()} onClick=${log}>${icon("plus", 18)} Log</button>
      </div>
      <div class="chip-row">${WIN_IDEAS.map((w) => html`<button class="chip sm" key=${w} onClick=${() => { tap(); setText(w); }}>${w}</button>`)}</div>
    </div>
    ${list.length
      ? html`<div class="bloom-wall">${list.map((e) => {
          const tone = e.kind === "recovery" ? "blush" : NOTE_TONES[Math.floor(seeded(e.id) * NOTE_TONES.length)];
          return html`<div key=${e.id} class=${`bloom-note tone-${tone} ${e.kind}`} style=${`--tilt:${((seeded(e.id + "t") - 0.5) * 3).toFixed(2)}deg`}>
            <span class="bloom-note-emoji">${e.kind === "recovery" ? "🤍" : "🏅"}</span>
            <p class="bloom-note-text">${e.label}</p>
            <span class="bloom-note-date">${fmtDate(parseKey(e.date), { weekday: "short", day: "numeric", month: "short" })}${e.kind === "recovery" ? " · recovery" : ""}</span>
          </div>`;
        })}</div>`
      : html`<p class="muted small center bloom-wall-empty">Your wall is waiting for its first note. Brave texts, calm evenings, a meal eaten on time — all of it counts.</p>`}
  </${Section}>`;
}

/* ───────────── glow check-in ───────────── */

const GLOW = [
  { id: "skin",       label: "Skin",       emoji: "🫧", low: "needs care", high: "glowing" },
  { id: "hair",       label: "Hair",       emoji: "💇🏽‍♀️", low: "hiding it",  high: "loving it" },
  { id: "confidence", label: "Confidence", emoji: "💫", low: "quiet",      high: "main character" },
  { id: "energy",     label: "Energy",     emoji: "⚡", low: "flat",       high: "sparkly" },
];

function glowTrend() {
  const mon = startOfWeek(new Date());
  return [3, 2, 1, 0].map((w) => {
    const start = addDays(mon, -7 * w);
    const keys = new Set(Array.from({ length: 7 }, (_, i) => dateKey(addDays(start, i))));
    const ds = state.days.value.filter((d) => keys.has(d.id) && d.glow);
    const out = { n: ds.length };
    for (const g of GLOW) {
      const xs = ds.map((d) => Number(d.glow[g.id])).filter(Boolean);
      out[g.id] = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
    }
    return out;
  });
}

function GlowCheck() {
  const saved = getDay().glow || {};
  const [vals, setVals] = useState(() => ({ ...saved }));
  const complete = GLOW.every((g) => vals[g.id]);
  const awarded = state.xp.value.some((e) => e.id === "xp:glow:" + dateKey());
  const trend = useMemo(glowTrend, [state.days.value]);
  const hasTrend = trend.filter((t) => t.n).length >= 1;
  async function save() {
    success();
    await updateDay({ glow: { ...vals } });
    const ev = await award("glow", { dedupeKey: "glow:" + dateKey() });
    if (!ev) toast("Glow updated ✨");
  }
  const word = (g, v) => (!v ? "" : v >= 4 ? g.high : v <= 2 ? g.low : "steady");
  return html`<${Section} title="Glow check-in" hint="how you feel, not how you look">
    <div class="card bloom-glow">
      ${GLOW.map((g) => html`<div class="bloom-glow-row" key=${g.id}>
        <div class="bloom-glow-label"><span>${g.emoji}</span><b>${g.label}</b><span class="faint xs">${word(g, vals[g.id])}</span></div>
        <div class="bloom-petals" role="radiogroup" aria-label=${g.label}>
          ${[1, 2, 3, 4, 5].map((n) => html`<button key=${n} role="radio" aria-checked=${vals[g.id] === n}
            aria-label=${`${g.label} ${n} of 5`} class=${"bloom-petal " + (vals[g.id] >= n ? "on" : "")}
            onClick=${() => { tap(); setVals({ ...vals, [g.id]: n }); }}>${n}</button>`)}
        </div>
      </div>`)}
      <button class="btn block sage" disabled=${!complete} onClick=${save}>
        ${awarded ? "Update today's glow" : html`Save glow check-in · +${XP.glow.xp} XP`}</button>
      <p class="xs muted center">This is about feeling good in your skin — never a score to judge.</p>
    </div>
    ${hasTrend
      ? html`<div class="grid-2 bloom-glow-trend">${GLOW.map((g) => {
          const now = trend[3][g.id];
          return html`<div class="card pad-sm flat bloom-trend" key=${g.id}>
            <div class="row-flex between"><span class="small"><span>${g.emoji}</span> ${g.label}</span>
              <b class="serif">${now ? now.toFixed(1) : "—"}</b></div>
            <${MiniBars} values=${trend.map((t) => t[g.id])} max=${5} height=${30}
              color="linear-gradient(180deg, var(--blush), var(--lavender))" />
          </div>`;
        })}</div>
        <p class="xs faint center">Weekly average · last 4 weeks</p>`
      : html`<p class="xs muted center">Your 4-week glow trend appears after your first check-in.</p>`}
  </${Section}>`;
}

/* ───────────── achievements ───────────── */

/** Longest soft streak ever (not just the current one). */
function bestStreak(keys) {
  let best = 0;
  for (const k of keys) best = Math.max(best, softStreak(keys, parseKey(k)));
  return best;
}

export function achievements(info = levelInfo()) {
  const xp = state.xp.value;
  const c = (k) => xp.filter((e) => e.kind === k).length;
  const days = state.days.value;
  const target = state.prefs.value.targets?.waterMl || 2000;
  const rec = recoveryWins();
  const list = [
    { id: "checkin", emoji: "🌤", title: "First check-in", n: Math.max(c("checkin"), days.filter((d) => d.checkinAt || d.mood).length), of: 1, hint: "Tap how you feel on Home" },
    { id: "levelup", emoji: "🌱", title: "First level-up", n: info.level - 1, of: 1, hint: "Your first 60 XP" },
    { id: "recovery", emoji: "🤍", title: "First recovery", n: rec, of: 1, hint: "Finish a recovery path" },
    { id: "move", emoji: "🌿", title: "First movement", n: c("move"), of: 1, hint: "A walk counts" },
    { id: "show7", emoji: "🔥", title: "7-day show-up", n: bestStreak(daysWith(null)), of: 7, hint: "Grace days allowed" },
    { id: "joy10", emoji: "🎨", title: "10 joy sessions", n: Math.max(c("joy"), state.hobbyLogs.value.length), of: 10, hint: "Any hobby, any length" },
    { id: "meals30", emoji: "🍓", title: "30 meals logged", n: Math.max(c("meal"), state.mealLogs.value.filter((m) => (m.status || "eaten") === "eaten").length), of: 30, hint: "Nourish, log, repeat" },
    { id: "room5", emoji: "🕯", title: "5 room resets", n: c("room"), of: 5, hint: "10-minute resets count" },
    { id: "review", emoji: "🪞", title: "First review", n: Math.max(c("review"), state.reviews.value.length), of: 1, hint: "Reflect in Reviews" },
    { id: "journal", emoji: "📓", title: "First journal", n: c("journal"), of: 1, hint: "One line is enough" },
    { id: "glow", emoji: "✨", title: "First glow check", n: c("glow"), of: 1, hint: "Right here on this page" },
    { id: "wins5", emoji: "🏅", title: "5 wins noted", n: c("win"), of: 5, hint: "Add to your wins wall" },
    { id: "bounce3", emoji: "🪽", title: "Bounce-back ×3", n: rec, of: 3, hint: "Three recoveries" },
    { id: "water7", emoji: "💧", title: "7 hydrated days", n: days.filter((d) => d.waterMl >= target).length, of: 7, hint: "Reach your water target" },
    { id: "bud", emoji: "🌷", title: "Reached Bud", n: info.level, of: 6, hint: "Level 6" },
    { id: "bloom", emoji: "🌸", title: "Reached Bloom", n: info.level, of: 10, hint: "Level 10" },
  ];
  return list.map((a) => ({ ...a, done: a.n >= a.of }));
}

function Achievements({ info }) {
  const [all, setAll] = useState(false);
  const list = achievements(info);
  const done = list.filter((a) => a.done);
  const locked = list.filter((a) => !a.done).sort((a, b) => b.n / b.of - a.n / a.of);
  const shown = all ? [...done, ...locked] : [...done, ...locked.slice(0, Math.max(3, 6 - done.length))];
  return html`<${Section} title="Achievements" hint=${`${done.length} of ${list.length} unlocked`}>
    <div class="grid-3 bloom-badges">
      ${shown.map((a) => html`<div key=${a.id} class=${"bloom-badge " + (a.done ? "done" : "locked")}>
        <span class="bloom-badge-emoji">${a.emoji}</span>
        <span class="bloom-badge-title">${a.title}</span>
        <span class="bloom-badge-sub">${a.done ? "Unlocked" : a.of > 1 && a.n > 0 ? `${Math.min(a.n, a.of)} / ${a.of}` : a.hint}</span>
      </div>`)}
    </div>
    ${shown.length < list.length || all
      ? html`<button class="link center" onClick=${() => setAll(!all)}>${all ? "Show fewer" : `See all ${list.length}`}</button>` : null}
  </${Section}>`;
}
