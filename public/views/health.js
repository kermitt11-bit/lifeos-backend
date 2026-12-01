// Health: water, sleep, steps and supplements with simple logging and trend views,
// plus optional private cycle notes.   Route: #/me/health
// Day fields (waterMl, sleepH, sleepQ, steps) live on the shared `days` record, so Home sees them too.
// Apple Health arrives through the iOS Shortcut deep link (see Settings).

import { html, useState } from "../lib/ui.js";
import { state, getDay, updateDay, bumpDay, setPrefs, upsert, remove } from "../lib/store.js";
import { SubHeader, Ring, Stepper, Toggle, Chip, Sheet, Empty } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { award } from "../lib/bloom.js";
import { go } from "../lib/router.js";
import { tap, success } from "../lib/haptic.js";
import { toast } from "../lib/toast.js";
import { dateKey, lastNDays, parseKey, addDays, startOfWeek, fmtDate, fmtMl, fmtSteps, fmtHours, uuid, plural, clamp } from "../lib/utils.js";
import { ConfirmButton } from "./sheets.js";

const num = (v) => (v === undefined || v === null || v === "" || Number.isNaN(Number(v)) ? null : Number(v));
const initial = (k) => fmtDate(parseKey(k), { weekday: "narrow" });
const fmtNum = (n) => Math.round(n).toLocaleString("en-GB");

export function HealthView() {
  const t = state.prefs.value.targets;
  const day = getDay();
  const water = num(day.waterMl) || 0;
  const sleep = num(day.sleepH);
  const steps = num(day.steps) || 0;
  return html`<section class="screen body-screen">
    <${SubHeader} title="Listening to" italic="your body" sub="Water, sleep, steps & supplements" backTo="me" />

    <div class="card body-today">
      <p class="card-kicker">Today · ${fmtDate(new Date(), { weekday: "long", day: "numeric", month: "short" })}</p>
      <div class="body-rings">
        <${Ring} value=${water} max=${t.waterMl} size=${96} stroke=${9} color="var(--sky)"
          center=${html`${fmtMl(water).replace(" ", "")}<small>water</small>`} sub=${`of ${fmtMl(t.waterMl)}`} />
        <${Ring} value=${sleep || 0} max=${t.sleepH} size=${96} stroke=${9} color="var(--lavender)"
          center=${html`${sleep ? `${sleep}h` : "—"}<small>sleep</small>`} sub=${sleep ? "last night" : "not logged"} />
        <${Ring} value=${steps} max=${t.steps} size=${96} stroke=${9} color="var(--sage)"
          center=${html`${fmtSteps(steps)}<small>steps</small>`} sub=${`goal ${fmtSteps(t.steps)}`} />
      </div>
    </div>

    <${WaterPanel} />
    <${SleepPanel} key=${"sleep-" + dateKey()} />
    <${StepsPanel} />
    <${SupplementsPanel} />
    <${CyclePanel} />

    <button class="card flat body-sync" onClick=${() => go("me/settings")}>
      <span class="body-bubble sm" style="--hc:var(--blush)">${icon("heart", 18)}</span>
      <span><strong>Apple Health</strong><br/><span class="small muted">Sync steps, sleep and water with one tap via an iOS Shortcut. Set it up in Settings.</span></span>
      <span class="row-chev">${icon("chev", 18)}</span>
    </button>
  </section>`;
}

/** Bars with a dashed target line. Days that meet the target are full colour. */
function TargetBars({ values, target, labels, color, height = 66, fmt }) {
  const max = Math.max(target * 1.2, ...values, 1);
  return html`<div class="body-bars" style=${`--bc:${color}`}>
    <div class="body-bars-plot" style=${`height:${height}px`}>
      ${target > 0 && html`<span class="body-bars-target" style=${`bottom:${(target / max) * 100}%`}></span>`}
      ${values.map((v, i) => html`<span key=${i} title=${fmt ? fmt(v) : v}
        class=${["body-bar", v >= target && v > 0 && "met", !v && "empty", i === values.length - 1 && "now"].filter(Boolean).join(" ")}
        style=${`height:${v ? Math.max(6, (v / max) * 100) : 5}%`}></span>`)}
    </div>
    ${labels && html`<div class="body-bars-labels">${labels.map((l, i) => html`<span key=${i}>${l}</span>`)}</div>`}
  </div>`;
}

