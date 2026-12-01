// Reset sub-screens: #/reset/breathe, #/reset/ground, #/reset/room, #/reset/room/<flowId>.
// Routed from views/reset.js. Everything here should feel like a deep breath.

import { html, useState } from "./ui.js";
import { go } from "./router.js";
import { icon } from "./icons.js";
import { Checklist, Seg } from "./components.js";
import { award } from "./bloom.js";
import { tap, success } from "./haptic.js";
import { dateKey } from "./utils.js";
import { GROUNDING } from "./reset-engine.js";
import { ROOM_FLOWS, ROOM_TIPS, roomFlowFor } from "./reset-room.js";
import { ResetTop, ResetTimer, BreathCircle, resetDay, patchResetDay, todaysRecovery } from "./reset-widgets.js";

/* ───────── Breathe ───────── */
export function BreatheScreen({ query = {} }) {
  const [pat, setPat] = useState(query.p === "sigh" ? "sigh" : "box");
  const p = GROUNDING[pat];
  return html`<section class="screen reset-screen">
    <div class="reset-glow" aria-hidden="true"></div>
    <${ResetTop} label="🌬 Breathe" />
    <header class="reset-hero center">
      <h1 class="display">Let your body <em>catch up.</em></h1>
      <p class="reset-lede">${p.why}</p>
    </header>
    <${Seg} cls="reset-seg" value=${pat} onChange=${setPat}
      options=${[{ id: "box", label: GROUNDING.box.short }, { id: "sigh", label: GROUNDING.sigh.label }]} />
    <${BreathCircle} key=${pat} pattern=${pat} />
    <p class="reset-note center">${p.sub}</p>
    <div class="reset-after">
      <button class="btn ghost" onClick=${() => go("reset/ground")}>${icon("leaf", 18)} Ground me</button>
      <button class="btn soft" onClick=${() => go("reset")}>Back to Reset</button>
    </div>
  </section>`;
}

/* ───────── Ground: 5-4-3-2-1 ───────── */
export function GroundScreen() {
  const S = GROUNDING.senses;
  const [i, setI] = useState(0);
  const [taps, setTaps] = useState(0);
  const s = S[i];
  const next = () => { tap(); if (i === S.length - 1) success(); setI(i + 1); setTaps(0); };
  const restart = () => { tap(); setI(0); setTaps(0); };

  return html`<section class="screen reset-screen">
    <div class="reset-glow sage" aria-hidden="true"></div>
    <${ResetTop} label="🌿 Ground" />
    <header class="reset-hero">
      <h1 class="display">Come back to <em>the room.</em></h1>
      <p class="reset-lede">Five senses, one at a time. Go slowly — there's no prize for speed.</p>
    </header>
    <div class="reset-dots" aria-hidden="true">
      ${S.map((x, k) => html`<span key=${k} class=${k < i ? "done" : k === i ? "on" : ""}></span>`)}
    </div>
    ${!s
      ? html`<div class="card reset-ground reset-ground-end">
          <div class="reset-ground-emoji">🌿</div>
          <p class="reset-ground-feet">${GROUNDING.feet}</p>
          <p class="muted">Press your feet into the floor and notice it holding you up. Nothing else to do.</p>
          <div class="reset-after">
            <button class="btn lav" onClick=${() => go("reset/breathe")}>${icon("wind", 18)} Breathe too</button>
            <button class="btn ghost" onClick=${restart}>Again</button>
          </div>
          <button class="link muted" onClick=${() => go("reset")}>Back to Reset</button>
        </div>`
      : html`<div class="card reset-ground" key=${i}>
          <span class="reset-ground-n">${s.n}</span>
          <p class="reset-ground-label">${s.label} <span aria-hidden="true">${s.emoji}</span></p>
          <p class="muted small">${s.hint}</p>
          <div class="reset-ground-taps" role="group" aria-label="Tap one as you name each">
            ${Array.from({ length: s.n }, (_, k) => html`<button key=${k} aria-label=${`Named ${k + 1}`}
              class=${"reset-ground-tap" + (k < taps ? " on" : "")}
              onClick=${() => { tap(); setTaps(k + 1 === taps ? k : k + 1); }}></button>`)}
          </div>
          <p class="faint xs">Tap a dot as you name each one — or just say them in your head.</p>
          <button class=${"btn block " + (taps >= s.n ? "lav" : "soft reset-soft-lav")} onClick=${next}>
            ${i === S.length - 1 ? "Finish" : "Next sense"}
          </button>
        </div>`}
  </section>`;
}

