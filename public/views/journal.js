// Journal: a planner journal with mood, gratitude, highlights, challenges,
// tomorrow's focus, prompts, tags and search.   Route: #/me/journal
// Data (v1 shape, kept): entries {id,date,title,body,moodScore,gratitude[],highlights[],challenges,tomorrowFocus,tags[]}
// plus optional `mood` (MOODS id) and `prompt`.

import { html, useState, useMemo } from "../lib/ui.js";
import { state } from "../lib/store.js";
import { SubHeader, Empty, Stat } from "../lib/components.js";
import { icon } from "../lib/icons.js";
import { dateKey, fmtDate, PROMPTS, dailyPrompt, softStreak, wordCount, plural, MOODS } from "../lib/utils.js";
import { JournalSheet, entryMood } from "./sheets.js";

const writtenText = (e) => [e.title, e.body, ...(e.gratitude || []), ...(e.highlights || []), e.challenges, e.tomorrowFocus].filter(Boolean).join(" ");
const searchText = (e) => [writtenText(e), ...(e.tags || []), e.prompt].filter(Boolean).join(" ").toLowerCase();
const fmtWords = (n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

export function JournalView() {
  const entries = state.entries.value;
  const [q, setQ] = useState("");
  const [tag, setTag] = useState(null);
  const [mood, setMood] = useState(null);
  const [promptIdx, setPromptIdx] = useState(null);
  const [sheet, setSheet] = useState(null);

  const sorted = useMemo(() => entries.slice().sort((a, b) => new Date(b.date) - new Date(a.date)), [entries]);
  const todays = sorted.find((e) => dateKey(e.date) === dateKey());
  const prompt = promptIdx === null ? dailyPrompt() : PROMPTS[promptIdx];
  const nextPrompt = () => setPromptIdx(((promptIdx === null ? PROMPTS.indexOf(prompt) : promptIdx) + 1) % PROMPTS.length);

  const tags = useMemo(() => {
    const c = new Map();
    for (const e of entries) for (const t of e.tags || []) c.set(t, (c.get(t) || 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t);
  }, [entries]);
  const moodsUsed = MOODS.filter((m) => entries.some((e) => entryMood(e)?.id === m.id));

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return sorted.filter((e) => (!needle || searchText(e).includes(needle))
      && (!tag || (e.tags || []).includes(tag)) && (!mood || entryMood(e)?.id === mood));
  }, [sorted, q, tag, mood]);

  const groups = useMemo(() => {
    const m = new Map();
    for (const e of filtered) {
      const k = fmtDate(e.date, { month: "long", year: "numeric" });
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(e);
    }
    return [...m.entries()];
  }, [filtered]);

  const streak = softStreak(sorted.map((e) => dateKey(e.date)));
  const words = useMemo(() => entries.reduce((s, e) => s + wordCount(writtenText(e)), 0), [entries]);
  const filtering = !!(q.trim() || tag || mood);
  const open = (opts) => setSheet(opts);

  return html`<section class="screen body-screen">
    <${SubHeader} title="Your" italic="journal" sub="Write it down, let it settle." backTo="me"
      right=${html`<button class="icon-btn" onClick=${() => open({ entry: todays })} aria-label="Write today's page">${icon("edit", 18)}</button>`} />

    <div class="card gradient-dawn body-prompt">
      <p class="card-kicker">${icon("spark", 14)} Today's prompt</p>
      <p class="body-prompt-text">${prompt}</p>
      <div class="row-flex wrap">
        <button class="btn sm sage" onClick=${() => open({ entry: todays, prompt })}>${todays ? "Add to today's page" : "Write about this"}</button>
        <button class="btn sm ghost" onClick=${nextPrompt}>Another prompt</button>
      </div>
      ${todays
        ? html`<p class="xs muted body-gap">${icon("check", 14)} Today's page is written${entryMood(todays) ? ` · ${entryMood(todays).emoji} ${entryMood(todays).label}` : ""}</p>`
        : html`<button class="link small body-gap" onClick=${() => open({})}>Or just write freely →</button>`}
    </div>

    ${entries.length > 0 && html`<div class="grid-3">
      <${Stat} label="Pages" value=${entries.length} />
      <${Stat} label="Streak" value=${streak} sub=${streak === 1 ? "day · soft" : "days · soft"} />
      <${Stat} label="Words" value=${fmtWords(words)} />
    </div>`}

    ${entries.length === 0
      ? html`<div class="card"><${Empty} emoji="📓" title="Your first page is waiting"
          sub="A line counts. A feeling counts. Write as much or as little as you like." action="Write today's page" onAction=${() => open({})} /></div>`
      : html`
        <div class="body-search">
          ${icon("search", 18)}
          <input type="search" placeholder="Search your pages…" value=${q} onInput=${(e) => setQ(e.target.value)} aria-label="Search entries" />
          ${q && html`<button class="icon-btn sm ghost" aria-label="Clear search" onClick=${() => setQ("")}>${icon("x", 16)}</button>`}
        </div>
        ${(tags.length > 0 || moodsUsed.length > 1) && html`<div class="chip-row">
          <button class=${"chip sm " + (!tag && !mood ? "active" : "")} onClick=${() => { setTag(null); setMood(null); }}>All</button>
          ${moodsUsed.length > 1 && moodsUsed.map((m) => html`<button key=${m.id} class=${"chip sm " + (mood === m.id ? "active" : "")}
            onClick=${() => setMood(mood === m.id ? null : m.id)}>${m.emoji} ${m.label}</button>`)}
          ${tags.map((t) => html`<button key=${t} class=${"chip sm " + (tag === t ? "active" : "")} onClick=${() => setTag(tag === t ? null : t)}>#${t}</button>`)}
        </div>`}
        ${filtering && html`<p class="small muted">${plural(filtered.length, "page")} found</p>`}
        ${filtered.length === 0 && html`<div class="card flat"><${Empty} emoji="🔍" title="Nothing matches that"
          sub="Try another word or tag." action="Clear filters" onAction=${() => { setQ(""); setTag(null); setMood(null); }} /></div>`}
        ${groups.map(([month, list]) => html`<section class="section" key=${month}>
          <div class="section-head"><h2 class="section-title">${month}</h2><span class="muted small">${plural(list.length, "page")}</span></div>
          <div class="stack">${list.map((e) => html`<${EntryCard} key=${e.id} e=${e} onOpen=${() => open({ entry: e })} onTag=${setTag} />`)}</div>
        </section>`)}`}

    ${sheet && html`<${JournalSheet} entry=${sheet.entry} prompt=${sheet.prompt} onClose=${() => setSheet(null)} />`}
  </section>`;
}

function EntryCard({ e, onOpen, onTag }) {
  const m = entryMood(e);
  const d = new Date(e.date);
  const snippet = (e.body || "").trim() || (e.gratitude || []).filter(Boolean).map((g) => "🙏 " + g).join("  ")
    || (e.highlights || []).filter(Boolean).map((g) => "✨ " + g).join("  ") || e.challenges || e.tomorrowFocus || "";
  const g = (e.gratitude || []).filter(Boolean).length;
  const hl = (e.highlights || []).filter(Boolean).length;
  const tone = { radiant: "butter", calm: "sage", okay: "peach", low: "sky", foggy: "lavender", anxious: "blush" }[m?.id] || "";
  return html`<div class=${"card body-entry " + (tone ? "mood-" + tone : "")}>
    <button class="body-entry-tap" onClick=${onOpen} aria-label=${"Open entry from " + fmtDate(d)}>
      <span class="body-entry-date"><strong>${d.getDate()}</strong><small>${fmtDate(d, { weekday: "short" })}</small></span>
      <span class="body-entry-main">
        <span class="body-entry-title">${e.title?.trim() ? html`“${e.title.trim()}”` : html`<span class="faint">Untitled page</span>`}</span>
        ${snippet && html`<span class="body-entry-snip">${snippet.slice(0, 220)}</span>`}
        ${e.prompt && html`<span class="body-entry-prompt">✨ ${e.prompt}</span>`}
      </span>
      ${m && html`<span class="body-entry-mood" title=${m.label}>${m.emoji}</span>`}
    </button>
    ${(g > 0 || hl > 0 || e.tomorrowFocus || (e.tags || []).length > 0) && html`<div class="body-entry-foot">
      ${g > 0 && html`<span class="tag sage">🙏 ${g}</span>`}
      ${hl > 0 && html`<span class="tag butter">✨ ${hl}</span>`}
      ${e.tomorrowFocus && html`<span class="tag peach" title=${e.tomorrowFocus}>→ tomorrow</span>`}
      ${(e.tags || []).map((t) => html`<button key=${t} class="tag lav" onClick=${() => onTag(t)}>#${t}</button>`)}
    </div>`}
  </div>`;
}
