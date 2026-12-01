// Move — saving sessions. completeWorkout() for library workouts (guided or
// "mark done"), and the "Log something else" sheet: walk, class, JustFit paste,
// or anything custom. Every save → workouts collection + Bloom "move" XP (deduped).

import { html, useState, useMemo } from "./ui.js";
import { upsert, getDay } from "./store.js";
import { award } from "./bloom.js";
import { tap } from "./haptic.js";
import { Sheet, Seg, Field, Stepper, Chip } from "./components.js";
import { dateKey } from "./utils.js";
import { parseJustFit, MODES, modeFor } from "./move-data.js";

/** Save a library workout as done today (idempotent per workout per day). */
export async function completeWorkout(w, { minutes } = {}) {
  const date = dateKey();
  const rec = await upsert("workouts", {
    id: `app:${date}:${w.id}`, refId: w.id, date, name: w.name, mode: w.mode,
    energy: getDay().energy || w.energy, minutes: minutes || w.minutes,
    exercises: w.exercises.map((e) => ({ name: e.name, reps: e.dose })),
    kcal: null, source: "app", done: true,
  });
  await award("move", { dedupeKey: `move:${date}:${w.id}` });
  return rec;
}

/** Best guess at a mode from a session name ("Wall Pilates" → pilates). */
export function guessMode(name = "") {
  const n = name.toLowerCase();
  if (/pilates|wall|barre/.test(n)) return "pilates";
  if (/incline|treadmill|12.?3.?30/.test(n)) return "incline";
  if (/walk|hike|stroll/.test(n)) return "walk";
  if (/danc|zumba|cardio|aerobic/.test(n)) return "dance";
  if (/yoga|stretch|mobility|flex/.test(n)) return "mobility";
  if (/period|cramp/.test(n)) return "period";
  return "strength";
}

const KINDS = [
  { id: "walk", label: "Walk", emoji: "🚶🏽‍♀️" },
  { id: "class", label: "Class", emoji: "🧘🏽‍♀️" },
  { id: "justfit", label: "JustFit", emoji: "📱" },
  { id: "custom", label: "Other", emoji: "✨" },
];
const CLASS_MODES = ["pilates", "strength", "dance", "mobility", "incline", "walk"];

const JF_SAMPLE = `e.g.
Wall Pilates for Beginners
Duration 25:30 · 182 kcal
- Wall bridge 45s
- Wall sit 30s`;