/* ───────── Room hub ───────── */
const flowState = (id) => ((resetDay().room || {})[id]) || {};
function flowStatus(f) {
  const st = flowState(f.id);
  if (st.finishedAt) return "Done today ✓";
  const n = f.steps.filter((s) => (st.done || {})[s.id]).length;
  return n ? `${n} of ${f.steps.length} done` : `${f.minutes} min · ${f.steps.length} steps`;
}

export function RoomHub() {
  const [featured, ...others] = ROOM_FLOWS;
  const h = new Date().getHours();
  if (h >= 19 || h < 5) others.sort((a, b) => (a.id === "night" ? -1 : b.id === "night" ? 1 : 0));
  const rec = todaysRecovery("room");
  const recNote = rec?.completedAt ? "Recovered today 🤍" : rec ? "In progress — pick up where you left off" : "Go into Recovery Mode: ten minutes, then stop.";
  const fdone = !!flowState(featured.id).finishedAt;

  return html`<section class="screen reset-screen">
    <div class="reset-glow warm" aria-hidden="true"></div>
    <${ResetTop} label="🕯 Room" />
    <header class="reset-hero">
      <p class="eyebrow">Environment</p>
      <h1 class="display">Your room is part of your <em>nervous system.</em></h1>
      <p class="reset-lede">Resets, not deep cleans. Start small, and stop when the timer rings.</p>
    </header>

    <button class="card reset-feature tappable" onClick=${() => { tap(); go(`reset/room/${featured.id}`); }}>
      <span class="reset-feature-emoji" aria-hidden="true">${featured.emoji}</span>
      <span class="card-kicker">${flowStatus(featured)}</span>
      <span class="reset-feature-title">${featured.title}</span>
      <span class="card-sub">Music on, rubbish bag, one pile, one surface, make the bed. Then stop.</span>
      <span class=${"btn sm " + (fdone ? "ghost" : "lav")}>${fdone ? "Do it again" : "Start the timer"} ${icon("chev", 16)}</span>
    </button>

    <div class="stack">
      ${others.map((f) => html`<button key=${f.id} class="reset-flow-row" onClick=${() => { tap(); go(`reset/room/${f.id}`); }}>
        <span class=${`reset-bubble tone-${f.tone}`} aria-hidden="true">${f.emoji}</span>
        <span class="reset-flow-text"><span class="reset-flow-title">${f.title}</span><span class="reset-flow-sub">${flowStatus(f)}</span></span>
        <span class="row-chev">${icon("chev", 18)}</span>
      </button>`)}
    </div>

    <button class="reset-flow-row reset-sos" onClick=${() => { tap(); go("reset/room", { recover: "1" }); }}>
      <span class="reset-bubble tone-peach" aria-hidden="true">🧺</span>
      <span class="reset-flow-text"><span class="reset-flow-title">My room exploded</span><span class="reset-flow-sub">${recNote}</span></span>
      <span class="row-chev">${icon("chev", 18)}</span>
    </button>

    <section class="section">
      <div class="section-head"><h2 class="section-title">Dopamine-safe organisation</h2><span class="muted small">Swipe</span></div>
      <div class="scroll-x reset-tips">
        ${ROOM_TIPS.map((t) => html`<article key=${t.id} class="card reset-tip">
          <span class="reset-tip-emoji" aria-hidden="true">${t.emoji}</span>
          <h3 class="reset-tip-title">${t.title}</h3>
          <p class="reset-tip-body">${t.body}</p>
        </article>`)}
      </div>
    </section>
    <p class="faint small center">Each flow earns +10 XP once a day. The calm is the real reward.</p>
  </section>`;
}

