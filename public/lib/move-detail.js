// Move — one workout (#/move/<id>): why it's good, the moves with doses and
// form cues, guided mode (one move at a time, timer where the dose is timed),
// mark done → workouts + XP + a little celebration. ★ favourite.

import { html, useState, useEffect } from "./ui.js";
import { state, remove } from "./store.js";
import { go } from "./router.js";
import { icon } from "./icons.js";
import { tap, success } from "./haptic.js";
import { toast } from "./toast.js";
import { streakOf } from "./bloom.js";
import { SubHeader, Section, Timer, Empty } from "./components.js";
import { dateKey, energyFor, pickDaily } from "./utils.js";
import { workoutById, modeFor, doseSeconds, hairPlan, WORKOUTS } from "./move-data.js";
import { Sweat, FocusTags, ModeTag, WorkoutRow, tCls, toneOf, kitLabel, WHERE_LABEL, isFav, toggleFav, doneOn } from "./move-ui.js";
import { completeWorkout } from "./move-log.js";

/** Timer takes minutes; pick the nearest whole-second value that survives ×60 exactly. */
function timerMinutes(secs) {
  for (let d = 0; d < 6; d++) for (const s of [secs + d, secs - d]) if (s > 0 && (s / 60) * 60 === s) return s / 60;
  return secs / 60;
}
const scrollTop = () => requestAnimationFrame(() => window.scrollTo({ top: 0 }));

export function WorkoutDetail({ id, query = {} }) {
  const w = workoutById(id);
  const [view, setView] = useState(query.guided === "1" ? "guided" : "detail"); // detail | guided | done
  const [doneMinutes, setDoneMinutes] = useState(null);
  useEffect(() => { scrollTop(); }, [view]);

  if (!w) {
    return html`<section class="screen">
      <${SubHeader} title="Move" backTo="move" />
      <div class="card"><${Empty} emoji="🌿" title="That workout has wandered off"
        sub="It might have been renamed. There are plenty more waiting." action="Back to Move" onAction=${() => go("move")} /></div>
    </section>`;
  }

  async function finish(minutes) {
    await completeWorkout(w, { minutes });
    success();
    setDoneMinutes(minutes || w.minutes);
    setView("done");
  }

  if (view === "guided") return html`<${Guided} w=${w} onExit=${() => setView("detail")} onDone=${finish} />`;
  if (view === "done") return html`<${Celebrate} w=${w} minutes=${doneMinutes} />`;
  return html`<${Detail} w=${w} onStart=${() => { tap(); setView("guided"); }} onDone=${() => finish()} />`;
}

function Detail({ w, onStart, onDone }) {
  const m = modeFor(w.mode);
  const fav = isFav(w.id);
  const done = doneOn(w.id);
  const hair = hairPlan(state.prefs.value.washDay);
  const energy = energyFor(w.energy);
  const similar = WORKOUTS.filter((x) => x.mode === w.mode && x.id !== w.id && !x.rest).slice(0, 3);
  const todayRec = state.workouts.value.find((r) => r.refId === w.id && String(r.date).slice(0, 10) === dateKey());

  const hairNote = w.sweat === "high"
    ? (hair.sweatOk ? `Sweaty one — and today's ${hair.today === "wash" ? "wash day" : "the day before wash day"}, so perfect timing. 💦`
      : `This one's sweaty. Best on ${hair.washLabel} or ${hair.eveLabel} — or pineapple your curls, satin scrunchie, and go anyway.`)
    : w.sweat === "low" ? "Low sweat — curl-friendly any day of the week. 🌿" : "";

  return html`<section class=${"screen move-detail " + tCls(m.tone)}>
    <${SubHeader} title=${m.label} italic="session" backTo="move"
      right=${html`<button class=${"icon-btn move-fav " + (fav ? "on" : "")} aria-label=${fav ? "Remove favourite" : "Favourite"}
        aria-pressed=${fav} onClick=${() => { tap(); toggleFav(w.id); }}>${icon("star", 19)}</button>`} />

    <div class="move-hero-card">
      <div class="move-hero-top">
        <span class="move-hero-emoji">${w.emoji}</span>
        <${ModeTag} mode=${w.mode} />
      </div>
      <h1 class="move-hero-title">${w.name}</h1>
      <div class="move-meta">
        <span class="move-pill">${icon("clock", 15)} ${w.minutes} min</span>
        <span class="move-pill">${energy.emoji} ${energy.label} energy</span>
        <span class="move-pill"><${Sweat} level=${w.sweat} label=${true} /></span>
        <span class="move-pill">${WHERE_LABEL[w.where]} · ${kitLabel(w)}</span>
      </div>
      <${FocusTags} focus=${w.focus} />
      ${done && html`<p class="move-done-badge">${icon("check", 16)} Done today — lovely.</p>`}
    </div>

    <div class="card move-why">
      <p class="card-kicker">✨ Why it's good</p>
      <p>${w.why}</p>
      ${hairNote && html`<p class="move-hairnote">👩🏽‍🦱 ${hairNote}</p>`}
    </div>

    <${Section} title="The session" hint=${`${w.exercises.length} moves`}>
      <ol class="move-exlist">
        ${w.exercises.map((e, k) => html`<li key=${k} class="move-ex">
          <span class="move-ex-num">${k + 1}</span>
          <div class="move-ex-body">
            <div class="move-ex-top">
              <strong class="move-ex-name">${e.name}</strong>
              <span class="move-dose">${doseSeconds(e.dose) ? icon("timer", 12) : ""}${e.dose}</span>
            </div>
            ${e.cue && html`<p class="move-ex-cue">${e.cue}</p>`}
          </div>
        </li>`)}
      </ol>
    </${Section}>

    <div class="move-actions">
      <button class="btn sage lg block" onClick=${onStart}>${icon("timer", 18)} Start guided</button>
      ${done
        ? html`<div class="move-done-row"><span class="tag sage">${icon("check", 14)} Logged for today</span>
            <button class="link muted small" onClick=${async () => { if (todayRec) { await remove("workouts", todayRec.id); toast("Unlogged — no stress"); } }}>Undo</button></div>`
        : html`<button class="btn ghost block" onClick=${onDone}>${icon("check", 18)} I did this — mark done</button>`}
      <p class="muted xs center">Listen to your body. Swap, shorten or skip any move — it all still counts.</p>
    </div>

    ${similar.length > 0 && html`<${Section} title="More like this">
      <div class="stack tight">${similar.map((x) => html`<${WorkoutRow} key=${x.id} w=${x} />`)}</div>
    </${Section}>`}
  </section>`;
}