/* ───────────── water ───────────── */

function WaterPanel() {
  const { waterMl: target, glassMl = 250 } = state.prefs.value.targets;
  const ml = num(getDay().waterMl) || 0;
  const glasses = Math.floor(ml / glassMl);
  const goal = Math.max(1, Math.round(target / glassMl));
  const pills = Math.min(12, Math.max(goal, glasses + (ml % glassMl ? 1 : 0)));
  const week = lastNDays(7);
  const vals = week.map((k) => num(getDay(k).waterMl) || 0);
  const logged = vals.filter(Boolean);
  const avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : 0;
  const met = vals.filter((v) => v >= target).length;

  async function add() {
    success();
    await bumpDay("waterMl", glassMl);
    await award("water", { dedupeKey: `water:${dateKey()}:${glasses + 1}` });
  }
  async function sub() { if (!ml) return; tap(); await bumpDay("waterMl", -Math.min(glassMl, ml)); }

  return html`<div class="card tone-sky body-panel">
    <div class="card-head"><p class="card-kicker">${icon("drop", 15)} Hydration</p>
      <span class="small muted">${glasses} of ${goal} glasses</span></div>
    <div class="body-panel-main">
      <p class="body-big">${fmtMl(ml)}<span class="muted"> / ${fmtMl(target)}</span></p>
      <div class="body-glasses" aria-label=${`${glasses} of ${goal} glasses`}>
        ${Array.from({ length: pills }, (_, i) => {
          const fill = clamp((ml - i * glassMl) / glassMl, 0, 1);
          return html`<span key=${i} class=${"body-glass " + (i >= goal ? "extra" : "")}><i style=${`height:${fill * 100}%`}></i></span>`;
        })}
      </div>
      <div class="body-water-btns">
        <button class="icon-btn body-round" onClick=${sub} disabled=${!ml} aria-label="Remove a glass">−</button>
        <button class="btn sage body-grow" onClick=${add}>${icon("plus", 18)} Add a glass <span class="body-btn-sub">${glassMl} ml</span></button>
      </div>
    </div>
    <div class="body-trend">
      <div class="row-flex between"><p class="kicker">Last 7 days</p>
        <p class="xs muted">${logged.length ? `avg ${fmtMl(Math.round(avg / 50) * 50)} · ${met} of 7 at goal` : "Your week fills in here"}</p></div>
      <${TargetBars} values=${vals} target=${target} labels=${week.map(initial)} color="var(--sky)" fmt=${fmtMl} />
    </div>
    ${ml >= target && html`<p class="small body-gap">💧 Goal reached. Your body says thank you.</p>`}
  </div>`;
}

/* ───────────── sleep ───────────── */

const SLEEP_Q = [
  { v: 1, e: "😵‍💫", l: "Rough" }, { v: 2, e: "🥱", l: "Light" }, { v: 3, e: "😌", l: "Okay" },
  { v: 4, e: "🙂", l: "Good" }, { v: 5, e: "😴", l: "Deep" },
];

function sleepNote(h, q, target) {
  if (h === null) return null;
  if (h < 6) return { tone: "blush", text: "A short night. Protect a soft morning: water first, daylight, and an easy start. Nothing has to be earned today.", reset: true };
  if (q && q <= 2) return { tone: "blush", text: "Restless sleep counts too. Keep today gentle and plan an earlier wind-down.", reset: true };
  if (h < Math.min(7, target)) return { tone: "butter", text: "A little under. Keep the plan light and let tonight be an early one." };
  if (q && q >= 4) return { tone: "sage", text: "Well rested. A lovely day for the bigger things on your list." };
  return { tone: "sage", text: "Solid sleep. Steady energy ahead." };
}