export function LogSheet({ onClose, kind: initialKind = "walk" }) {
  const [kind, setKind] = useState(KINDS.some((k) => k.id === initialKind) ? initialKind : "walk");
  const [minutes, setMinutes] = useState(20);
  const [name, setName] = useState("");
  const [mode, setMode] = useState("pilates");
  const [text, setText] = useState("");
  const [jfName, setJfName] = useState(null);   // null = use what we parsed
  const [jfMin, setJfMin] = useState(null);
  const [saving, setSaving] = useState(false);
  const parsed = useMemo(() => (text.trim() ? parseJustFit(text) : null), [text]);

  const jf = parsed && {
    name: jfName ?? parsed.name,
    minutes: jfMin ?? parsed.minutes ?? 20,
  };
  const canSave = kind === "justfit" ? !!parsed : minutes > 0 && (kind !== "custom" || name.trim());

  async function save() {
    if (!canSave || saving) return;
    setSaving(true);
    const date = dateKey();
    let rec;
    if (kind === "justfit") {
      rec = { name: jf.name || "JustFit workout", minutes: jf.minutes, kcal: parsed.kcal ?? null,
        exercises: parsed.exercises, mode: guessMode(jf.name), source: "justfit" };
    } else if (kind === "walk") {
      rec = { name: name.trim() || "Walk", minutes, mode: "walk", exercises: [], source: "app" };
    } else if (kind === "class") {
      rec = { name: name.trim() || `${modeFor(mode).label} class`, minutes, mode, exercises: [], source: "app" };
    } else {
      rec = { name: name.trim(), minutes, mode, exercises: [], source: "app" };
    }
    await upsert("workouts", { ...rec, date, energy: getDay().energy || null, kind, done: true });
    await award("move", { dedupeKey: `move:${date}:log-${kind}` });
    setSaving(false);
    onClose && onClose(true);
  }

  const modeChips = (ids) => html`<div class="chip-wrap">${ids.map((id) => html`
    <${Chip} key=${id} active=${mode === id} onClick=${() => setMode(id)}>${MODES[id].emoji} ${MODES[id].label}</${Chip}>`)}</div>`;
  const minutesField = html`<${Field} label="How long?">
    <div class="move-log-min"><${Stepper} value=${minutes} onChange=${setMinutes} min=${5} max=${180} step=${5} unit=" min" />
      <span class="muted small">${minutes >= 30 ? "Lovely long one." : minutes >= 15 ? "That's a proper session." : "Short counts too."}</span></div>
  </${Field}>`;

  return html`<${Sheet} title="Log something else" onClose=${() => onClose && onClose(false)}
      actions=${html`<button class="link" disabled=${!canSave || saving} onClick=${save}>Save</button>`}>
    <${Seg} cls="move-log-kinds" options=${KINDS} value=${kind} onChange=${(k) => { tap(); setKind(k); }} />

    ${kind === "walk" && html`
      <p class="muted small">Walks count — every single one. 🌿</p>
      ${minutesField}
      <${Field} label="Where did you go? (optional)">
        <input value=${name} placeholder="Marshes loop, walk to work…" onInput=${(e) => setName(e.target.value)} />
      </${Field}>`}

    ${kind === "class" && html`
      <${Field} label="Which class?">
        <input value=${name} placeholder="Reformer Pilates, spin, Grow with Jo…" onInput=${(e) => setName(e.target.value)} />
      </${Field}>
      <${Field} label="Kind of class">${modeChips(CLASS_MODES)}</${Field}>
      ${minutesField}`}

    ${kind === "justfit" && html`
      <p class="muted small">In JustFit, open your finished session, tap <strong>Share</strong> → <strong>Copy</strong>, then paste it here. I'll pick out the name, time and moves.</p>
      <${Field} label="Paste your JustFit summary">
        <textarea class="move-jf-text" rows="6" value=${text} placeholder=${JF_SAMPLE}
          onInput=${(e) => { setText(e.target.value); setJfName(null); setJfMin(null); }}></textarea>
      </${Field}>
      ${parsed && html`<div class="move-jf-preview">
        <p class="card-kicker">📱 Found in your paste</p>
        <${Field} label="Session"><input value=${jf.name} onInput=${(e) => setJfName(e.target.value)} /></${Field}>
        <div class="move-jf-row">
          <${Field} label="Minutes"><${Stepper} value=${jf.minutes} onChange=${setJfMin} min=${1} max=${180} step=${1} /></${Field}>
          ${parsed.kcal ? html`<div class="move-jf-stat"><span class="field-label">Energy</span><strong>${parsed.kcal} kcal</strong></div>` : ""}
        </div>
        ${parsed.exercises.length ? html`<ul class="move-recent-ex">${parsed.exercises.slice(0, 8).map((e, i) =>
          html`<li key=${i}><span>${e.name}</span><span class="muted">${e.reps}</span></li>`)}
          ${parsed.exercises.length > 8 ? html`<li class="muted">+ ${parsed.exercises.length - 8} more</li>` : ""}</ul>`
          : html`<p class="muted small">No individual moves spotted — that's fine, the session still counts.</p>`}
      </div>`}`}

    ${kind === "custom" && html`
      <${Field} label="What did you do?">
        <input value=${name} placeholder="Swimming, netball, a long tidy…" onInput=${(e) => setName(e.target.value)} />
      </${Field}>
      <${Field} label="Closest to">${modeChips(["strength", "pilates", "walk", "dance", "mobility", "incline", "lazy-gym", "period"])}</${Field}>
      ${minutesField}`}

    <button class="btn sage lg block" disabled=${!canSave || saving} onClick=${save}>${saving ? "Saving…" : "Save & bloom 🌿"}</button>
  </${Sheet}>`;
}
