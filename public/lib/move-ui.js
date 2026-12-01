// Move — small shared UI pieces: sweat drops, focus tags, tiles, rows,
// favourites, the browse-by-mode sheet and the recent-sessions list.

import { html, useState } from "./ui.js";
import { state, upsert, remove } from "./store.js";
import { icon } from "./icons.js";
import { go } from "./router.js";
import { tap } from "./haptic.js";
import { toast } from "./toast.js";
import { Sheet } from "./components.js";
import { EQUIPMENT } from "./profile.js";
import { dateKey, fmtDate, parseKey } from "./utils.js";
import { modeFor, SWEAT, SWEAT_LABEL, FOCUS_TONE, workoutsForMode, workoutById } from "./move-data.js";

export const tCls = (tone) => "move-t-" + (tone || "sage");
export const toneOf = (w) => modeFor(w && w.mode).tone;
export const WHERE_LABEL = { home: "Home", gym: "Gym", either: "Anywhere" };
export const kitLabel = (w) => w.equipment.filter((e) => e !== "none")
  .map((id) => (EQUIPMENT.find((e) => e.id === id) || { label: id }).label).join(" + ") || "No kit";
export const dayOf = (rec) => String(rec.date || "").slice(0, 10);

/* ───────── favourites (favorites collection, id "workout:<id>") ───────── */
export const favId = (id) => "workout:" + id;
export const isFav = (id) => state.favorites.value.some((f) => f.id === favId(id));
export const favWorkoutIds = () => state.favorites.value.filter((f) => f.kind === "workout").map((f) => f.refId);
export async function toggleFav(id) {
  if (isFav(id)) { await remove("favorites", favId(id)); toast("Removed from favourites"); }
  else { await upsert("favorites", { id: favId(id), kind: "workout", refId: id }); toast("Saved to favourites", { icon: "★" }); }
}

/** Was this library workout completed on a date? */
export const doneOn = (id, key = dateKey()) =>
  state.workouts.value.some((w) => w.refId === id && dayOf(w) === key && w.done !== false);

/* ───────── atoms ───────── */

/** 💧💧💧 sweat level (curly-hair planning). */
export function Sweat({ level = "low", label = false }) {
  const n = SWEAT[level] || 1;
  return html`<span class="move-sweat" title=${SWEAT_LABEL[level]} aria-label=${SWEAT_LABEL[level]}>
    ${[1, 2, 3].map((i) => html`<span key=${i} class=${i <= n ? "on" : "off"}>💧</span>`)}
    ${label && html`<span class="move-sweat-label">${SWEAT_LABEL[level]}</span>`}
  </span>`;
}

export function FocusTags({ focus = [], max = 4 }) {
  return html`<div class="move-focus">${focus.slice(0, max).map((f) =>
    html`<span key=${f} class=${"tag " + (FOCUS_TONE[f] || "")}>${f}</span>`)}</div>`;
}

export function ModeTag({ mode }) {
  const m = modeFor(mode);
  return html`<span class=${"move-modetag " + tCls(m.tone)}>${m.emoji} ${m.label}</span>`;
}

/** Compact Pinterest-ish tile (alternatives, favourites). */
export function WorkoutTile({ w, kicker }) {
  return html`<button class=${"move-tile " + tCls(toneOf(w))} onClick=${() => { tap(); go("move/" + w.id); }}>
    ${kicker && html`<span class="move-tile-kicker">${kicker}</span>`}
    <span class="move-tile-emoji">${w.emoji}</span>
    <span class="move-tile-name">${w.name}</span>
    <span class="move-tile-meta">${w.minutes} min <${Sweat} level=${w.sweat} />${doneOn(w.id) ? html` <span class="move-tick">✓</span>` : ""}</span>
  </button>`;
}