function SleepPanel() {
  const target = state.prefs.value.targets.sleepH || 8;
  const day = getDay();
  const logged = num(day.sleepH);
  const keys14 = lastNDays(14);
  const vals = keys14.map((k) => num(getDay(k).sleepH) || 0);
  const lastKnown = [...vals].reverse().find(Boolean);
  const [h, setH] = useState(logged ?? lastKnown ?? 7.5);
  const [q, setQ] = useState(num(day.sleepQ));
  const dirty = logged === null || h !== logged || q !== num(day.sleepQ);
  const nights = vals.filter(Boolean);
  const avg = nights.length ? nights.reduce((a, b) => a + b, 0) / nights.length : 0;
  const qs = keys14.map((k) => num(getDay(k).sleepQ)).filter(Boolean);
  const avgQ = qs.length ? qs.reduce((a, b) => a + b, 0) / qs.length : 0;
  const note = sleepNote(logged, num(day.sleepQ), target);

  async function save() {
    success();
    await updateDay({ sleepH: h, ...(q ? { sleepQ: q } : {}) });
    const ev = await award("sleep", { dedupeKey: "sleep:" + dateKey() });
    if (!ev) toast("Sleep updated", { icon: "🌙" });
  }

  return html`<div class="card tone-lavender body-panel">
    <div class="card-head"><p class="card-kicker">${icon("moon", 15)} Sleep · last night</p>
      ${logged !== null && html`<span class="tag lav">${icon("check", 12)} logged</span>`}</div>
    <div class="row-flex between body-sleep-row">
      <p class="body-big">${fmtHours(h)}</p>
      <${Stepper} value=${h} min=${0} max=${14} step=${0.5} onChange=${setH} unit="h" />
    </div>
    <div class="body-quality" role="group" aria-label="Sleep quality">
      ${SLEEP_Q.map((s) => html`<button key=${s.v} class=${"body-q " + (q === s.v ? "on" : "")}
        onClick=${() => { tap(); setQ(q === s.v ? null : s.v); }} aria-pressed=${q === s.v}>
        <span>${s.e}</span><small>${s.l}</small></button>`)}
    </div>
    ${dirty && html`<button class="btn lav block" onClick=${save}>${logged === null ? "Log last night" : "Update"}</button>`}
    ${note && !dirty && html`<div class=${"body-note-box tone-" + note.tone}>
      <p class="small">${note.text}</p>
      ${note.reset && html`<button class="link small" onClick=${() => go("reset/exhausted")}>Tired-day reset →</button>`}
    </div>`}
    <div class="body-trend">
      <div class="row-flex between"><p class="kicker">14 nights</p>
        <p class="xs muted">${nights.length ? `avg ${fmtHours(Math.round(avg * 4) / 4)}${avgQ ? ` · quality ${avgQ.toFixed(1)}/5` : ""}` : "Log a few nights to see your rhythm"}</p></div>
      <${TargetBars} values=${vals} target=${target} labels=${keys14.map(initial)} color="var(--lavender)" fmt=${fmtHours} />
    </div>
  </div>`;
}

/* ───────────── steps ───────────── */

function StepsPanel() {
  const target = state.prefs.value.targets.steps || 8000;
  const steps = num(getDay().steps) || 0;
  const [draft, setDraft] = useState("");
  const week = lastNDays(7);
  const vals = week.map((k) => num(getDay(k).steps) || 0);
  const logged = vals.filter(Boolean);
  const avg = logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : 0;
  const n = Math.round(Number(draft));
  const valid = draft !== "" && n >= 0 && n < 100000;

  async function save() {
    if (!valid) return;
    success();
    await updateDay({ steps: n });
    setDraft("");
    toast(`${fmtNum(n)} steps logged`, { icon: "👟" });
  }
  async function addK(k) { tap(); await updateDay({ steps: steps + k }); }

  return html`<div class="card tone-sage body-panel">
    <div class="card-head"><p class="card-kicker">${icon("steps", 15)} Steps</p>
      <button class="link small" onClick=${() => go("me/settings")}>Sync from Apple Health</button></div>
    <p class="body-big">${fmtNum(steps)}<span class="muted"> / ${fmtNum(target)}</span></p>
    <div class="bar" style="height:8px"><div class="bar-fill" style=${`width:${Math.min(100, (steps / target) * 100)}%;background:var(--sage)`}></div></div>
    <p class="xs muted">${steps >= target ? "Goal reached. Lovely." : steps ? `${fmtNum(target - steps)} to your goal. A walk to the shop counts.` : "Every step counts. A walk to the shop is movement."}</p>
    <div class="body-steps-log">
      <input type="number" inputmode="numeric" min="0" placeholder=${steps ? "Update today's total" : "Today's steps"} value=${draft}
        onInput=${(e) => setDraft(e.target.value)} onKeyDown=${(e) => e.key === "Enter" && save()} aria-label="Steps today" />
      <button class="btn sage" onClick=${save} disabled=${!valid}>Log</button>
    </div>
    <div class="chip-wrap">
      ${[500, 1000, 2000].map((k) => html`<${Chip} key=${k} cls="sm" onClick=${() => addK(k)}>+${fmtSteps(k)}</${Chip}>`)}
      <span class="xs muted body-chip-note">after a walk</span>
    </div>
    <div class="body-trend">
      <div class="row-flex between"><p class="kicker">Last 7 days</p>
        <p class="xs muted">${logged.length ? `avg ${fmtSteps(Math.round(avg))} · ${vals.filter((v) => v >= target).length} of 7 at goal` : "Your week fills in here"}</p></div>
      <${TargetBars} values=${vals} target=${target} labels=${week.map(initial)} color="var(--sage)" fmt=${fmtNum} />
    </div>
  </div>`;
}

