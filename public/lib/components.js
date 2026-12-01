// Shared UI kit. Every module composes these so the app feels like one thing.
// Styling lives in /styles.css (design system). Class names are documented in
// docs/ARCHITECTURE.md.

import { html, useState, useEffect, useRef } from "./ui.js";
import { icon } from "./icons.js";
import { go, back } from "./router.js";
import { tap } from "./haptic.js";

/** Page header: eyebrow, serif title (string or [plain, italic]), sub. */
export function Hero({ eyebrow, title, italic, sub, right }) {
  return html`
    <header class="hero">
      <div class="hero-row">
        <div>
          ${eyebrow && html`<p class="eyebrow">${eyebrow}</p>`}
          <h1 class="display">${title}${italic && html`<br/><em>${italic}</em>`}</h1>
        </div>
        ${right}
      </div>
      ${sub && html`<p class="hero-sub">${sub}</p>`}
    </header>`;
}

/** Sub-page top: back button + title. */
export function SubHeader({ title, italic, sub, backTo, right }) {
  return html`
    <header class="subhead">
      <button class="icon-btn ghost" onClick=${() => (backTo ? go(backTo) : back())} aria-label="Back">${icon("back", 20)}</button>
      <div class="subhead-text">
        <h1 class="display sm">${title}${italic && html` <em>${italic}</em>`}</h1>
        ${sub && html`<p class="muted small">${sub}</p>`}
      </div>
      <div class="subhead-right">${right}</div>
    </header>`;
}

/** Section with a heading and optional action link. */
export function Section({ title, action, onAction, children, hint, cls = "" }) {
  return html`
    <section class=${"section " + cls}>
      ${(title || action) && html`
        <div class="section-head">
          <h2 class="section-title">${title}</h2>
          ${hint && !action && html`<span class="muted small">${hint}</span>`}
          ${action && html`<button class="link" onClick=${onAction}>${action}</button>`}
        </div>`}
      ${children}
    </section>`;
}

/** Card. tone: "" | "sage" | "blush" | "lavender" | "peach" | "sky" | "butter" | "ink" */
export function Card({ tone = "", cls = "", onClick, children, style }) {
  const c = `card ${tone ? "tone-" + tone : ""} ${onClick ? "tappable" : ""} ${cls}`;
  return onClick
    ? html`<button class=${c} style=${style} onClick=${(e) => { tap(); onClick(e); }}>${children}</button>`
    : html`<div class=${c} style=${style}>${children}</div>`;
}

