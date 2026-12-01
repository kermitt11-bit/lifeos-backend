// Life Bloom — app shell.
// Boot → (onboarding) → topbar + routed screen + floating tab bar.
// Screens are lazy-loaded; if one fails, only that screen shows a fallback.

import { html, render, useState, useEffect, Component } from "./lib/ui.js";
import { state, load, subscribeAll, setPrefs, upsertMany, updateDay, upsert } from "./lib/store.js";
import { route, go } from "./lib/router.js";
import { toasts, toast } from "./lib/toast.js";
import { icon } from "./lib/icons.js";
import { award } from "./lib/bloom.js";
import { dateKey, uuid } from "./lib/utils.js";
import { shouldShowIOSHint, dismissIOSHint } from "./lib/install.js";

const TABS = [
  { id: "home", label: "Home", ico: "home" },
  { id: "plan", label: "Plan", ico: "plan" },
  { id: "food", label: "Food", ico: "food" },
  { id: "move", label: "Move", ico: "move" },
  { id: "joy",  label: "Joy",  ico: "joy" },
  { id: "me",   label: "Me",   ico: "me" },
];

/** route → [module path, export name] */
function resolve(path) {
  const [a, b] = path;
  if (a === "food" && b === "kitchen") return ["./views/kitchen.js", "KitchenView"];
  if (a === "me" && b) {
    const map = {
      bloom: ["./views/bloom.js", "BloomView"], reviews: ["./views/reviews.js", "ReviewsView"],
      health: ["./views/health.js", "HealthView"], habits: ["./views/habits.js", "HabitsView"],
      journal: ["./views/journal.js", "JournalView"], goals: ["./views/goals.js", "GoalsView"],
      settings: ["./views/settings.js", "SettingsView"],
    };
    if (map[b]) return map[b];
  }
  const top = {
    home: ["./views/home.js", "HomeView"], plan: ["./views/plan.js", "PlanView"],
    food: ["./views/food.js", "FoodView"], move: ["./views/move.js", "MoveView"],
    joy: ["./views/joy.js", "JoyView"], me: ["./views/me.js", "MeView"],
    reset: ["./views/reset.js", "ResetView"], ask: ["./views/ask.js", "AskView"],
  };
  return top[a] || top.home;
}

const moduleCache = new Map();
function LazyScreen({ path, query }) {
  const [modPath, exportName] = resolve(path);
  const [, force] = useState(0);
  const entry = moduleCache.get(modPath);
  useEffect(() => {
    if (moduleCache.has(modPath)) return;
    moduleCache.set(modPath, { loading: true });
    import(modPath)
      .then((m) => moduleCache.set(modPath, { mod: m }))
      .catch((err) => { console.error(err); moduleCache.set(modPath, { err }); })
      .finally(() => force((n) => n + 1));
  }, [modPath]);
  if (!entry || entry.loading) return html`<div class="boot-inner module-fallback"><div class="boot-flower">🌸</div></div>`;
  if (entry.err) return html`<${ScreenError} err=${entry.err} retry=${() => { moduleCache.delete(modPath); force((n) => n + 1); }} />`;
  const View = entry.mod[exportName];
  if (!View) return html`<${ScreenError} err=${new Error(`${exportName} missing in ${modPath}`)} />`;
  return html`<${Guard} key=${path.join("/")}><${View} path=${path} query=${query} /></${Guard}>`;
}

function ScreenError({ err, retry }) {
  return html`<div class="card module-fallback">
    <div class="empty-emoji">🌧</div>
    <p class="empty-title">This room needs a tidy</p>
    <p class="muted small">Everything else still works. ${String(err?.message || err).slice(0, 140)}</p>
    <div class="row-flex" style="justify-content:center;margin-top:12px">
      ${retry && html`<button class="btn sm" onClick=${retry}>Try again</button>`}
      <button class="btn sm ghost" onClick=${() => go("home")}>Go home</button>
    </div>
  </div>`;
}