/* ───────────── supplements ───────────── */

const TIMES = [
  { id: "morning", label: "Morning", emoji: "🌅" }, { id: "midday", label: "Midday", emoji: "☀️" },
  { id: "evening", label: "Evening", emoji: "🌆" }, { id: "bedtime", label: "Bedtime", emoji: "🌙" },
];
const SUPP_EMOJI = ["💊", "☀️", "🩸", "🌙", "🐟", "🍊", "✨", "🌿", "🫚", "🧲", "🍵", "💧"];
const SUPP_IDEAS = [
  { name: "Vitamin D", emoji: "☀️", time: "morning" }, { name: "Iron", emoji: "🩸", time: "morning" },
  { name: "Magnesium", emoji: "🌙", time: "bedtime" }, { name: "Omega-3", emoji: "🐟", time: "midday" },
  { name: "Vitamin C", emoji: "🍊", time: "morning" }, { name: "B12", emoji: "✨", time: "morning" },
  { name: "Multivitamin", emoji: "💊", time: "morning" }, { name: "Probiotic", emoji: "🌿", time: "morning" },
];
const timeIdx = (t) => { const i = TIMES.findIndex((x) => x.id === t); return i < 0 ? 9 : i; };

function SupplementsPanel() {
  const supps = (state.prefs.value.supplements || []).slice().sort((a, b) => timeIdx(a.time) - timeIdx(b.time));
  const logs = state.healthLogs.value.filter((l) => l.type === "supplement" && l.value);
  const [sheet, setSheet] = useState(null);
  const today = dateKey();
  const ws = startOfWeek(new Date());
  const weekKeys = Array.from({ length: 7 }, (_, i) => dateKey(addDays(ws, i)));
  const elapsed = weekKeys.filter((k) => k <= today);
  const taken = (s, k) => logs.some((l) => l.date === k && (l.suppId === s.id || l.name === s.name));
  const possible = supps.length * elapsed.length;
  const hits = supps.reduce((n, s) => n + elapsed.filter((k) => taken(s, k)).length, 0);
  const doneToday = supps.filter((s) => taken(s, today)).length;

  async function toggle(s) {
    const mine = state.healthLogs.value.filter((l) => l.type === "supplement" && l.date === today && (l.suppId === s.id || l.name === s.name));
    if (mine.length) { tap(); for (const l of mine) await remove("healthLogs", l.id); return; }
    success();
    await upsert("healthLogs", { id: `supp:${today}:${s.id}`, date: today, type: "supplement", name: s.name, suppId: s.id, value: true });
  }
  async function quickAdd(i) {
    await setPrefs({ supplements: [...(state.prefs.value.supplements || []), { id: uuid(), ...i }] });
    toast(`${i.name} added`, { icon: i.emoji });
  }

  return html`<div class="card tone-butter body-panel">
    <div class="card-head"><p class="card-kicker">${icon("leaf", 15)} Supplements</p>
      ${supps.length > 0 && html`<span class="small muted">${doneToday} of ${supps.length} today</span>`}</div>
    ${supps.length === 0 ? html`
      <p class="small muted">Add what you take and tick it off each day. No pressure, just a gentle memory aid.</p>
      <div class="chip-wrap">${SUPP_IDEAS.slice(0, 6).map((i) => html`<${Chip} key=${i.name} cls="sm" onClick=${() => quickAdd(i)}>${i.emoji} ${i.name}</${Chip}>`)}</div>
      <button class="btn sm ghost" onClick=${() => setSheet({})}>${icon("plus", 16)} Add your own</button>` : html`
      <div class="stack tight">${supps.map((s) => {
        const on = taken(s, today);
        const tm = TIMES.find((x) => x.id === s.time);
        return html`<div class=${"body-supp " + (on ? "on" : "")} key=${s.id}>
          <button class="body-supp-main" onClick=${() => toggle(s)} aria-pressed=${on} aria-label=${(on ? "Untick " : "Tick ") + s.name}>
            <span class=${"tick " + (on ? "on" : "")}>${on ? icon("check", 16) : ""}</span>
            <span class="body-supp-emoji">${s.emoji || "💊"}</span>
            <span class="body-supp-text"><strong>${s.name}</strong><small>${tm ? tm.label : "Any time"}</small></span>
          </button>
          <span class="body-supp-week" aria-label="This week">${weekKeys.map((k) => html`<i key=${k} class=${(taken(s, k) ? "on " : "") + (k > today ? "future" : "")}></i>`)}</span>
          <button class="icon-btn sm ghost" onClick=${() => setSheet({ supp: s })} aria-label=${"Edit " + s.name}>${icon("edit", 15)}</button>
        </div>`;
      })}</div>
      <div class="row-flex between">
        <p class="xs muted">This week: ${possible ? Math.round((hits / possible) * 100) : 0}% · ${plural(hits, "tick")}</p>
        <button class="link small" onClick=${() => setSheet({})}>${icon("plus", 14)} Add</button>
      </div>`}
    ${sheet && html`<${SupplementSheet} supp=${sheet.supp} onClose=${() => setSheet(null)} />`}
  </div>`;
}

