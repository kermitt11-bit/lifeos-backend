// Settings — preferences, targets, food rules, reminders, integrations, data.
// "Whichever gives me no work": every change saves the moment you make it, and
// each integration is either copy-paste or one iOS Shortcut, explained simply.
// Deep link to a section: #/me/settings?section=apps (you|targets|move|food|reminders|apps|data)

import { html, useState, useEffect, useRef } from "../lib/ui.js";
import { state, setPrefs, upsert, upsertMany, getDay, exportJSON, importJSON, eraseAll, COLLECTIONS } from "../lib/store.js";
import { SubHeader, Seg, Chip, Toggle, Stepper, Sheet } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { toast } from "../lib/toast.js";
import { award } from "../lib/bloom.js";
import { copyText, resetAiProbe, aiAvailable } from "../lib/ai.js";
import { go } from "../lib/router.js";
import { DAY_TYPES, dateKey, parseKey, diffDays, fmtDate, fmtMl, fmtSteps, fmtHours } from "../lib/utils.js";
import { EQUIPMENT, MEAL_SLOTS, profileText, slotFor } from "../lib/profile.js";

const VERSION = "3.0";

/* ───────────── tolerant parsers (exported for testing) ───────────── */

const num = (s) => Number(String(s).replace(/,/g, ""));
const pad = (n) => String(n).padStart(2, "0");
const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const iso = (y, mo, d) => (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${pad(mo)}-${pad(d)}` : null);
const monthOf = (w) => MONTHS.indexOf(String(w).slice(0, 3).toLowerCase()) + 1;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** A date in pasted text: 2026-12-01 · 01/12/2026 (UK order) · 1 Dec 2026 · Dec 1, 2026. */
export function findDate(text) {
  const t = String(text || "");
  let m = t.match(/\b(20\d\d)-(\d\d)-(\d\d)\b/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = t.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d\d|\d\d)\b/);
  if (m) return iso(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?,?\s+(20\d\d)\b/i);
  if (m && monthOf(m[2])) return iso(+m[3], monthOf(m[2]), +m[1]);
  m = t.match(/\b([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)\b/i);
  if (m && monthOf(m[1])) return iso(+m[3], monthOf(m[1]), +m[2]);
  return null;
}

const KCAL_RE = [/(\d[\d,]*(?:\.\d+)?)[ \t]*(?:kcal|kcals|cals?|calories|kilocalories)\b/i, /(?:calories|kcal|cals?|burn(?:ed|t)?|energy)[ \t]*[:=\-]?[ \t]*(\d[\d,]*(?:\.\d+)?)/i];
const STAT_LINE = /(\bk?cals?\b|kcal|calorie|\bmins?\b|minutes?|duration|\btime\b|completed?|well done|great job|congrat|amazing|justfit|share|download|streak|\bbpm\b|heart rate|you did it|keep it up|^\d+$)/i;
const WORKOUT_WORD = /(pilates|yoga|hiit|walk|workout|abs|glute|booty|stretch|cardio|dance|sculpt|strength|full[- ]body|core|arms?|legs?|chair|wall|somatic|lazy|toning|fat|cardio|barre|tabata|mobility|session|challenge)/i;

/** JustFit (or any workout) summary → {name, minutes, kcal, exercises, date}. Tolerates typed text too. */
export function parseJustFit(text, today = dateKey()) {
  const t = String(text || "").replace(/\r/g, "").replace(EMOJI, " ");
  if (!t.trim()) return null;
  let minutes = 0;
  let m = t.match(/(?:duration|time|workout time|total)[ \t]*[:\-]?[ \t]*(\d{1,2}):(\d{2})(?::(\d{2}))?/i) || t.match(/\b(\d{1,2}):(\d{2}):(\d{2})\b/);
  if (m) minutes = m[3] !== undefined ? +m[1] * 60 + +m[2] + +m[3] / 60 : +m[1] + +m[2] / 60;
  if (!minutes && (m = t.match(/(\d+)[ \t]*h(?:ours?|rs?)?[ \t]*(\d+)[ \t]*m(?:in(?:ute)?s?)?\b/i))) minutes = +m[1] * 60 + +m[2];
  if (!minutes && (m = t.match(/(\d+(?:\.\d+)?)[ \t]*(?:mins?|minutes?|m)\b/i))) minutes = +m[1];
  if (!minutes && (m = t.match(/(?:duration|time)[ \t]*[:\-]?[ \t]*(\d+(?:\.\d+)?)/i))) minutes = +m[1];
  let kcal = null;
  for (const re of KCAL_RE) { const k = t.match(re); if (k) { kcal = Math.round(num(k[1])); break; } }

  const exercises = [];
  const lines = t.split("\n").map((l) => l.replace(/^[\s\-•*·>]+/, "").trim()).filter(Boolean);
  const titleCands = [];
  for (const l of lines) {
    const ex = l.match(/^([A-Za-z][A-Za-z '’\-()]{2,40}?)\s*(?:[x×]\s*(\d+)\b|[:\-]?\s*(\d+)\s*(reps|x|s|sec|secs|seconds)\b)/i);
    if (ex && !STAT_LINE.test(ex[1]) && !/^(day|week|level|round|set)\b/i.test(ex[1])) {
      exercises.push({ name: cap(ex[1].trim()), reps: ex[2] ? `×${ex[2]}` : /^r|^x/i.test(ex[4]) ? `×${ex[3]}` : `${ex[3]}s` });
      continue;
    }
    if (/[a-z]{3}/i.test(l)) titleCands.push(l);
  }
  let name = titleCands.find((l) => WORKOUT_WORD.test(l) && !/(complete|well done|great job|you did|congrat)/i.test(l)) || titleCands.find((l) => !STAT_LINE.test(l)) || "";
  name = name.replace(/^(workout|session|class|title|program(?:me)?)\s*[:\-]\s*/i, "")
    .replace(/\d+(?:\.\d+)?\s*(?:k?cals?|kcal|calories|mins?|minutes?)\b/gi, " ")
    .replace(/\b(?:i (?:just )?(?:did|finished)|just finished|finished|completed?)\b:?/gi, " ")
    .replace(/[|·•,;:]+\s*$/, "").replace(/^\s*[|·•,;:\-]+/, "").replace(/\s{2,}/g, " ").trim();
  if (!minutes && !kcal && !name) return null;
  return { name: name ? cap(name).slice(0, 60) : "JustFit session", minutes: Math.round(minutes), kcal, exercises: exercises.slice(0, 15), date: findDate(t) || today };
}

const SLOT_HEADS = [
  [/^(breakfast|brekkie)\b/i, "breakfast"],
  [/^(morning snacks?|mid[- ]?morning(?: snacks?)?|am snacks?|snacks? ?1|elevenses)\b/i, "morning"],
  [/^(lunch)\b/i, "lunch"],
  [/^(afternoon snacks?|pm snacks?|snacks? ?2)\b/i, "afternoon"],
  [/^(dinner|supper|evening meal)\b/i, "dinner"],
  [/^(evening snacks?|late snacks?|snack ?box|treats?|desserts?)\b/i, "snackbox"],
  [/^(snacks?)\b/i, "snack"],
];
const TREAT = /(chocolate|crisps|biscuit|cookie|sweets|cake|ice cream|brownie|doughnut|donut|haribo|candy|dessert|pudding|muffin|pastry|croissant|flapjack|kitkat|maltesers|buttons|popcorn)/i;
const SKIP_FOOD = /\b(totals?|daily|summary|budget|goals?|remaining|net|exercise|burned|water|weight|nutrients?|macros?|rdi|target|mynetdiary|food log|diary|calories? (?:in|out|left))\b|^(protein|carbs?|fat|fibre|fiber|sugars?|sodium|salt)\b/i;
const UNIT_ONLY = /^[\s\d.,:;()\-–—|·•/]*(?:(?:k?cals?|kcal|calories|g|grams?|protein|carbs?|fat|total|items?)[\s\d.,:;()\-–—|·•/]*)*$/i;
const PORTION_WORD = /\d|½|¼|¾|\b(cups?|slices?|pieces?|tbsp|tsp|servings?|portions?|medium|small|large|handful|bowls?|pots?|bars?|packs?|cans?|mugs?|glass(?:es)?|fillets?|scoops?)\b/i;

function slotHeader(line) {
  for (const [re, slot] of SLOT_HEADS) {
    const m = line.match(re);
    if (m && UNIT_ONLY.test(line.slice(m[0].length))) return slot;
  }
  return null;
}

/** One food line → {name, portion, kcal, protein}. Handles "Oats, 40 g 150 cal", tab columns, "P 12g". */
export function parseFoodLine(line) {
  let s = String(line || "").replace(EMOJI, " ").replace(/^[\s\-•*·>]+/, "").trim();
  if (!/[a-z]{2}/i.test(s)) return null;
  let kcal = null, protein = null, m;
  if ((m = s.match(/(?:protein|prot)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*g?/i) || s.match(/(\d+(?:\.\d+)?)\s*g\s*(?:of\s+)?(?:protein|prot)\b/i) || s.match(/\bP\s*[:=]?\s*(\d+(?:\.\d+)?)\s*g\b/))) { protein = +m[1]; s = s.replace(m[0], "  "); }
  for (const re of KCAL_RE.slice(0, 1).concat([/(?:kcal|cals?|calories)\s*[:=]?\s*(\d[\d,]*(?:\.\d+)?)/i])) {
    if ((m = s.match(re))) { kcal = Math.round(num(m[1])); s = s.replace(m[0], "  "); break; }
  }
  s = s.replace(/\b(?:carbs?|fat|fibre|fiber|sugars?|sodium|salt)\s*[:=]?\s*\d+(?:\.\d+)?\s*(?:g|mg)?/gi, "  ")
    .replace(/\d+(?:\.\d+)?\s*(?:g|mg)\s*(?:carbs?|fat|fibre|fiber|sugars?)\b/gi, "  ");
  const cols = s.split(/\t|\s{2,}|\s\|\s/).map((c) => c.trim()).filter(Boolean);
  let name = cols[0] || "", portion = "";
  if (kcal === null) { const bare = cols.slice(1).find((c) => /^\d[\d,]*(?:\.\d+)?$/.test(c)); if (bare) kcal = Math.round(num(bare)); }
  const comma = name.match(/^(.*),\s*([^,]+)$/);
  const portionCol = cols.slice(1).find((c) => PORTION_WORD.test(c) && /[a-z½¼¾]/i.test(c));
  if (comma && PORTION_WORD.test(comma[2])) { name = comma[1]; portion = comma[2]; }
  else if (portionCol) portion = portionCol;
  else if ((m = name.match(/^(.*?[a-z].*?)\s+((?:\d+(?:[.,/]\d+)?|½|¼|¾)\s*[a-z]*(?:\s+[a-z]+){0,2})$/i))) { name = m[1]; portion = m[2]; }
  name = name.replace(/[,;:–\-|·]+\s*$/, "").replace(/\s+/g, " ").trim();
  portion = portion.replace(/[,;:–\-|·]+\s*$/, "").replace(/\s+/g, " ").trim();
  if (name.length < 2 || !/[a-z]{2}/i.test(name)) return null;
  return { name: cap(name).slice(0, 60), portion, kcal, protein };
}

/** MyNetDiary day (or meal) summary → {date, meals:[{slot, items:[…], kcal, protein}]}. */
export function parseMyNetDiary(text, today = dateKey()) {
  const lines = String(text || "").replace(/\r/g, "").split("\n");
  const groups = new Map();
  let cur = null;
  for (const raw of lines) {
    const line = raw.replace(EMOJI, " ").replace(/^[\s\-•*·>#]+/, "").trim();
    if (!line) continue;
    const head = slotHeader(line);
    if (head) { cur = head; continue; }
    if (!cur || SKIP_FOOD.test(line)) continue;
    const item = parseFoodLine(line);
    if (!item) continue;
    const slot = cur === "snack" ? (TREAT.test(item.name) ? "snackbox" : "afternoon") : cur;
    if (!groups.has(slot)) groups.set(slot, []);
    groups.get(slot).push(item);
  }
  const sum = (items, k) => (items.some((i) => i[k] != null) ? Math.round(items.reduce((s, i) => s + (i[k] || 0), 0)) : null);
  const meals = MEAL_SLOTS.filter((s) => groups.has(s.id)).map((s) => {
    const items = groups.get(s.id);
    return { slot: s.id, items, kcal: sum(items, "kcal"), protein: sum(items, "protein") };
  });
  return { date: findDate(text) || today, meals };
}

/** Records for the mealLogs collection (stable ids: re-importing a day updates it). */
export function mealRecords(date, meals) {
  return meals.map((m) => {
    const at = parseKey(date);
    const [h, mi] = (slotFor(m.slot)?.time || "12:00").split(":").map(Number);
    at.setHours(h, mi, 0, 0);
    return {
      id: `mnd:${date}:${m.slot}`, date, slot: m.slot, status: "eaten", source: "mynetdiary",
      name: m.items.map((i) => i.name).join(" · ").slice(0, 120),
      portion: m.items.filter((i) => i.portion).map((i) => `${i.name} ${i.portion}`).join(" · "),
      kcal: m.kcal, protein: m.protein, items: m.items, at: at.toISOString(), note: "From MyNetDiary",
    };
  });
}

/* ───────────── little building blocks ───────────── */

const isStandalone = () => { try { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch { return false; } };
const agoLabel = (key) => { const d = diffDays(new Date(), parseKey(key)); return d <= 0 ? "today" : d === 1 ? "yesterday" : d < 7 ? fmtDate(parseKey(key), { weekday: "long" }) : fmtDate(parseKey(key)); };
const latest = (list) => list.reduce((m, x) => (x.date && (!m || x.date > m) ? x.date : m), null);

function Group({ id, title, hint, children }) {
  return html`<section class="settings-group" id=${"set-" + id}>
    <div class="section-head"><h2 class="section-title">${title}</h2>${hint && html`<span class="muted small">${hint}</span>`}</div>
    ${children}
  </section>`;
}
function Line({ label, sub, children, cls = "" }) {
  return html`<div class=${"settings-line " + cls}>
    <div class="settings-line-text"><span class="settings-line-label">${label}</span>${sub && html`<small class="muted">${sub}</small>`}</div>
    ${children && html`<div class="settings-line-ctrl">${children}</div>`}
  </div>`;
}
function CopyBox({ text, label = "Copy link" }) {
  return html`<div class="settings-code">
    <code>${text}</code>
    <button class="btn sm soft" onClick=${() => copyText(text)}>${icon("link", 15)} ${label}</button>
  </div>`;
}
const Steps = ({ items }) => html`<ol class="settings-steps">${items.map((s, i) => html`<li key=${i}>${s}</li>`)}</ol>`;

/* ───────────── you · targets · movement · food ───────────── */

const THEMES = [{ id: "system", label: "System", emoji: "📱" }, { id: "light", label: "Cream", emoji: "🌸" }, { id: "dark", label: "Cocoa", emoji: "🌙" }];
const WASH_DAYS = [["mon", "Mo"], ["tue", "Tu"], ["wed", "We"], ["thu", "Th"], ["fri", "Fr"], ["sat", "Sa"], ["sun", "Su"]];
const WASH_NAMES = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };

function YouGroup({ p }) {
  return html`<${Group} id="you" title="You">
    <div class="card settings-card">
      <label class="settings-name">
        <span class="field-label">What shall we call you?</span>
        <input value=${p.userName || ""} placeholder="Your name" autocomplete="given-name"
          onInput=${(e) => setPrefs({ userName: e.target.value.slice(0, 40) })} />
      </label>
      <div class="settings-block">
        <span class="field-label">Look</span>
        <${Seg} options=${THEMES} value=${p.themePref || "system"} onChange=${(v) => setPrefs({ themePref: v })} />
        <small class="muted">Cream for daytime, warm cocoa for night. System follows your iPhone.</small>
      </div>
      <div class="settings-block">
        <span class="field-label">A usual day for me is…</span>
        <div class="chip-wrap">${DAY_TYPES.map((d) => html`<${Chip} key=${d.id} active=${p.defaultDayType === d.id}
          onClick=${() => setPrefs({ defaultDayType: d.id })}>${d.emoji} ${d.label}</${Chip}>`)}</div>
      </div>
    </div>
  </${Group}>`;
}

function TargetsGroup({ p }) {
  const t = p.targets || {};
  const set = (k, v) => setPrefs({ targets: { ...t, [k]: v } });
  const glasses = Math.round((t.waterMl || 2000) / (t.glassMl || 250));
  return html`<${Group} id="targets" title="Gentle targets" hint="aims, not rules">
    <div class="card settings-card">
      <${Line} label="💧 Water" sub=${`${fmtMl(t.waterMl)} · about ${glasses} glasses`}>
        <${Stepper} value=${t.waterMl} min=${500} max=${4000} step=${250} unit=" ml" onChange=${(v) => set("waterMl", v)} /></${Line}>
      <${Line} label="🥛 My glass" sub="One tap on Home adds this much">
        <${Stepper} value=${t.glassMl} min=${100} max=${750} step=${50} unit=" ml" onChange=${(v) => set("glassMl", v)} /></${Line}>
      <${Line} label="🌙 Sleep" sub=${fmtHours(t.sleepH) + " a night"}>
        <${Stepper} value=${t.sleepH} min=${5} max=${11} step=${0.5} unit="h" onChange=${(v) => set("sleepH", v)} /></${Line}>
      <${Line} label="👟 Steps" sub="A walk counts. Every walk counts.">
        <${Stepper} value=${t.steps} min=${2000} max=${20000} step=${500} onChange=${(v) => set("steps", v)} /></${Line}>
    </div>
  </${Group}>`;
}

function MoveGroup({ p }) {
  const eq = p.equipment || [];
  const toggle = (id) => setPrefs({ equipment: eq.includes(id) ? eq.filter((x) => x !== id) : [...eq, id] });
  return html`<${Group} id="move" title="Movement">
    <div class="card settings-card">
      <div class="settings-block">
        <span class="field-label">What I can use</span>
        <div class="chip-wrap">${EQUIPMENT.map((e) => html`<${Chip} key=${e.id} tone="sage" active=${eq.includes(e.id)}
          onClick=${() => toggle(e.id)}>${e.emoji} ${e.label}</${Chip}>`)}</div>
        <small class="muted">Workouts only suggest what you've ticked.</small>
      </div>
      <div class="settings-block">
        <span class="field-label">Curly-hair wash day</span>
        <div class="settings-days" role="radiogroup" aria-label="Wash day">
          ${WASH_DAYS.map(([id, short]) => html`<button key=${id} role="radio" aria-checked=${p.washDay === id} aria-label=${WASH_NAMES[id]}
            class=${p.washDay === id ? "on" : ""} onClick=${() => setPrefs({ washDay: id })}>${short}</button>`)}
        </div>
        <small class="muted">Sweaty sessions get planned near ${WASH_NAMES[p.washDay] || "wash day"}, so your curls get a rest.</small>
      </div>
    </div>
  </${Group}>`;
}

const MY_RULES = [
  ["🚫", "No eggs, ever", "Including mayo, aioli, meringue and egg wash."],
  ["🍫", "Treats live in the Snack Box", "Planned, portioned, guilt-free. Never a “cheat”."],
  ["⚖️", "Portions are always explicit", "150 g chicken · ¾ cup rice. Never “some”."],
  ["⏰", "Eat every 3–4 hours", "No skipping, no “making up for” anything."],
  ["🧺", "Use what I have", "Missing an ingredient? The closest meal, plus what's missing."],
  ["🥄", "Short, real steps", "One to four steps. No cheffy techniques."],
  ["🏡", "Family kitchen", "Onion & garlic powder only, no alcohol, serves four."],
];

function FoodGroup({ p }) {
  return html`<${Group} id="food" title="Food">
    <div class="card settings-card">
      <${Toggle} on=${p.showNumbers} onChange=${(v) => setPrefs({ showNumbers: v })}
        label="Show numbers (kcal & protein)"
        sub="Off by default — structure, not obsession. Turn on only if numbers feel neutral to you." />
    </div>
    <div class="card settings-card tone-sage">
      <p class="card-kicker">${icon("leaf", 14)} My food rules</p>
      <ul class="settings-rules">
        ${MY_RULES.map(([e, t, s]) => html`<li key=${t}><span class="settings-rule-emoji">${e}</span><span><strong>${t}</strong><small class="muted">${s}</small></span></li>`)}
      </ul>
      <p class="muted xs">Baked into every suggestion and every ChatGPT / Claude prompt.</p>
    </div>
  </${Group}>`;
}

/* ───────────── reminders ───────────── */

function RemindersGroup({ p }) {
  const supported = typeof Notification !== "undefined";
  const [perm, setPerm] = useState(supported ? Notification.permission : "unsupported");
  const installed = isStandalone();
  const hh = `${pad(p.reminderHour ?? 21)}:00`;
  async function ask() {
    if (!supported) { toast(installed ? "This phone can't show web notifications yet" : "Add Life Bloom to your Home Screen first 🌿"); return; }
    const r = await Notification.requestPermission();
    setPerm(r);
    if (r === "granted") { await setPrefs({ reminderEnabled: true }); toast("Gentle nudges are on 🌙"); }
    else toast("No problem — nudges stay inside the app");
  }
  async function test() {
    try {
      const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      const opts = { body: "This is what a gentle nudge looks like 🌸", icon: "/icons/icon-192.png" };
      if (reg) await reg.showNotification("Life Bloom", opts); else new Notification("Life Bloom", opts);
    } catch { toast("Couldn't show a test nudge here"); }
  }
  const permLabel = { granted: ["Allowed", "sage"], denied: ["Blocked in Settings", "blush"], default: ["Not asked yet", ""], unsupported: [installed ? "Not supported" : "Needs Home Screen", "butter"] }[perm] || ["", ""];
  return html`<${Group} id="reminders" title="Reminders">
    <div class="card settings-card">
      <${Toggle} on=${p.reminderEnabled} onChange=${(v) => setPrefs({ reminderEnabled: v })}
        label="Evening wind-down nudge" sub="A soft reminder to check in, sync and plan tomorrow." />
      ${p.reminderEnabled && html`<${Line} label="At">
        <select class="settings-select" value=${p.reminderHour ?? 21} onChange=${(e) => setPrefs({ reminderHour: Number(e.target.value) })}>
          ${Array.from({ length: 18 }, (_, i) => i + 6).map((h) => html`<option key=${h} value=${h}>${pad(h)}:00</option>`)}
        </select></${Line}>`}
      <${Line} label="Phone notifications" sub=${html`<span class=${"tag " + permLabel[1]}>${permLabel[0]}</span>`}>
        ${perm === "granted" ? html`<button class="btn sm ghost" onClick=${test}>Test</button>`
          : html`<button class="btn sm soft" onClick=${ask} disabled=${perm === "denied"}>Allow</button>`}
      </${Line}>
      <div class="settings-note">
        <p><strong>The honest bit:</strong> on iPhone, notifications only work once Life Bloom is on your Home Screen
          (Share ${icon("share", 13)} → Add to Home Screen) and opened from there.${installed ? " ✓ You've done that." : ""}</p>
        <p>There's no server sending pushes, so your ${hh} reminder appears as a gentle nudge when you open the app.
          Want a real buzz? Set the Apple Health Shortcut below to run at ${hh} — it syncs and opens Life Bloom for you.</p>
      </div>
    </div>
  </${Group}>`;
}

/* ───────────── integrations ───────────── */

const JUSTFIT_SAMPLE = `🎉 Workout Completed!
Wall Pilates Challenge · Day 5
Duration 25:30
Calories 156 kcal
Glute bridge x 12
Leg circles 20 reps
Plank 30s
Great job, keep it up! 💪`;

const MND_SAMPLE = `MyNetDiary · Mon, Dec 1, 2026
Breakfast — 370 cal
Porridge oats, 40 g – 150 cal, protein 5 g
Semi-skimmed milk, 200 ml – 94 cal, protein 7 g
Banana, 1 medium – 105 cal
Lunch — 528 cal
Chicken breast, grilled, 150 g – 248 cal, protein 46 g
Basmati rice, cooked, ¾ cup – 160 cal
Greek yoghurt 0% fat, 150 g – 85 cal, protein 15 g
Dinner — 600 cal
Turkey mince chilli, 1 bowl – 420 cal, protein 34 g
Wholemeal wrap, 1 wrap – 180 cal
Snacks — 205 cal
Apple, 1 medium – 95 cal
Dark chocolate, 2 squares – 110 cal
Daily total: 1,703 cal · Protein 107 g`;

function AppleHealth() {
  const link = `${location.origin}/#/import?steps=[Steps]&sleep=[Sleep]&water=[Water]`;
  function testLink() { location.hash = "#/import?steps=1234&sleep=7.5"; location.reload(); }
  return html`<div class="stack">
    <p class="muted small">Your iPhone already counts steps, sleep and water. One Shortcut sends them here every evening, all by itself.</p>
    <${Steps} items=${[
      html`Open the <b>Shortcuts</b> app → tap <b>+</b> → name it <b>Sync Life Bloom</b>.`,
      html`<b>Steps:</b> add <b>Find Health Samples</b> (Type <i>Steps</i>, Start Date <i>is today</i>), then <b>Calculate Statistics</b> → <i>Sum</i>. Tap the result → <b>Rename</b> → <i>Steps</i>.`,
      html`<b>Water</b> (optional): same again with Type <i>Dietary Water</i>, unit <i>mL</i> → Sum → rename <i>Water</i>.`,
      html`<b>Sleep</b> (optional): Find Health Samples (Type <i>Sleep Analysis</i>, Start Date <i>is in the last 1 day</i>) → Calculate Statistics → <i>Sum</i> of hours → rename <i>Sleep</i>.`,
      html`Add a <b>URL</b> action and paste the link below. Tap each <i>[Steps]</i>, <i>[Sleep]</i>, <i>[Water]</i> and swap it for the matching variable (or delete the ones you skipped).`,
      html`Add <b>Open URLs</b>. Tap ▶︎ — Life Bloom opens and says “Synced ✨”.`,
    ]} />
    <${CopyBox} text=${link} label="Copy link template" />
    <div class="settings-tip">${icon("clock", 16)}<span><b>Make it automatic:</b> Shortcuts → <b>Automation</b> → <b>+</b> → <b>Time of Day</b> → 21:00, Daily → <b>Run Immediately</b> → pick <i>Sync Life Bloom</i>. Done forever.</span></div>
    <button class="btn sm ghost" onClick=${testLink}>${icon("spark", 15)} Test the link</button>
    <small class="faint">The test sets today to 1,234 steps and 7.5 h sleep — your real sync replaces it.</small>
  </div>`;
}