function Guided({ w, onExit, onDone }) {
  const [i, setI] = useState(0);
  const exs = w.exercises;
  const e = exs[i];
  const secs = doseSeconds(e.dose);
  const last = i === exs.length - 1;
  const go2 = (n) => { tap(); setI(Math.max(0, Math.min(exs.length - 1, n))); };
  const early = () => onDone(Math.max(5, Math.round((w.minutes * (i + 1)) / exs.length)));

  return html`<section class=${"screen move-guided " + tCls(toneOf(w))}>
    <div class="move-guided-top">
      <button class="link muted" onClick=${onExit}>${icon("x", 16)} Exit</button>
      <span class="move-guided-title">${w.emoji} ${w.name}</span>
      <span class="small muted">${i + 1} / ${exs.length}</span>
    </div>
    <div class="move-guided-dots" aria-hidden="true">${exs.map((_, k) => html`<span key=${k} class=${k < i ? "past" : k === i ? "on" : ""}></span>`)}</div>

    <div class="move-guided-card" key=${i}>
      <p class="kicker">${last ? "Last one" : i === 0 ? "First up" : "Now"}</p>
      <h2 class="move-guided-name">${e.name}</h2>
      <p class="move-guided-dose">${e.dose}</p>
      ${e.cue && html`<p class="move-guided-cue">${e.cue}</p>`}
      ${secs && html`<div class="move-guided-timer">
        <${Timer} key=${"t" + i} minutes=${timerMinutes(secs)} label="Start timer"
          onDone=${() => { success(); toast(last ? "Last one done ✨" : "Nice. Next when you're ready 🌿"); }} />
      </div>`}
    </div>

    ${!last && html`<p class="move-guided-next">Up next · <strong>${exs[i + 1].name}</strong> · ${exs[i + 1].dose}</p>`}

    <div class="move-guided-nav">
      <button class="btn ghost" disabled=${i === 0} onClick=${() => go2(i - 1)}>${icon("back", 18)} Back</button>
      ${last
        ? html`<button class="btn sage lg" onClick=${() => onDone()}>Done 🌸</button>`
        : html`<button class="btn lg" onClick=${() => go2(i + 1)}>Next ${icon("chev", 18)}</button>`}
    </div>
    ${!last && html`<button class="link muted small center" onClick=${early}>Finish here — it still counts</button>`}
  </section>`;
}

const CHEERS = [
  "That counts. Every single minute of it.",
  "You kept a promise to yourself today.",
  "Consistency over intensity — and you just showed up.",
  "Your future self says thank you.",
  "Done is better than perfect. And this was lovely.",
  "Gently, consistently. That's exactly how bodies change.",
];

function Celebrate({ w, minutes }) {
  const streak = streakOf("move");
  const sweaty = w.sweat === "high";
  return html`<section class=${"screen " + tCls(toneOf(w))}>
    <div class="card move-celebrate gradient-dawn">
      <div class="move-celebrate-burst" aria-hidden="true"><span>🌸</span><i>✨</i><i>🌿</i><i>✨</i></div>
      <p class="eyebrow">${w.name} · ${minutes || w.minutes} min</p>
      <h1 class="display sm">You moved <em>today.</em></h1>
      <p class="move-celebrate-line">${pickDaily(CHEERS, w.id)}</p>
      ${streak > 1 && html`<p class="tag sage">🌿 ${streak}-day movement streak (a soft one — rest days are built in)</p>`}
      <div class="move-celebrate-tips">
        <p>🥛 Protein at your next meal helps your muscles rebuild — that's where the toning quietly happens.</p>
        ${sweaty ? html`<p>💦 Sweaty one! Co-wash or rinse your curls if they need it, or refresh with a damp scrunch.</p>`
          : html`<p>💧 Big glass of water, and a stretch if anything feels tight.</p>`}
      </div>
      <button class="btn sage lg block" onClick=${() => go("move")}>Back to Move</button>
      <button class="link muted" onClick=${() => go("home")}>What's next today?</button>
    </div>
  </section>`;
}