function SupplementSheet({ supp, onClose }) {
  const [name, setName] = useState(supp?.name || "");
  const [emoji, setEmoji] = useState(supp?.emoji || "💊");
  const [time, setTime] = useState(supp?.time || "morning");
  const list = state.prefs.value.supplements || [];
  const valid = name.trim().length > 0;
  async function save() {
    if (!valid) return;
    const rec = { id: supp?.id || uuid(), name: name.trim(), emoji, time };
    await setPrefs({ supplements: supp ? list.map((s) => (s.id === supp.id ? rec : s)) : [...list, rec] });
    onClose();
  }
  async function del() { await setPrefs({ supplements: list.filter((s) => s.id !== supp.id) }); toast(`${supp.name} removed`); onClose(); }
  return html`<${Sheet} title=${supp ? "Edit supplement" : "Add a supplement"} onClose=${onClose}
    actions=${html`<button class="btn sm sage" onClick=${save} disabled=${!valid}>Save</button>`}>
    ${!supp && html`<div class="chip-wrap">${SUPP_IDEAS.map((i) => html`<${Chip} key=${i.name} cls="sm"
      onClick=${() => { setName(i.name); setEmoji(i.emoji); setTime(i.time); }}>${i.emoji} ${i.name}</${Chip}>`)}</div>`}
    <label class="field"><span class="field-label">Name</span>
      <input value=${name} onInput=${(e) => setName(e.target.value)} placeholder="e.g. Vitamin D" /></label>
    <div class="field"><span class="field-label">Icon</span>
      <div class="body-emoji-grid">${SUPP_EMOJI.map((x) => html`<button key=${x} class=${"body-emoji " + (emoji === x ? "on" : "")}
        style="--hc:var(--butter)" onClick=${() => setEmoji(x)} aria-label=${"icon " + x}>${x}</button>`)}</div></div>
    <div class="field"><span class="field-label">When</span>
      <div class="chip-wrap">${TIMES.map((t) => html`<${Chip} key=${t.id} active=${time === t.id} onClick=${() => setTime(t.id)}>${t.emoji} ${t.label}</${Chip}>`)}</div></div>
    <button class="btn lg block sage" onClick=${save} disabled=${!valid}>${supp ? "Save changes" : "Add supplement"}</button>
    ${supp && html`<${ConfirmButton} label="Remove supplement" onConfirm=${del} />`}
  </${Sheet}>`;
}

/* ───────────── cycle (optional, private) ───────────── */

const SYMPTOMS = [
  { id: "cramps", label: "Cramps", emoji: "🌀" }, { id: "bloating", label: "Bloating", emoji: "🎈" },
  { id: "headache", label: "Headache", emoji: "🤕" }, { id: "tender", label: "Tender", emoji: "🫶" },
  { id: "tired", label: "Low energy", emoji: "🪫" }, { id: "cravings", label: "Cravings", emoji: "🍫" },
  { id: "lowmood", label: "Low mood", emoji: "🌧" }, { id: "spotting", label: "Spotting", emoji: "💧" },
];