/* ───────── Room flow ───────── */
export function RoomFlowScreen({ flowId }) {
  const f = roomFlowFor(flowId);
  if (!f) return html`<${ResetMissing} back="reset/room" what="room flow" />`;
  const st = flowState(f.id);
  const done = st.done || {};
  const count = f.steps.filter((s) => done[s.id]).length;
  const finished = !!st.finishedAt;
  const h = new Date().getHours();

  async function finish() {
    await patchResetDay((r) => {
      r.room = r.room || {};
      const cur = r.room[f.id] || { done: {} };
      if (!cur.finishedAt) cur.finishedAt = new Date().toISOString();
      r.room[f.id] = cur;
      return r;
    });
    success();
    await award("room", { dedupeKey: `room:${dateKey()}:${f.id}`, label: `Room: ${f.short}` });
  }
  async function toggle(id, on) {
    await patchResetDay((r) => {
      r.room = r.room || {};
      const cur = r.room[f.id] || { done: {} };
      cur.done = { ...(cur.done || {}) };
      if (on) cur.done[id] = true; else delete cur.done[id];
      r.room[f.id] = cur;
      return r;
    });
    const now = flowState(f.id);
    if (!now.finishedAt && f.steps.every((s) => (now.done || {})[s.id])) await finish();
  }

  return html`<section class="screen reset-screen">
    <div class="reset-glow warm" aria-hidden="true"></div>
    <${ResetTop} back="reset/room" label=${`${f.emoji} Room`} />
    <header class="reset-hero">
      <p class="eyebrow">${f.minutes} minutes · ${f.steps.length} steps</p>
      <h1 class="display sm">${f.title}</h1>
      <p class="reset-lede">${f.intro}</p>
      ${f.id === "night" && h >= 6 && h < 18 && html`<p class="faint small">Best from about 9pm — but setting it up now is lovely too.</p>`}
    </header>

    <div class="card reset-timer-card">
      <${ResetTimer} id=${`room:${dateKey()}:${f.id}`} minutes=${f.minutes} />
    </div>

    <section class="section">
      <div class="section-head"><h2 class="section-title">Steps</h2><span class="muted small">${count} of ${f.steps.length}</span></div>
      <${Checklist} items=${f.steps} done=${done} onToggle=${toggle} />
    </section>

    ${finished
      ? html`<div class="card reset-done">
          <span class="reset-done-emoji" aria-hidden="true">${f.emoji}</span>
          <p class="reset-done-title">Room reset.</p>
          <p class="muted">${f.done}</p>
          <span class="tag lav">+10 XP · once a day</span>
          <div class="reset-after">
            <button class="btn soft reset-soft-lav" onClick=${() => go("reset/room")}>Another flow</button>
            <button class="btn ghost" onClick=${() => go("reset")}>Back to Reset</button>
          </div>
        </div>`
      : html`<div class="stack tight">
          <button class="btn lg block sage" disabled=${!count} onClick=${finish}>That's enough — room reset ✓</button>
          <p class="faint small center">${count ? "Stop whenever. Whatever you did counts." : "Tick one step — even the music counts."}</p>
        </div>`}
  </section>`;
}

/** Warm not-found for a mistyped deep link. */
export function ResetMissing({ back = "reset", what = "page" }) {
  return html`<section class="screen reset-screen">
    <${ResetTop} back=${back} />
    <div class="card reset-done">
      <span class="reset-done-emoji" aria-hidden="true">🌿</span>
      <p class="reset-done-title">That ${what} wandered off.</p>
      <p class="muted">No harm done. Let's start from somewhere calm.</p>
      <button class="btn lav" onClick=${() => go(back)}>Take me back</button>
    </div>
  </section>`;
}