/** Error boundary so a render error in one screen can't blank the app. */
class Guard extends Component {
  constructor() { super(); this.state = { err: null }; }
  componentDidCatch(err) { console.error(err); this.setState({ err }); }
  render() { return this.state.err ? html`<${ScreenError} err=${this.state.err} retry=${() => this.setState({ err: null })} />` : this.props.children; }
}

/* ───────── deep links (iOS Shortcuts → Apple Health, JustFit, etc.) ─────────
   #/import?steps=6400&sleep=7.5&water=1250&workout=Pilates&minutes=30 */
async function handleImport(q) {
  const patch = {};
  if (q.steps) patch.steps = Math.round(Number(q.steps));
  if (q.sleep) patch.sleepH = Math.round(Number(q.sleep) * 10) / 10;
  if (q.water) patch.waterMl = Math.round(Number(q.water));
  if (Object.keys(patch).length) await updateDay(patch, q.date || dateKey());
  if (q.workout || q.minutes) {
    await upsert("workouts", {
      id: uuid(), date: q.date || dateKey(), name: q.workout || "Workout",
      minutes: Number(q.minutes) || 0, kcal: Number(q.kcal) || null, source: q.source || "shortcut", done: true,
    });
    await award("move", { dedupeKey: `import-move:${q.date || dateKey()}:${q.workout || ""}` , silent: true });
  }
  toast(`Synced ${[patch.steps && "steps", patch.sleepH && "sleep", patch.waterMl && "water", q.workout && "workout"].filter(Boolean).join(", ") || "nothing new"} ✨`);
  go("home");
}

/* ───────── first-run defaults ───────── */
async function seedDefaults() {
  if (state.habits.value.length) return;
  const now = new Date().toISOString();
  await upsertMany("habits", [
    { name: "Water before phone", icon: "💧", color: "#6E93B5", frequency: "daily", targetPerWeek: 7, description: "A glass of water before you scroll.", createdAt: now },
    { name: "Daylight in my eyes", icon: "☀️", color: "#C9A44A", frequency: "daily", targetPerWeek: 5, description: "Curtains open, 2 minutes by the window.", createdAt: now },
    { name: "10-minute room reset", icon: "🕯", color: "#A08B6E", frequency: "daily", targetPerWeek: 5, description: "Your room is part of your nervous system.", createdAt: now },
    { name: "Move my body", icon: "🌿", color: "#4D6B56", frequency: "daily", targetPerWeek: 5, description: "Any movement counts. A walk counts.", createdAt: now },
    { name: "Joy time", icon: "🎨", color: "#8A78BF", frequency: "daily", targetPerWeek: 4, description: "15 minutes on something just for me.", createdAt: now },
  ]);
}

