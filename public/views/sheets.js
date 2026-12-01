// Body & mind sheets: habit, journal, goal, mood, task.
// Each sheet is self-contained (it renders the shared bottom Sheet), so a view does:
//   ${open && html`<${HabitSheet} habit=${h} onClose=${() => setOpen(null)} />`}
// The legacy router `Sheet({ payload, onClose })` is kept for older call sites.
// Also exports small helpers shared by the habits / journal / goals views.

import { html, useState, useEffect } from "../lib/ui.js";
import { state, upsert, remove, updateDay } from "../lib/store.js";
import { Sheet as BaseSheet, Stepper, Scale, Toggle, Chip } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { award } from "../lib/bloom.js";
import { toast } from "../lib/toast.js";
import {
  MOODS, moodFor, PROMPTS, dailyPrompt, GOAL_AREAS, GOAL_TIMEFRAMES, HABIT_FREQUENCIES,
  TASK_CATEGORIES, PRIORITIES, uuid, dateKey, parseKey, addDays, startOfWeek, clamp,
} from "../lib/utils.js";

/* ───────────── shared helpers ───────────── */

/** Her palette, stored as hex on habits (v1 shape) and shown via tokens so night mode works. */
export const PALETTE = [
  { id: "sage", hex: "#4D6B56" }, { id: "sky", hex: "#6E93B5" }, { id: "lavender", hex: "#8A78BF" },
  { id: "blush", hex: "#C4837F" }, { id: "peach", hex: "#DD8F62" }, { id: "butter", hex: "#C9A44A" },
  { id: "rose", hex: "#B5626A" }, { id: "taupe", hex: "#A08B6E" },
];
// v1 (purple-era) colours → the nearest calm palette colour, so old habits fit in.
const LEGACY_COLOURS = {
  "#10b981": "sage", "#3b82f6": "sky", "#7c3aed": "lavender", "#f59e0b": "butter",
  "#ec4899": "blush", "#14b8a6": "sage", "#ef4444": "rose", "#22d3ee": "sky",
};
/** A CSS colour for a stored habit colour: palette → token (dark-mode aware), else the hex. */
export function habitColour(hex) {
  const h = String(hex || "").toLowerCase();
  const p = PALETTE.find((x) => x.hex.toLowerCase() === h);
  const id = p ? p.id : LEGACY_COLOURS[h];
  if (id === "taupe") return "var(--body-taupe)";
  if (id) return `var(--${id})`;
  return hex || "var(--sage)";
}

/** Goal area → palette tone. */
export const AREA_TONE = {
  health: "sage", career: "sky", relationships: "blush", finance: "butter", learning: "lavender",
  creative: "peach", mindfulness: "lavender", glow: "blush", home: "peach",
};

/** Milestones as [{id,text,done}], tolerating the v1 free-text string. */
export function milestonesOf(goal) {
  const m = goal?.milestones;
  if (Array.isArray(m)) {
    return m.filter((x) => x && String(x.text ?? x).trim())
      .map((x, i) => (typeof x === "string" ? { id: "m" + i, text: x, done: false } : { id: x.id || "m" + i, text: String(x.text), done: !!x.done }));
  }
  if (typeof m === "string" && m.trim()) {
    return m.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l, i) => {
      const done = /^([-*•]\s*)?(\[(x|✓)\]|✓|✔)/i.test(l);
      const text = l.replace(/^[-*•]\s*/, "").replace(/^\[( |x|✓)?\]\s*/i, "").replace(/^[✓✔]\s*/, "");
      return { id: "legacy-" + i, text, done };
    });
  }
  return [];
}
/** 0..1. With a milestone list (new format) progress follows the ticks; otherwise the manual value. */
export function goalProgress(goal) {
  if (goal?.completed) return 1;
  if (Array.isArray(goal?.milestones) && goal.milestones.length) {
    const ms = milestonesOf(goal);
    return ms.length ? ms.filter((x) => x.done).length / ms.length : 0;
  }
  return clamp(Number(goal?.progress) || 0, 0, 1);
}