/** Progress ring. */
export function Ring({ value = 0, max = 1, size = 92, stroke = 9, color = "var(--sage)", label, center, sub, onClick }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  const inner = html`
    <svg width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`} class="ring-svg">
      <circle cx=${size / 2} cy=${size / 2} r=${r} stroke="var(--track)" stroke-width=${stroke} fill="none" />
      <circle cx=${size / 2} cy=${size / 2} r=${r} stroke=${color} stroke-width=${stroke} fill="none"
        stroke-linecap="round" stroke-dasharray=${c} stroke-dashoffset=${c * (1 - pct)}
        transform=${`rotate(-90 ${size / 2} ${size / 2})`} class="ring-arc" />
    </svg>
    <div class="ring-center">${center}</div>`;
  return html`
    <div class="ring-wrap">
      ${onClick
        ? html`<button class="ring" style=${`width:${size}px;height:${size}px`} onClick=${() => { tap(); onClick(); }}>${inner}</button>`
        : html`<div class="ring" style=${`width:${size}px;height:${size}px`}>${inner}</div>`}
      ${label && html`<div class="ring-label">${label}</div>`}
      ${sub && html`<div class="ring-sub">${sub}</div>`}
    </div>`;
}

/** Horizontal progress bar. */
export function Bar({ value = 0, max = 1, color = "var(--sage)", height = 8 }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  return html`<div class="bar" style=${`height:${height}px`}><div class="bar-fill" style=${`width:${pct}%;background:${color}`}></div></div>`;
}

/** Chip / pill button. */
export function Chip({ active, onClick, children, tone = "", cls = "", title }) {
  return html`<button class=${`chip ${active ? "active" : ""} ${tone ? "tone-" + tone : ""} ${cls}`}
    title=${title} onClick=${(e) => { tap(); onClick && onClick(e); }}>${children}</button>`;
}

/** Segmented control. options: [{id,label,emoji?}] */
export function Seg({ options, value, onChange, cls = "" }) {
  return html`
    <div class=${"seg " + cls} role="tablist">
      ${options.map((o) => html`
        <button key=${o.id} role="tab" aria-selected=${value === o.id}
          class=${value === o.id ? "on" : ""} onClick=${() => { tap(); onChange(o.id); }}>
          ${o.emoji && html`<span class="seg-emoji">${o.emoji}</span>`}${o.label}
        </button>`)}
    </div>`;
}

/** Horizontal scroller of chips. */
export function ChipRow({ options, value, onChange, multi = false }) {
  const isOn = (id) => (multi ? (value || []).includes(id) : value === id);
  const toggle = (id) => {
    if (!multi) return onChange(id);
    const v = new Set(value || []);
    v.has(id) ? v.delete(id) : v.add(id);
    onChange([...v]);
  };
  return html`<div class="chip-row">
    ${options.map((o) => html`<${Chip} key=${o.id} active=${isOn(o.id)} onClick=${() => toggle(o.id)}>
      ${o.emoji ? o.emoji + " " : ""}${o.label}</${Chip}>`)}
  </div>`;
}

/** Checklist. items: [{id,label,sub?,est?}], done: {id:true} */
export function Checklist({ items, done = {}, onToggle, compact }) {
  return html`<ul class=${"checklist " + (compact ? "compact" : "")}>
    ${items.map((it) => html`
      <li key=${it.id} class=${done[it.id] ? "done" : ""}>
        <button class="check-row" onClick=${() => { tap(); onToggle(it.id, !done[it.id]); }}>
          <span class=${"tick " + (done[it.id] ? "on" : "")}>${done[it.id] ? icon("check", 16) : ""}</span>
          <span class="check-text">
            <span class="check-label">${it.label}</span>
            ${it.sub && html`<span class="check-sub">${it.sub}</span>`}
          </span>
          ${it.est && html`<span class="check-est">${it.est}</span>`}
        </button>
      </li>`)}
  </ul>`;
}

/** Bottom sheet. Render conditionally: ${open && html`<${Sheet} …>`} */
export function Sheet({ title, onClose, children, actions, tall }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose && onClose();
    document.addEventListener("keydown", onKey);
    document.body.classList.add("sheet-open");
    return () => { document.removeEventListener("keydown", onKey); document.body.classList.remove("sheet-open"); };
  }, []);
  return html`
    <div class="sheet-backdrop" onClick=${onClose}>
      <div class=${"sheet " + (tall ? "tall" : "")} role="dialog" aria-label=${title} onClick=${(e) => e.stopPropagation()}>
        <div class="sheet-grabber"></div>
        <div class="sheet-head">
          <button class="link muted" onClick=${onClose}>Close</button>
          <h2>${title}</h2>
          <div class="sheet-actions">${actions || html`<span></span>`}</div>
        </div>
        <div class="sheet-body">${children}</div>
      </div>
    </div>`;
}

/** Empty state. */
export function Empty({ emoji = "🌿", title, sub, action, onAction }) {
  return html`<div class="empty">
    <div class="empty-emoji">${emoji}</div>
    ${title && html`<p class="empty-title">${title}</p>`}
    ${sub && html`<p class="muted small">${sub}</p>`}
    ${action && html`<button class="btn" onClick=${onAction}>${action}</button>`}
  </div>`;
}

/** +/- stepper. */
export function Stepper({ value, onChange, min = 0, max = 99, step = 1, unit = "" }) {
  return html`<div class="stepper">
    <button onClick=${() => { tap(); onChange(Math.max(min, value - step)); }} aria-label="less">−</button>
    <span>${value}${unit}</span>
    <button onClick=${() => { tap(); onChange(Math.min(max, value + step)); }} aria-label="more">+</button>
  </div>`;
}

/** 1–10 scale (hunger, fullness, confidence…). */
export function Scale({ value, onChange, min = 1, max = 10, lowLabel, highLabel }) {
  const nums = Array.from({ length: max - min + 1 }, (_, i) => i + min);
  return html`<div class="scale">
    <div class="scale-row">${nums.map((n) => html`
      <button key=${n} class=${value === n ? "on" : ""} onClick=${() => { tap(); onChange(n); }}>${n}</button>`)}</div>
    ${(lowLabel || highLabel) && html`<div class="scale-labels"><span>${lowLabel}</span><span>${highLabel}</span></div>`}
  </div>`;
}

/** Toggle switch. */
export function Toggle({ on, onChange, label, sub }) {
  return html`<label class="toggle-row">
    <span class="toggle-text"><span>${label}</span>${sub && html`<small class="muted">${sub}</small>`}</span>
    <input type="checkbox" class="switch" checked=${!!on} onChange=${(e) => onChange(e.target.checked)} />
  </label>`;
}

/** Labelled form field wrapper. */
export function Field({ label, children, hint }) {
  return html`<label class="field"><span class="field-label">${label}</span>${children}${hint && html`<small class="muted">${hint}</small>`}</label>`;
}

/** Countdown timer (minutes). Calls onDone when it hits zero. */
export function Timer({ minutes = 10, onDone, label = "Start" }) {
  const [left, setLeft] = useState(minutes * 60);
  const [running, setRunning] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!running) return;
    ref.current = setInterval(() => setLeft((s) => {
      if (s <= 1) { clearInterval(ref.current); setRunning(false); onDone && onDone(); return 0; }
      return s - 1;
    }), 1000);
    return () => clearInterval(ref.current);
  }, [running]);
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return html`<div class="timer">
    <span class="timer-time">${mm}:${ss}</span>
    <button class="btn sm" onClick=${() => setRunning(!running)}>${running ? "Pause" : left === minutes * 60 ? label : "Resume"}</button>
    ${left !== minutes * 60 && html`<button class="link small" onClick=${() => { setRunning(false); setLeft(minutes * 60); }}>Reset</button>`}
  </div>`;
}

/** Small inline stat. */
export function Stat({ label, value, sub, tone = "" }) {
  return html`<div class=${"stat " + (tone ? "tone-" + tone : "")}>
    <span class="stat-label">${label}</span>
    <strong class="stat-value">${value}</strong>
    ${sub && html`<span class="stat-sub">${sub}</span>`}
  </div>`;
}

/** Tiny sparkline / bar chart from numbers. */
export function MiniBars({ values, max, color = "var(--sage)", height = 48, labels }) {
  const m = max || Math.max(1, ...values);
  return html`<div class="minibars" style=${`height:${height + (labels ? 16 : 0)}px`}>
    ${values.map((v, i) => html`<div class="minibar-col" key=${i}>
      <div class="minibar" style=${`height:${Math.max(2, (v / m) * height)}px;background:${color};opacity:${v ? 1 : 0.25}`}></div>
      ${labels && html`<span class="minibar-label">${labels[i]}</span>`}
    </div>`)}
  </div>`;
}

/** List row with icon, title, sub and chevron. */
export function Row({ emoji, ico, title, sub, right, onClick, tone = "" }) {
  const body = html`
    ${(emoji || ico) && html`<span class=${"row-ico " + (tone ? "tone-" + tone : "")}>${emoji || icon(ico, 20)}</span>`}
    <span class="row-text"><span class="row-title">${title}</span>${sub && html`<span class="row-sub">${sub}</span>`}</span>
    ${right !== undefined ? right : onClick ? html`<span class="row-chev">${icon("chev", 18)}</span>` : null}`;
  return onClick
    ? html`<button class="row" onClick=${() => { tap(); onClick(); }}>${body}</button>`
    : html`<div class="row">${body}</div>`;
}