/* ───────── shell ───────── */
function App() {
  const [, force] = useState(0);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    const off = subscribeAll(() => force((n) => n + 1));
    // Shortcut deep links can arrive while the app is already open (hash change only).
    const maybeImport = (r) => {
      if (r.path[0] === "import" && state.ready.value && state.prefs.value.hasOnboarded) handleImport(r.query);
    };
    const offR = route.subscribe((r) => { force((n) => n + 1); maybeImport(r); });
    const offT = toasts.subscribe(() => force((n) => n + 1));
    load().then(() => maybeImport(route.value));
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (shouldShowIOSHint()) setTimeout(() => setHint(true), 2500);
    return () => { off(); offR(); offT(); };
  }, []);

  useEffect(() => {
    const t = state.prefs.value.themePref;
    if (t === "light" || t === "dark") document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() || "#F7F2EB";
  }, [state.prefs.value.themePref]);

  if (!state.ready.value) return html`<div class="boot"><div class="boot-inner"><div class="boot-flower">🌸</div><p class="boot-word">blooming…</p></div></div>`;
  if (!state.prefs.value.hasOnboarded) return html`<${Onboarding} />`;

  const { path, query } = route.value;
  const tab = path[0] === "import" ? "home" : path[0];
  const name = (state.prefs.value.userName || "").trim();

  return html`
    <div class="shell">
      <header class="topbar no-print">
        <button class="brand" onClick=${() => go("home")} aria-label="Home">
          <span class="brand-mark">${icon("leaf", 20)}</span>
          <span><div class="brand-name">${name ? `${name} OS` : "Life Bloom"}</div><div class="brand-sub">${name ? "life bloom" : "your soft system"}</div></span>
        </button>
        <div class="top-actions">
          <button class="pill-btn lav" onClick=${() => go("reset")} aria-label="Reset">${icon("moon", 16)} Reset</button>
          <button class="pill-btn" onClick=${() => go("ask")} aria-label="Ask">${icon("spark", 16)} Ask</button>
        </div>
      </header>

      <main class="main" id="main">
        ${path[0] === "import" ? html`<div class="boot-inner module-fallback"><div class="boot-flower">🌸</div><p class="muted">Syncing…</p></div>`
          : html`<${LazyScreen} path=${path} query=${query} />`}
      </main>

      <nav class="tabbar no-print" aria-label="Main">
        ${TABS.map((t) => html`
          <button key=${t.id} class=${"tab " + (tab === t.id ? "on" : "")} onClick=${() => go(t.id)} aria-current=${tab === t.id ? "page" : null}>
            ${icon(t.ico, 22)}<span>${t.label}</span>
          </button>`)}
      </nav>

      <div class="toasts" aria-live="polite">
        ${toasts.value.map((t) => html`<div key=${t.id} class=${"toast " + (t.tone || "")}>${t.icon && html`<span>${t.icon}</span>`}${t.text}</div>`)}
      </div>

      ${hint && html`<div class="install-hint"><div class="card pad-sm">
        <div class="row-flex between"><strong class="serif">Keep me on your home screen</strong><button class="link muted" onClick=${() => { dismissIOSHint(); setHint(false); }}>Not now</button></div>
        <p class="muted small" style="margin-top:6px">Tap <span class="ios-share">${icon("share", 14)}</span> Share, then <strong>Add to Home Screen</strong>. It opens full-screen, works offline and remembers everything.</p>
      </div></div>`}
    </div>`;
}

function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const pages = [
    { art: "🌸", kicker: "Welcome", title: html`A soft <em>landing.</em>`, body: "Everything here stays on your phone. No accounts, no setup — it just saves and remembers." },
    { art: "🌤", kicker: "How it works", title: html`What version of today are <em>we running?</em>`, body: "Full flow, soft day, battery saver or minimum viable day. The plan bends; it never breaks. Off days get a recovery path, never a guilt trip." },
    { art: "🌿", kicker: "One last thing", title: html`What shall we <em>call you?</em>`, body: "" },
  ];
  const p = pages[step];
  const last = step === pages.length - 1;
  async function finish() {
    await setPrefs({ userName: name.trim(), hasOnboarded: true });
    await seedDefaults();
    await award("checkin", { label: "First step", xp: 10, dedupeKey: "first-step" });
    if (route.value.path[0] === "import") handleImport(route.value.query); else go("home");
  }
  return html`<div class="onboard">
    <div class="onboard-art"><span class="boot-flower">${p.art}</span></div>
    <div class="onboard-card" key=${step}>
      <p class="eyebrow">${p.kicker}</p>
      <h1 class="display sm">${p.title}</h1>
      ${p.body && html`<p class="muted">${p.body}</p>`}
      ${last && html`<input placeholder="Your name" value=${name} autofocus onInput=${(e) => setName(e.target.value)}
        onKeyDown=${(e) => e.key === "Enter" && finish()} />`}
      <div class="dots">${pages.map((_, i) => html`<span class=${i === step ? "on" : ""}></span>`)}</div>
      <button class="btn lg block sage" onClick=${() => (last ? finish() : setStep(step + 1))}>${last ? "Begin ✨" : "Next"}</button>
      ${!last && html`<button class="link muted center" onClick=${() => setStep(pages.length - 1)}>Skip</button>`}
    </div>
  </div>`;
}

render(html`<${App} />`, document.getElementById("app"));