/** Mood for a journal entry: MOODS id, or the nearest MOODS for a legacy 0–10 score. */
export function entryMood(e) {
  const m = moodFor(e?.mood || e?.moodId);
  if (m) return m;
  if (e?.moodScore === undefined || e?.moodScore === null || e?.moodScore === "") return null;
  const s = Number(e.moodScore);
  if (Number.isNaN(s)) return null;
  return moodFor(s >= 8 ? "radiant" : s >= 6 ? "calm" : s >= 5 ? "okay" : s >= 4 ? "foggy" : "low");
}

/** ISO timestamp for a local date key (now for today, midday otherwise, so dateKey() round-trips). */
export function isoForKey(key) {
  if (key === dateKey()) return new Date().toISOString();
  const d = parseKey(key); d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

/** Two-tap delete (no browser confirm dialogs). */
export function ConfirmButton({ label = "Delete", onConfirm }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return html`<button class="btn danger block" onClick=${() => (armed ? onConfirm() : setArmed(true))}>
    ${icon("trash", 16)} ${armed ? "Tap again to delete" : label}</button>`;
}

/** A label + controls group that is NOT a <label> (so taps don't jump to the first button). */
function Group({ label, hint, children }) {
  return html`<div class="field">
    <span class="field-label">${label}</span>${children}${hint && html`<small class="muted">${hint}</small>`}
  </div>`;
}
const SaveBtn = ({ onClick, disabled, label = "Save" }) =>
  html`<button class="btn sm sage" onClick=${onClick} disabled=${disabled}>${label}</button>`;

/* ───────────── HabitSheet ───────────── */

const HABIT_ICONS = ["💧", "☀️", "🕯", "🌿", "🎨", "🧘🏽‍♀️", "📚", "🚶🏽‍♀️", "🛏", "🍵", "🧴", "🦷",
  "💊", "📵", "✍️", "🎸", "🎧", "🪴", "🧹", "💌", "🥗", "🌙", "🫶", "✨"];
const HABIT_IDEAS = [
  { name: "Stretch for 5 minutes", icon: "🧘🏽‍♀️", color: "#8A78BF", description: "Loosen up before the day tightens." },
  { name: "Read 10 pages", icon: "📚", color: "#6E93B5", description: "A little story, every day." },
  { name: "Phone down by 11", icon: "📵", color: "#C4837F", description: "Protecting tomorrow's energy." },
  { name: "Evening skincare", icon: "🧴", color: "#DD8F62", description: "Two minutes of looking after me." },
  { name: "Walk outside", icon: "🚶🏽‍♀️", color: "#4D6B56", description: "Fresh air resets everything." },
  { name: "Lay out tomorrow", icon: "🌙", color: "#C9A44A", description: "Future me says thank you." },
];
const FREQ_TARGET = { daily: 7, weekdays: 5, weekends: 2, weekly: 1 };
const FREQ_MAX = { daily: 7, weekdays: 5, weekends: 2, weekly: 7 };
const FREQ_HINT = {
  daily: "Any day of the week. Set how many days feels realistic.",
  weekdays: "Monday to Friday. Weekends are free days.",
  weekends: "Saturday and Sunday only.",
  weekly: "Any days. Just a number of times each week.",
};

export function HabitSheet({ habit, onClose }) {
  const editing = !!habit?.id;
  const [name, setName] = useState(habit?.name ?? "");
  const [description, setDescription] = useState(habit?.description ?? "");
  const [ico, setIco] = useState(habit?.icon ?? "🌿");
  const [color, setColor] = useState(habit?.color ?? "#4D6B56");
  const [frequency, setFrequency] = useState(habit?.frequency ?? "daily");
  const [target, setTarget] = useState(clamp(Number(habit?.targetPerWeek) || 7, 1, 7));
  const valid = name.trim().length > 0;

  function pickFreq(f) {
    setFrequency(f);
    setTarget((t) => (editing ? Math.min(t, FREQ_MAX[f]) : FREQ_TARGET[f]));
  }
  function useIdea(i) { setName(i.name); setIco(i.icon); setColor(i.color); setDescription(i.description); }

  async function save() {
    if (!valid) return;
    await upsert("habits", {
      ...(habit || {}), id: habit?.id || uuid(), name: name.trim(), description: description.trim(),
      icon: ico, color, frequency, targetPerWeek: clamp(target, 1, FREQ_MAX[frequency]),
      createdAt: habit?.createdAt || new Date().toISOString(),
    });
    toast(editing ? "Habit updated" : "New habit planted", { icon: "🌱" });
    onClose();
  }
  async function del() {
    for (const l of state.habitLogs.value.filter((x) => x.habitId === habit.id)) await remove("habitLogs", l.id);
    await remove("habits", habit.id);
    toast("Habit removed");
    onClose();
  }

  return html`<${BaseSheet} title=${editing ? "Edit habit" : "New habit"} onClose=${onClose} tall
    actions=${html`<${SaveBtn} onClick=${save} disabled=${!valid} />`}>
    <div class="body-sheet-preview" style=${`--hc:${habitColour(color)}`}>
      <span class="body-bubble lg">${ico}</span>
      <div><p class="card-title">${name.trim() || "Your new habit"}</p>
        <p class="muted small">${description.trim() || "Small, kind, repeatable."}</p></div>
    </div>
    ${!editing && html`<${Group} label="Ideas to start from">
      <div class="chip-row">${HABIT_IDEAS.map((i) => html`<${Chip} key=${i.name} onClick=${() => useIdea(i)}>${i.icon} ${i.name}</${Chip}>`)}</div>
    </${Group}>`}
    <label class="field"><span class="field-label">Name</span>
      <input value=${name} onInput=${(e) => setName(e.target.value)} placeholder="e.g. Water before phone" /></label>
    <label class="field"><span class="field-label">Why it matters</span>
      <input value=${description} onInput=${(e) => setDescription(e.target.value)} placeholder="One line for future you" /></label>
    <${Group} label="Rhythm" hint=${FREQ_HINT[frequency]}>
      <div class="chip-wrap">${HABIT_FREQUENCIES.map((f) => html`
        <${Chip} key=${f.id} active=${frequency === f.id} onClick=${() => pickFreq(f.id)}>${f.label}</${Chip}>`)}</div>
    </${Group}>
    <div class="row-flex between body-sheet-line">
      <span><span class="field-label">Planned per week</span><br/><small class="muted">Streaks here forgive one off day a week.</small></span>
      <${Stepper} value=${target} min=${1} max=${FREQ_MAX[frequency]} onChange=${setTarget} unit="×" />
    </div>
    <${Group} label="Icon">
      <div class="body-emoji-grid">${HABIT_ICONS.map((i) => html`
        <button key=${i} class=${"body-emoji " + (ico === i ? "on" : "")} style=${`--hc:${habitColour(color)}`}
          onClick=${() => setIco(i)} aria-label=${"icon " + i}>${i}</button>`)}</div>
    </${Group}>
    <${Group} label="Colour">
      <div class="body-colours">${PALETTE.map((p) => html`
        <button key=${p.id} class=${"body-colour " + (color.toLowerCase() === p.hex.toLowerCase() ? "on" : "")}
          style=${`--hc:${habitColour(p.hex)}`} onClick=${() => setColor(p.hex)} aria-label=${p.id}></button>`)}</div>
    </${Group}>
    <button class="btn lg block sage" onClick=${save} disabled=${!valid}>${editing ? "Save changes" : "Plant this habit"}</button>
    ${editing && html`<${ConfirmButton} label="Delete habit" onConfirm=${del} />`}
  </${BaseSheet}>`;
}

/* ───────────── JournalSheet ───────────── */

const TAG_IDEAS = ["gratitude", "work", "family", "gym", "creative", "recovery", "glow", "friends", "rest"];

function ListInputs({ values, onChange, placeholder, addLabel, fixed }) {
  const set = (i, v) => { const c = values.slice(); c[i] = v; onChange(c); };
  return html`<div class="stack tight">
    ${values.map((v, i) => html`<div class="body-list-input" key=${i}>
      <span class="body-list-num">${i + 1}</span>
      <input value=${v} placeholder=${placeholder(i)} onInput=${(e) => set(i, e.target.value)} />
      ${!fixed && values.length > 1 && html`<button class="icon-btn sm ghost" aria-label="Remove"
        onClick=${() => onChange(values.filter((_, j) => j !== i))}>${icon("x", 16)}</button>`}
    </div>`)}
    ${!fixed && html`<button class="link body-add-link" onClick=${() => onChange([...values, ""])}>${icon("plus", 16)} ${addLabel}</button>`}
  </div>`;
}

function TagInput({ tags, onChange, suggestions }) {
  const [draft, setDraft] = useState("");
  const add = (raw) => {
    const t = String(raw).toLowerCase().replace(/^#/, "").trim();
    if (t && !tags.includes(t)) onChange([...tags, t]);
    setDraft("");
  };
  const sugg = suggestions.filter((s) => !tags.includes(s)).slice(0, 8);
  return html`<div class="stack tight">
    <div class="body-tag-input">
      ${tags.map((t) => html`<button key=${t} class="tag lav" onClick=${() => onChange(tags.filter((x) => x !== t))}>#${t} ×</button>`)}
      <input value=${draft} placeholder=${tags.length ? "Add another…" : "Add a tag…"}
        onInput=${(e) => { const v = e.target.value; if (/[,\n]/.test(v)) add(v.replace(/[,\n]/g, "")); else setDraft(v); }}
        onKeyDown=${(e) => { if (e.key === "Enter") { e.preventDefault(); add(draft); } }}
        onBlur=${() => draft.trim() && add(draft)} />
    </div>
    ${sugg.length > 0 && html`<div class="chip-wrap">${sugg.map((s) => html`
      <${Chip} key=${s} cls="sm" onClick=${() => add(s)}>+ ${s}</${Chip}>`)}</div>`}
  </div>`;
}

function MoodGrid({ value, onChange }) {
  return html`<div class="body-mood-grid">${MOODS.map((m) => html`
    <button key=${m.id} class=${"body-mood " + (value === m.id ? "on" : "")} onClick=${() => onChange(value === m.id ? null : m.id)}>
      <span class="body-mood-emoji">${m.emoji}</span><span>${m.label}</span>
    </button>`)}</div>`;
}

const clean = (list) => list.map((x) => String(x || "").trim()).filter(Boolean);

/** New / edit a journal page. Without `entry` it opens today's page (or a fresh one). */
export function JournalSheet({ entry, prompt: startPrompt, date, onClose }) {
  const entries = state.entries.value;
  const forToday = !date || date === dateKey();
  const target = entry || (forToday ? entries.find((e) => dateKey(e.date) === dateKey()) : null) || null;
  const editing = !!target;
  const legacy = target && !(target.mood || target.moodId) ? entryMood(target) : null;
  const [day, setDay] = useState(target ? dateKey(target.date) : date || dateKey());
  const [mood, setMood] = useState(target?.mood || target?.moodId || legacy?.id || null);
  const [moodTouched, setMoodTouched] = useState(false);
  const [title, setTitle] = useState(target?.title ?? "");
  const [body, setBody] = useState(target?.body ?? "");
  const [gratitude, setGratitude] = useState(() => {
    const g = target?.gratitude || [];
    return [...g, "", "", ""].slice(0, Math.max(3, g.length));
  });
  const [highlights, setHighlights] = useState(target?.highlights?.length ? target.highlights : [""]);
  const [challenges, setChallenges] = useState(target?.challenges ?? "");
  const [tomorrow, setTomorrow] = useState(target?.tomorrowFocus ?? "");
  const [tags, setTags] = useState(target?.tags || []);
  const [prompt, setPrompt] = useState(target?.prompt || startPrompt || null);

  const hasContent = !!(title.trim() || body.trim() || clean(gratitude).length || clean(highlights).length
    || challenges.trim() || tomorrow.trim() || mood);
  const allTags = [...new Set([...entries.flatMap((e) => e.tags || []), ...TAG_IDEAS])];
  const nextPrompt = () => setPrompt(PROMPTS[(PROMPTS.indexOf(prompt) + 1) % PROMPTS.length]);

  async function save() {
    if (!hasContent) return;
    const m = moodFor(mood);
    const rec = {
      ...(target || {}), id: target?.id || uuid(),
      date: target && dateKey(target.date) === day ? target.date : isoForKey(day),
      title: title.trim(), body, gratitude: clean(gratitude), highlights: clean(highlights),
      challenges: challenges.trim(), tomorrowFocus: tomorrow.trim(), tags,
    };
    if (moodTouched || !target || target.mood || target.moodId) {
      if (m) { rec.mood = m.id; rec.moodScore = m.score; } else { delete rec.mood; delete rec.moodScore; }
    }
    if (prompt) rec.prompt = prompt; else delete rec.prompt;
    await upsert("entries", rec);
    if (!target && m) await upsert("moods", { date: rec.date, score: m.score, moodId: m.id, notes: "From your journal" });
    const ev = await award("journal", { dedupeKey: "journal:" + dateKey() });
    if (!ev) toast(editing ? "Page updated" : "Saved to your journal", { icon: "📓" });
    onClose();
  }
  async function del() { await remove("entries", target.id); toast("Page removed"); onClose(); }

  return html`<${BaseSheet} title=${editing ? "Edit page" : day === dateKey() ? "Today's page" : "New page"} onClose=${onClose} tall
    actions=${html`<${SaveBtn} onClick=${save} disabled=${!hasContent} />`}>
    <div class="row-flex between">
      <span class="field-label">For</span>
      <input type="date" class="body-date-input" value=${day} max=${dateKey()} onInput=${(e) => e.target.value && setDay(e.target.value)} />
    </div>
    <${Group} label="How did it feel?" hint=${legacy && !moodTouched ? `Saved earlier as ${target.moodScore}/10` : ""}>
      <${MoodGrid} value=${mood} onChange=${(v) => { setMood(v); setMoodTouched(true); }} />
    </${Group}>
    ${prompt
      ? html`<div class="body-prompt-inline">
          <span class="body-prompt-mark">✨</span><em>${prompt}</em>
          <span class="row-flex"><button class="link small" onClick=${nextPrompt}>Another</button>
          <button class="icon-btn sm ghost" aria-label="Remove prompt" onClick=${() => setPrompt(null)}>${icon("x", 14)}</button></span>
        </div>`
      : html`<button class="link body-add-link" onClick=${() => setPrompt(dailyPrompt())}>${icon("spark", 16)} Give me a prompt</button>`}
    <label class="field"><span class="field-label">Title</span>
      <input value=${title} onInput=${(e) => setTitle(e.target.value)} placeholder="If today were a chapter…" /></label>
    <label class="field"><span class="field-label">Reflection</span>
      <textarea rows="6" value=${body} onInput=${(e) => setBody(e.target.value)} placeholder="Start anywhere. Nobody's marking this."></textarea></label>
    <${Group} label="Three things I'm grateful for">
      <${ListInputs} fixed values=${gratitude} onChange=${setGratitude} placeholder=${(i) => ["Something small…", "Someone…", "A moment…"][i] || "And…"} />
    </${Group}>
    <${Group} label="Highlights">
      <${ListInputs} values=${highlights} onChange=${setHighlights} placeholder=${() => "A good bit of today"} addLabel="Add a highlight" />
    </${Group}>
    <label class="field"><span class="field-label">Challenges</span>
      <textarea rows="2" value=${challenges} onInput=${(e) => setChallenges(e.target.value)} placeholder="What felt heavy? No judgement here."></textarea></label>
    <label class="field"><span class="field-label">Tomorrow's focus</span>
      <input value=${tomorrow} onInput=${(e) => setTomorrow(e.target.value)} placeholder="One thing that would make tomorrow feel good" /></label>
    <${Group} label="Tags"><${TagInput} tags=${tags} onChange=${setTags} suggestions=${allTags} /></${Group}>
    <button class="btn lg block sage" onClick=${save} disabled=${!hasContent}>Save page</button>
    ${editing && html`<${ConfirmButton} label="Delete page" onConfirm=${del} />`}
  </${BaseSheet}>`;
}

/* ───────────── GoalSheet ───────────── */

function defaultDateFor(tf, now = new Date()) {
  if (tf === "week") return dateKey(addDays(startOfWeek(now), 6));
  if (tf === "month") return dateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  if (tf === "quarter") return dateKey(addDays(now, 90));
  if (tf === "year") return dateKey(new Date(now.getFullYear(), 11, 31));
  return dateKey(new Date(now.getFullYear() + 2, now.getMonth(), now.getDate()));
}

export function GoalSheet({ goal, onClose }) {
  const editing = !!goal?.id;
  const [title, setTitle] = useState(goal?.title ?? "");
  const [description, setDescription] = useState(goal?.description ?? "");
  const [area, setArea] = useState(goal?.area ?? "health");
  const [timeframe, setTimeframe] = useState(goal?.timeframe ?? "month");
  const [target, setTarget] = useState(goal?.targetDate ? dateKey(goal.targetDate) : defaultDateFor(goal?.timeframe ?? "month"));
  const [dateTouched, setDateTouched] = useState(!!goal?.targetDate);
  const [ms, setMs] = useState(() => milestonesOf(goal));
  const [progress, setProgress] = useState(Math.round(clamp(Number(goal?.progress) || 0, 0, 1) * 100));
  const [completed, setCompleted] = useState(!!goal?.completed);
  const valid = title.trim().length > 0;
  const steps = ms.filter((m) => m.text.trim());
  const stepPct = steps.length ? Math.round((steps.filter((m) => m.done).length / steps.length) * 100) : null;

  const setStep = (i, patch) => setMs(ms.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const addStep = () => setMs([...ms, { id: uuid(), text: "", done: false }]);
  function pickTimeframe(tf) { setTimeframe(tf); if (!dateTouched) setTarget(defaultDateFor(tf)); }

  async function save() {
    if (!valid) return;
    const id = goal?.id || uuid();
    const milestones = steps.map((m) => ({ id: /^(legacy-|m\d+$)/.test(m.id) ? uuid() : m.id, text: m.text.trim(), done: !!m.done }));
    const prog = milestones.length ? milestones.filter((m) => m.done).length / milestones.length : progress / 100;
    const wasDone = !!goal?.completed;
    await upsert("goals", {
      ...(goal || {}), id, title: title.trim(), description: description.trim(), area, timeframe,
      targetDate: isoForKey(target), progress: completed && !milestones.length ? 1 : prog,
      completed, completedAt: completed ? goal?.completedAt || new Date().toISOString() : null,
      milestones, createdAt: goal?.createdAt || new Date().toISOString(),
    });
    if (completed && !wasDone) await award("win", { label: "Goal reached: " + title.trim(), dedupeKey: "goal:" + id });
    else toast(editing ? "Goal updated" : "Goal set. One small step at a time", { icon: "🌱" });
    onClose();
  }
  async function del() { await remove("goals", goal.id); toast("Goal removed"); onClose(); }

  return html`<${BaseSheet} title=${editing ? "Edit goal" : "New goal"} onClose=${onClose} tall
    actions=${html`<${SaveBtn} onClick=${save} disabled=${!valid} />`}>
    <label class="field"><span class="field-label">What do you want?</span>
      <input value=${title} onInput=${(e) => setTitle(e.target.value)} placeholder="e.g. Walk 8k steps most days" /></label>
    <label class="field"><span class="field-label">Why it matters</span>
      <textarea rows="2" value=${description} onInput=${(e) => setDescription(e.target.value)} placeholder="The feeling you're after"></textarea></label>
    <${Group} label="Area">
      <div class="chip-wrap">${GOAL_AREAS.map((a) => html`
        <${Chip} key=${a.id} active=${area === a.id} onClick=${() => setArea(a.id)}>${a.icon} ${a.label}</${Chip}>`)}</div>
    </${Group}>
    <${Group} label="Timeframe">
      <div class="chip-wrap">${GOAL_TIMEFRAMES.map((t) => html`
        <${Chip} key=${t.id} active=${timeframe === t.id} onClick=${() => pickTimeframe(t.id)}>${t.label}</${Chip}>`)}</div>
    </${Group}>
    <label class="field"><span class="field-label">Target date</span>
      <input type="date" value=${target} onInput=${(e) => { if (e.target.value) { setTarget(e.target.value); setDateTouched(true); } }} /></label>
    <${Group} label="Steps along the way" hint=${steps.length ? `Progress follows your steps · ${stepPct}%` : "Break it into tiny, doable steps."}>
      <div class="stack tight">
        ${ms.map((m, i) => html`<div class="body-list-input" key=${m.id}>
          <button class=${"tick " + (m.done ? "on" : "")} aria-label="Done" onClick=${() => setStep(i, { done: !m.done })}>${m.done ? icon("check", 14) : ""}</button>
          <input value=${m.text} placeholder="A small step" onInput=${(e) => setStep(i, { text: e.target.value })}
            onKeyDown=${(e) => { if (e.key === "Enter" && i === ms.length - 1 && m.text.trim()) addStep(); }} />
          <button class="icon-btn sm ghost" aria-label="Remove step" onClick=${() => setMs(ms.filter((_, j) => j !== i))}>${icon("x", 16)}</button>
        </div>`)}
        <button class="link body-add-link" onClick=${addStep}>${icon("plus", 16)} Add a step</button>
      </div>
    </${Group}>
    ${!steps.length && html`<${Group} label=${`Progress · ${progress}%`}>
      <input type="range" min="0" max="100" step="5" value=${progress} onInput=${(e) => setProgress(Number(e.target.value))} />
    </${Group}>`}
    <${Toggle} on=${completed} onChange=${setCompleted} label="I reached it ✨" sub="Moves it to your reached goals" />
    <button class="btn lg block sage" onClick=${save} disabled=${!valid}>${editing ? "Save changes" : "Set this goal"}</button>
    ${editing && html`<${ConfirmButton} label="Delete goal" onConfirm=${del} />`}
  </${BaseSheet}>`;
}

/* ───────────── MoodSheet (v1 moods collection) ───────────── */

export function MoodSheet({ onClose }) {
  const [mood, setMood] = useState(null);
  const [energy, setEnergy] = useState(6);
  const [stress, setStress] = useState(4);
  const [notes, setNotes] = useState("");
  const m = moodFor(mood);

  async function save() {
    if (!m) return;
    await upsert("moods", { date: new Date().toISOString(), moodId: m.id, score: m.score, energy, stress, notes: notes.trim() });
    await updateDay({ mood: m.id });
    toast("Noted. Thank you for checking in", { icon: m.emoji });
    onClose();
  }

  return html`<${BaseSheet} title="How are you, really?" onClose=${onClose}
    actions=${html`<${SaveBtn} onClick=${save} disabled=${!m} />`}>
    <${MoodGrid} value=${mood} onChange=${setMood} />
    <${Group} label="Energy"><${Scale} value=${energy} onChange=${setEnergy} lowLabel="Running on empty" highLabel="Glowing" /></${Group}>
    <${Group} label="Stress"><${Scale} value=${stress} onChange=${setStress} lowLabel="Calm" highLabel="A lot" /></${Group}>
    <label class="field"><span class="field-label">Anything on your mind?</span>
      <textarea rows="3" value=${notes} onInput=${(e) => setNotes(e.target.value)} placeholder="Optional"></textarea></label>
    <button class="btn lg block sage" onClick=${save} disabled=${!m}>Save check-in</button>
  </${BaseSheet}>`;
}

/* ───────────── TaskSheet (v1 tasks collection) ───────────── */

function toLocalDT(iso) {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function TaskSheet({ task, defaultDate, onClose }) {
  const editing = !!task?.id;
  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [due, setDue] = useState(toLocalDT(task?.dueDate || defaultDate || new Date().toISOString()));
  const [priority, setPriority] = useState(task?.priority ?? 1);
  const [category, setCategory] = useState(task?.category ?? "personal");
  const [estimate, setEstimate] = useState(Number(task?.estimateMinutes) || 30);
  const valid = title.trim().length > 0;

  async function save() {
    if (!valid) return;
    await upsert("tasks", {
      ...(task || {}), id: task?.id || uuid(), title: title.trim(), notes,
      dueDate: new Date(due).toISOString(), priority, category, estimateMinutes: estimate,
      completed: task?.completed || false, completedAt: task?.completedAt || null,
    });
    toast(editing ? "Task updated" : "Task added", { icon: "☑️" });
    onClose();
  }
  async function del() { await remove("tasks", task.id); onClose(); }

  return html`<${BaseSheet} title=${editing ? "Edit task" : "New task"} onClose=${onClose}
    actions=${html`<${SaveBtn} onClick=${save} disabled=${!valid} />`}>
    <label class="field"><span class="field-label">Task</span>
      <input value=${title} onInput=${(e) => setTitle(e.target.value)} placeholder="What needs doing?" /></label>
    <label class="field"><span class="field-label">Notes</span>
      <textarea rows="2" value=${notes} onInput=${(e) => setNotes(e.target.value)}></textarea></label>
    <label class="field"><span class="field-label">When</span>
      <input type="datetime-local" value=${due} onInput=${(e) => setDue(e.target.value)} /></label>
    <div class="row-flex between body-sheet-line"><span class="field-label">Roughly</span>
      <${Stepper} value=${estimate} min=${5} max=${480} step=${5} onChange=${setEstimate} unit=" min" /></div>
    <${Group} label="Priority">
      <div class="chip-wrap">${PRIORITIES.map((p) => html`
        <${Chip} key=${p.id} active=${priority === p.id} onClick=${() => setPriority(p.id)}>${p.label}</${Chip}>`)}</div>
    </${Group}>
    <${Group} label="Category">
      <div class="chip-wrap">${TASK_CATEGORIES.map((c) => html`
        <${Chip} key=${c.id} active=${category === c.id} onClick=${() => setCategory(c.id)}>${c.icon} ${c.label}</${Chip}>`)}</div>
    </${Group}>
    <button class="btn lg block sage" onClick=${save} disabled=${!valid}>${editing ? "Save changes" : "Add task"}</button>
    ${editing && html`<${ConfirmButton} label="Delete task" onConfirm=${del} />`}
  </${BaseSheet}>`;
}

/* ───────────── legacy router: <Sheet payload={{type:"habit", habit}} onClose /> ───────────── */

export function Sheet({ payload, onClose }) {
  if (!payload) return null;
  switch (payload.type) {
    case "task": return html`<${TaskSheet} task=${payload.task} defaultDate=${payload.defaultDate} onClose=${onClose} />`;
    case "journal": return html`<${JournalSheet} entry=${payload.entry} prompt=${payload.prompt} onClose=${onClose} />`;
    case "mood": return html`<${MoodSheet} onClose=${onClose} />`;
    case "habit": return html`<${HabitSheet} habit=${payload.habit} onClose=${onClose} />`;
    case "goal": return html`<${GoalSheet} goal=${payload.goal} onClose=${onClose} />`;
    default: return null;
  }
}