function JustFit() {
  const [text, setText] = useState("");
  const show = state.prefs.value.showNumbers;
  const w = text.trim() ? parseJustFit(text) : null;
  const shortcut = `${location.origin}/#/import?workout=JustFit&minutes=[Minutes]&kcal=[Calories]&source=justfit`;
  async function save() {
    if (!w) return;
    const id = `justfit:${w.date}:${w.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}:${w.minutes}`;
    const dupe = state.workouts.value.some((x) => x.id === id);
    await upsert("workouts", { id, date: w.date, name: w.name, mode: "justfit", minutes: w.minutes, kcal: w.kcal, exercises: w.exercises, source: "justfit", done: true });
    await award("move", { label: "Moved with JustFit", dedupeKey: `move:${w.date}:${id}`, silent: dupe });
    if (dupe) toast("Already saved — updated it ✨");
    setText("");
  }
  return html`<div class="stack">
    <p class="muted small">After a session, copy the summary from JustFit and paste it here. No text to copy? Screenshot it, open the photo, press and hold the words (Live Text) → <b>Select All</b> → <b>Copy</b>. Or just type “30 min wall pilates”.</p>
    <textarea rows="4" placeholder="Paste your JustFit summary…" value=${text} onInput=${(e) => setText(e.target.value)}></textarea>
    ${!text && html`<button class="link small settings-sample" onClick=${() => setText(JUSTFIT_SAMPLE)}>Try an example</button>`}
    ${text.trim() && !w && html`<p class="muted small">Hmm, I can't see minutes or a workout name in that yet.</p>`}
    ${w && html`<div class="settings-preview">
      <div class="row-flex between"><strong class="serif">${w.name}</strong><span class="tag sage">${agoLabel(w.date)}</span></div>
      <div class="chip-wrap">
        ${w.minutes > 0 && html`<span class="tag">${icon("timer", 13)} ${w.minutes} min</span>`}
        ${show && w.kcal && html`<span class="tag peach">${w.kcal} kcal</span>`}
        ${w.exercises.length > 0 && html`<span class="tag lav">${w.exercises.length} moves</span>`}
      </div>
      ${w.exercises.length > 0 && html`<p class="muted xs">${w.exercises.map((e) => `${e.name} ${e.reps}`).join(" · ")}</p>`}
      <button class="btn sm sage" onClick=${save}>Save workout ✨</button>
    </div>`}
    <details class="settings-more">
      <summary>Log it with one tap instead</summary>
      <${Steps} items=${[
        html`In Shortcuts make a new shortcut <b>JustFit done</b>: add <b>Ask for Input</b> (Number, “How many minutes?”) → rename <i>Minutes</i>. Optional: another for <i>Calories</i>.`,
        html`Add <b>URL</b> with the link below (swap <i>[Minutes]</i> / <i>[Calories]</i> for the variables), then <b>Open URLs</b>.`,
        html`Automation → <b>App</b> → JustFit → <b>Is Closed</b> → Run Immediately → <i>JustFit done</i>. Close JustFit, type the minutes, done.`,
      ]} />
      <${CopyBox} text=${shortcut} />
    </details>
  </div>`;
}

function MyNetDiary() {
  const [text, setText] = useState("");
  const [slots, setSlots] = useState({});
  const show = state.prefs.value.showNumbers;
  const parsed = text.trim() ? parseMyNetDiary(text) : null;
  const [date, setDate] = useState("");
  const day = date || parsed?.date || dateKey();
  const meals = (parsed?.meals || []).map((m) => ({ ...m, slot: slots[m.slot] || m.slot }));
  function change(t) { setText(t); setSlots({}); setDate(""); }
  async function save() {
    // two parsed groups remapped onto one slot → merge them
    const merged = [];
    for (const m of meals) {
      const ex = merged.find((x) => x.slot === m.slot);
      if (ex) { ex.items = [...ex.items, ...m.items]; ex.kcal = (ex.kcal ?? 0) + (m.kcal ?? 0) || null; ex.protein = (ex.protein ?? 0) + (m.protein ?? 0) || null; }
      else merged.push({ ...m });
    }
    await upsertMany("mealLogs", mealRecords(day, merged));
    await award("meal", { label: "Meals synced from MyNetDiary", dedupeKey: `mynetdiary:${day}` });
    toast(`Saved ${merged.length} ${merged.length === 1 ? "meal" : "meals"} for ${agoLabel(day)} 🍓`);
    change("");
  }
  return html`<div class="stack">
    <p class="muted small">In MyNetDiary, open the day and use <b>Share</b> (or copy the food list — Live Text on a screenshot works too). Paste it here and each meal lands in the right slot.</p>
    <textarea rows="5" placeholder="Paste your MyNetDiary day…" value=${text} onInput=${(e) => change(e.target.value)}></textarea>
    ${!text && html`<button class="link small settings-sample" onClick=${() => change(MND_SAMPLE)}>Try an example</button>`}
    ${parsed && !meals.length && html`<p class="muted small">I couldn't find Breakfast / Lunch / Dinner / Snacks headings in that. Paste the whole day, headings included.</p>`}
    ${meals.length > 0 && html`<div class="settings-preview">
      <div class="row-flex between"><strong class="serif">Preview</strong>
        <input type="date" class="settings-date" value=${day} max=${dateKey()} onInput=${(e) => setDate(e.target.value)} aria-label="Day" /></div>
      ${meals.map((m, i) => html`<div class="settings-meal" key=${i}>
        <select class="settings-select sm" value=${m.slot} aria-label="Meal slot"
          onChange=${(e) => setSlots({ ...slots, [parsed.meals[i].slot]: e.target.value })}>
          ${MEAL_SLOTS.map((s) => html`<option key=${s.id} value=${s.id}>${s.emoji} ${s.label}</option>`)}
        </select>
        <ul>${m.items.map((it, j) => html`<li key=${j}><span>${it.name}${it.portion && html` <span class="muted">· ${it.portion}</span>`}</span>
          ${show && it.kcal != null && html`<span class="faint xs">${it.kcal} kcal${it.protein != null ? ` · ${it.protein} g P` : ""}</span>`}</li>`)}</ul>
      </div>`)}
      <button class="btn sm sage" onClick=${save}>Save ${meals.length} ${meals.length === 1 ? "meal" : "meals"} ✨</button>
    </div>`}
  </div>`;
}

function AiApps({ p }) {
  const profile = profileText(p.userName);
  return html`<div class="stack">
    <p class="muted small">Every <b>ChatGPT</b> and <b>Claude</b> button in Life Bloom opens your own app with a ready-written prompt: your food rules, today's mood and energy, and the question. Nothing to connect, no keys.</p>
    <p class="small"><b>Make ChatGPT know you everywhere</b> (one-off, 1 minute):</p>
    <${Steps} items=${[
      html`Tap <b>Copy my profile</b> below.`,
      html`ChatGPT → your name → <b>Personalisation</b> → <b>Custom instructions</b> → paste into “What should ChatGPT know about you?”.`,
      html`Claude → <b>Settings</b> → <b>Profile</b> → paste into “personal preferences”.`,
    ]} />
    <div class="row-flex wrap">
      <button class="btn sm soft" onClick=${() => copyText(profile)}>${icon("me", 15)} Copy my profile</button>
      <button class="btn sm ghost" onClick=${() => go("ask")}>${icon("spark", 15)} Try it in Ask</button>
    </div>
  </div>`;
}

function Coach({ p, status, recheck }) {
  return html`<div class="stack">
    <p class="muted small">Optional. With it on, an <b>Ask coach</b> button answers right inside the app (Claude). Everything works without it.</p>
    <${Toggle} on=${p.aiEnabled !== false} onChange=${(v) => { setPrefs({ aiEnabled: v }); resetAiProbe(); }}
      label="Use the in-app coach when it's on" sub=${status === "on" ? "Switched on and ready 🌿" : status === "checking" ? "Checking…" : "Not set up on Vercel yet"} />
    ${status !== "on" && html`<${Steps} items=${[
      html`Get a key at <b>console.anthropic.com</b> → API keys (it uses your Anthropic credit — pennies per question).`,
      html`<b>Vercel</b> → your project → <b>Settings</b> → <b>Environment Variables</b> → add <code>ANTHROPIC_API_KEY</code> with the key → Save.`,
      html`<b>Deployments</b> → ⋯ on the latest → <b>Redeploy</b>.`,
      html`Come back here and tap <b>Check again</b>.`,
    ]} />`}
    <button class="btn sm ghost" onClick=${recheck}>${icon("swap", 15)} Check again</button>
  </div>`;
}

function Integration({ id, open, onToggle, emoji, tone, title, sub, tag, children }) {
  const on = open === id;
  return html`<div class=${"settings-int " + (on ? "open" : "")}>
    <button class="settings-int-head" aria-expanded=${on} onClick=${() => onToggle(on ? null : id)}>
      <span class=${"row-ico tone-" + tone}>${emoji}</span>
      <span class="row-text"><span class="row-title">${title}</span><span class="row-sub">${sub}</span></span>
      ${tag}
      <span class="settings-chev">${icon("chev", 18)}</span>
    </button>
    ${on && html`<div class="settings-int-body">${children}</div>`}
  </div>`;
}

function IntegrationsGroup({ p }) {
  const [open, setOpen] = useState(null);
  const [coach, setCoach] = useState("checking");
  async function recheck() {
    setCoach("checking");
    resetAiProbe();
    setCoach((await aiAvailable()) ? "on" : "off");
  }
  useEffect(() => { recheck(); }, [p.aiEnabled]);
  const day = getDay();
  const jf = latest(state.workouts.value.filter((w) => w.source === "justfit"));
  const mnd = latest(state.mealLogs.value.filter((m) => m.source === "mynetdiary"));
  const tag = (text, tone = "") => html`<span class=${"tag " + tone}>${text}</span>`;
  const healthBits = [day.steps && `${fmtSteps(day.steps)} steps`, day.sleepH && fmtHours(day.sleepH), day.waterMl && fmtMl(day.waterMl)].filter(Boolean);
  const props = { open, onToggle: setOpen };
  return html`<${Group} id="apps" title="Your apps" hint="no accounts, no keys">
    <div class="settings-ints">
      <${Integration} ...${props} id="health" emoji="❤️" tone="blush" title="Apple Health"
        sub=${healthBits.length ? `Today: ${healthBits.join(" · ")}` : "Steps, sleep & water via one Shortcut"}
        tag=${healthBits.length ? tag("Synced", "sage") : tag("Set up once")}><${AppleHealth} /></${Integration}>
      <${Integration} ...${props} id="justfit" emoji="🧘🏽‍♀️" tone="lavender" title="JustFit"
        sub="Paste a finished session, or log it with one tap" tag=${jf ? tag(agoLabel(jf), "lav") : tag("Paste")}><${JustFit} /></${Integration}>
      <${Integration} ...${props} id="mynetdiary" emoji="🥗" tone="peach" title="MyNetDiary"
        sub="Paste a day — meals land in the right slots" tag=${mnd ? tag(agoLabel(mnd), "peach") : tag("Paste")}><${MyNetDiary} /></${Integration}>
      <${Integration} ...${props} id="ai" emoji="💬" tone="sky" title="ChatGPT & Claude"
        sub="Every AI button opens your app, prompt written" tag=${tag("Ready", "sky")}><${AiApps} p=${p} /></${Integration}>
      <${Integration} ...${props} id="coach" emoji="✨" tone="butter" title="In-app coach"
        sub="Optional answers right here (Claude)"
        tag=${coach === "on" ? tag("On", "sage") : coach === "checking" ? tag("…") : tag(p.aiEnabled === false ? "Off" : "Optional", "butter")}>
        <${Coach} p=${p} status=${coach} recheck=${recheck} /></${Integration}>
    </div>
  </${Group}>`;
}

/* ───────────── data + about ───────────── */

const COUNTS = [["mealLogs", "meals"], ["workouts", "workouts"], ["days", "days"], ["entries", "journal pages"], ["hobbyLogs", "hobby sessions"], ["xp", "bloom moments"]];

async function doExport() {
  const text = await exportJSON();
  const name = `life-bloom-${dateKey()}.json`;
  let shared = false;
  try {
    const file = new File([text], name, { type: "application/json" });
    if (navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Life Bloom backup" });
      shared = true;
    }
  } catch (e) { if (e && e.name === "AbortError") return; }
  if (!shared) {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  await setPrefs({ lastExportAt: new Date().toISOString() });
  toast("Backup saved 🌿");
}

function DataGroup({ p }) {
  const fileRef = useRef(null);
  const [erase, setErase] = useState(0);
  const [kept, setKept] = useState(null);
  useEffect(() => { navigator.storage?.persisted?.().then(setKept).catch(() => {}); }, []);
  const total = COLLECTIONS.reduce((s, c) => s + (state[c].value?.length || 0), 0);
  const since = p.lastExportAt ? diffDays(new Date(), new Date(p.lastExportAt)) : null;
  const installed = isStandalone();
  async function onFile(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not a backup");
      const n = await importJSON(text);
      toast(n ? `Restored ${n} things ✨` : "Nothing new in that file");
    } catch { toast("That file isn't a Life Bloom backup"); }
  }
  async function protect() {
    const ok = await navigator.storage?.persist?.().catch(() => false);
    setKept(!!ok);
    toast(ok ? "This phone will keep your data safe 🌿" : installed ? "Your phone decides — exporting now and then keeps you safe" : "Add Life Bloom to your Home Screen to protect it");
  }
  async function doErase() {
    await eraseAll();
    location.hash = "#/home";
    location.reload();
  }
  return html`<${Group} id="data" title="Your data">
    <div class="card settings-card">
      <p class="settings-data-total"><span class="serif">${total.toLocaleString("en-GB")}</span> things saved, only on this phone</p>
      <div class="chip-wrap">${COUNTS.filter(([c]) => state[c]?.value?.length).map(([c, l]) => html`<span class="tag" key=${c}>${state[c].value.length} ${l}</span>`)}</div>
      <div class="settings-note">
        <p>No account, no cloud: it lives in this phone's storage. ${since === null ? "Export a backup now and then — to Files or iCloud Drive." : `Last backup: ${since === 0 ? "today" : since === 1 ? "yesterday" : `${since} days ago`}.`}</p>
        ${!installed && html`<p>Tip: Safari can clear website data after a few weeks away. On your Home Screen, Life Bloom is kept safe.</p>`}
      </div>
      <div class="settings-data-actions">
        <button class="btn sm sage" onClick=${doExport}>${icon("share", 15)} Export backup</button>
        <button class="btn sm ghost" onClick=${() => fileRef.current && fileRef.current.click()}>${icon("plus", 15)} Import</button>
        ${kept === false && html`<button class="btn sm ghost" onClick=${protect}>${icon("heart", 15)} Protect</button>`}
      </div>
      <input ref=${fileRef} type="file" accept="application/json,.json" class="hidden" onChange=${onFile} aria-label="Import a backup file" />
      <button class="link small settings-erase" onClick=${() => setErase(1)}>Erase everything…</button>
    </div>
    ${erase > 0 && html`<${Sheet} title="Erase everything?" onClose=${() => setErase(0)}>
      ${erase === 1 ? html`
        <p>This deletes every meal, workout, journal page, plan and bloom moment on this phone. It can't be undone.</p>
        <button class="btn block ghost" onClick=${doExport}>${icon("share", 15)} Export a backup first</button>
        <button class="btn block danger" onClick=${() => setErase(2)}>Continue</button>`
      : html`
        <p class="serif settings-erase-last">Last check, ${p.userName || "lovely"}. Erase it all?</p>
        <button class="btn block danger" onClick=${doErase}>Yes, erase everything</button>
        <button class="btn block ghost" onClick=${() => setErase(0)}>Keep my data</button>`}
    </${Sheet}>`}
  </${Group}>`;
}

function About({ name }) {
  return html`<div class="settings-about">
    <div class="settings-about-mark">🌸</div>
    <p class="settings-about-title">Life Bloom <span class="muted">${VERSION}</span></p>
    <p class="muted small">Made for ${name || "you"}. A calm RPG, never a guilt simulator — plans bend, they don't break.</p>
    <p class="faint xs">Lives on this phone · works offline · no accounts</p>
  </div>`;
}

/* ───────────── the screen ───────────── */

const JUMPS = [["you", "You"], ["targets", "Targets"], ["move", "Movement"], ["food", "Food"], ["reminders", "Reminders"], ["apps", "Apps"], ["data", "Data"]];
const jump = (id) => { const el = document.getElementById("set-" + id); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };

export function SettingsView({ query = {} }) {
  const p = state.prefs.value;
  useEffect(() => { if (query.section) { const t = setTimeout(() => jump(query.section), 150); return () => clearTimeout(t); } }, [query.section]);
  return html`<section class="screen settings">
    <${SubHeader} title="Settings" italic="make it yours" backTo="me" />
    <div class="chip-row settings-jump">${JUMPS.map(([id, label]) => html`<${Chip} key=${id} cls="sm" onClick=${() => jump(id)}>${label}</${Chip}>`)}</div>
    <${YouGroup} p=${p} />
    <${TargetsGroup} p=${p} />
    <${MoveGroup} p=${p} />
    <${FoodGroup} p=${p} />
    <${RemindersGroup} p=${p} />
    <${IntegrationsGroup} p=${p} />
    <${DataGroup} p=${p} />
    <${About} name=${(p.userName || "").trim()} />
  </section>`;
}