function CyclePanel() {
  const on = !!state.prefs.value.cycleTracking;
  if (!on) {
    return html`<div class="card flat body-panel body-cycle-off">
      <${Toggle} on=${false} onChange=${() => setPrefs({ cycleTracking: true })} label="🌙 Cycle notes"
        sub="Optional and private. Log period days and symptoms; stays on this phone." />
    </div>`;
  }
  const today = dateKey();
  const cyc = state.healthLogs.value.filter((l) => l.type === "cycle" && l.value);
  const has = (k, name) => cyc.some((l) => l.date === k && l.name === name);
  const periodDays = new Set(cyc.filter((l) => l.name === "period").map((l) => l.date));
  const periodToday = periodDays.has(today);
  let dayN = 0;
  for (let d = new Date(); periodDays.has(dateKey(d)); d = addDays(d, -1)) dayN++;
  const starts = [...periodDays].sort().filter((k) => !periodDays.has(dateKey(addDays(parseKey(k), -1))));
  const gaps = starts.slice(1).map((k, i) => Math.round((parseKey(k) - parseKey(starts[i])) / 86400000)).filter((g) => g >= 18 && g <= 45);
  const avgLen = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
  const lastStart = starts[starts.length - 1];
  const nextGuess = lastStart && avgLen ? addDays(parseKey(lastStart), avgLen) : null;
  const strip = lastNDays(28);
  const health = getDay().health;

  async function toggle(name) {
    const mine = state.healthLogs.value.filter((l) => l.type === "cycle" && l.date === today && l.name === name);
    tap();
    if (mine.length) { for (const l of mine) await remove("healthLogs", l.id); return; }
    await upsert("healthLogs", { id: `cycle:${today}:${name}`, date: today, type: "cycle", name, value: true });
  }

  return html`<div class="card tone-blush body-panel">
    <div class="card-head"><p class="card-kicker">${icon("heart", 15)} Cycle · private</p>
      <button class="link small muted" onClick=${() => setPrefs({ cycleTracking: false })}>Hide</button></div>
    <div class="row-flex between">
      <div>
        <p class="body-mid">${periodToday ? `Day ${dayN} of your period` : "Not a period day"}</p>
        <p class="xs muted">${lastStart ? `Last started ${fmtDate(parseKey(lastStart), { day: "numeric", month: "short" })}` : "Nothing logged yet"}${avgLen ? ` · about ${avgLen}-day cycle` : ""}${nextGuess && !periodToday ? ` · next maybe around ${fmtDate(nextGuess, { day: "numeric", month: "short" })}` : ""}</p>
      </div>
      <button class=${"btn sm " + (periodToday ? "blush" : "ghost")} onClick=${() => toggle("period")} aria-pressed=${periodToday}>
        ${periodToday ? "🩸 Period today" : "Log period"}</button>
    </div>
    <div class="body-cycle-strip" aria-label="Last 28 days">${strip.map((k) => html`<i key=${k} class=${(periodDays.has(k) ? "on " : "") + (k === today ? "today" : "")} title=${fmtDate(parseKey(k))}></i>`)}</div>
    <div class="field"><span class="field-label">How's your body today?</span>
      <div class="chip-wrap">${SYMPTOMS.map((s) => html`<${Chip} key=${s.id} cls="sm" active=${has(today, s.id)} onClick=${() => toggle(s.id)}>${s.emoji} ${s.label}</${Chip}>`)}</div></div>
    ${periodToday && html`<div class="body-note-box tone-lavender">
      <p class="small"><strong>Period mode.</strong> Softer movement, warm food, and a lighter plan are all allowed. Nothing to push through.</p>
      <div class="chip-wrap">
        <button class="btn sm ghost" onClick=${() => go("move")}>Gentle movement</button>
        <button class="btn sm ghost" onClick=${() => go("reset/period")}>Period comfort</button>
        ${health !== "period" && html`<button class="btn sm lav" onClick=${async () => { await updateDay({ health: "period" }); toast("Today is set to period mode", { icon: "🩸" }); }}>Make today a period day</button>`}
      </div>
    </div>`}
  </div>`;
}