/** List row for a library workout. */
export function WorkoutRow({ w, sub }) {
  const done = doneOn(w.id);
  return html`<button class="move-row" onClick=${() => { tap(); go("move/" + w.id); }}>
    <span class=${"move-row-ico " + tCls(toneOf(w))}>${w.emoji}</span>
    <span class="move-row-text">
      <span class="move-row-title">${w.name}${isFav(w.id) ? html` <span class="move-star">★</span>` : ""}</span>
      <span class="move-row-sub">${sub || html`${w.minutes} min · ${kitLabel(w)} · <${Sweat} level=${w.sweat} />`}</span>
    </span>
    ${done ? html`<span class="tag sage">Done ✓</span>` : html`<span class="row-chev">${icon("chev", 18)}</span>`}
  </button>`;
}

/* ───────── browse a mode (#/move?mode=pilates) ───────── */

export function ModeSheet({ mode, onClose }) {
  const m = modeFor(mode);
  const list = workoutsForMode(mode);
  const title = mode === "period" ? "Period & crash mode" : m.label;
  return html`<${Sheet} title=${title} onClose=${onClose} tall>
    <div class=${"move-modehead " + tCls(m.tone)}>
      <span class="move-modehead-emoji">${m.emoji}</span>
      <div>
        <p class="move-modehead-blurb">${m.blurb}</p>
        <p class="small muted">${mode === "period"
          ? "Everything here is low-sweat and gentle. Warmth, water, and stop whenever you like."
          : `${list.length} sessions · tap one to see the moves`}</p>
      </div>
    </div>
    <div class="stack tight">${list.map((w) => html`<${WorkoutRow} key=${w.id} w=${w} />`)}</div>
  </${Sheet}>`;
}

/* ───────── recent sessions ───────── */

const SOURCE_LABEL = { justfit: "JustFit", shortcut: "Shortcut", app: "" };

export function RecentList({ items }) {
  const [open, setOpen] = useState(null);
  return html`<div class="list-group move-recent">
    ${items.map((r) => {
      const w = r.refId && workoutById(r.refId);
      const m = modeFor(r.mode || (w && w.mode));
      const src = SOURCE_LABEL[r.source] ?? "";
      return html`<button key=${r.id} class="row" onClick=${() => { tap(); setOpen(r); }}>
        <span class=${"move-row-ico " + tCls(m.tone)}>${(w && w.emoji) || m.emoji}</span>
        <span class="row-text">
          <span class="row-title">${r.name || "Movement"}</span>
          <span class="row-sub">${fmtDate(parseKey(dayOf(r)))}${r.minutes ? ` · ${r.minutes} min` : ""}${r.kcal ? ` · ${r.kcal} kcal` : ""}</span>
        </span>
        ${src && html`<span class="tag lav">${src}</span>`}
      </button>`;
    })}
  </div>
  ${open && html`<${RecentSheet} item=${open} onClose=${() => setOpen(null)} />`}`;
}

function RecentSheet({ item, onClose }) {
  const w = item.refId && workoutById(item.refId);
  const exs = Array.isArray(item.exercises) ? item.exercises : [];
  async function del() {
    await remove("workouts", item.id);
    toast("Removed from your log");
    onClose();
  }
  return html`<${Sheet} title=${item.name || "Session"} onClose=${onClose}>
    <div class="move-recent-meta">
      <span class="move-pill">${icon("plan", 15)} ${fmtDate(parseKey(dayOf(item)), { weekday: "long", day: "numeric", month: "long" })}</span>
      ${item.minutes ? html`<span class="move-pill">${icon("clock", 15)} ${item.minutes} min</span>` : ""}
      ${item.kcal ? html`<span class="move-pill">${icon("flame", 15)} ${item.kcal} kcal</span>` : ""}
      ${item.source === "justfit" && html`<span class="move-pill">📱 JustFit</span>`}
    </div>
    ${exs.length ? html`<ul class="move-recent-ex">${exs.map((e, i) => html`<li key=${i}><span>${e.name}</span><span class="muted">${e.reps || ""}</span></li>`)}</ul>`
      : html`<p class="muted small">Every minute of movement counts — logged and lovely.</p>`}
    <div class="stack tight">
      ${w && html`<button class="btn ghost block" onClick=${() => go("move/" + w.id)}>Open this workout</button>`}
      <button class="btn danger block" onClick=${del}>${icon("trash", 16)} Remove this log</button>
    </div>
  </${Sheet}>`;
}
