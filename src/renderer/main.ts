/**
 * Chispa Agent renderer: page start. Loads the config, the skin and the session, then plays the replay
 * (or shows one preview frame). Reads safe events only. No network request outside the local server.
 */
import { DEFAULT_CONFIG, parseConfig, type CaptionLevel, type Config } from "../core/config";
import { parseSessionJsonl, type SafeEvent } from "../core/events";
import type { ReplayOptions } from "../core/replay";
import { Controls, type ControlHandlers, type ControlState, type SpeedChoice } from "./controls";
import { parseParams } from "./params";
import { Player } from "./player";
import { CAPTION_HOLD_MS, Hold, PRIORITY_HOLD_MS, STATE_HOLD_MS } from "./hold";
import { previewSnapshot } from "./preview";
import { DEFAULT_SKIN, loadSkin, type LoadedSkin } from "./skinLoader";
import { SKIN_NAME } from "./skinManifest";
import { Stage, fatalStage, type Layout, type StepsView } from "./stage";
import {
  deriveView, elapsedText, makeAvatar, progressInfo,
  type AvatarView, type CaptionView, type StageView,
} from "./view";

type PublicState = "loading" | "waiting" | "playing" | "paused" | "ended";

/** Read-only numbers for QA timing. No session data in it. */
let pubState: PublicState = "loading";
let pubWall = 0;
let pubDuration = 0;
Object.defineProperty(window, "__chispa", {
  value: Object.freeze({
    get state(): PublicState { return pubState; },
    get wallMs(): number { return pubWall; },
    get durationMs(): number { return pubDuration; },
  }),
  enumerable: true,
});

const params = parseParams(location.search);
const notes: string[] = [...params.notes];
const previewMode = params.preview !== undefined;
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const reducedNow = (): boolean => params.motionOff || motionQuery.matches;

function fmtClock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// ---------- UI state (control bar and record view) ----------
const ui: ControlState = {
  playLabel: "Pause",
  speed: params.fit !== undefined ? { kind: "fit" } : { kind: "speed", speed: params.speed },
  fitSeconds: params.fit ?? 60,
  layout: params.layout,
  level: 1,
  time: previewMode ? "" : "Loading…",
  notes,
};
let recView = params.rec;
const locked = params.rec && params.lock;
let controls: Controls | null = null;
let stage: Stage | null = null;
let cursorTimer = 0;

const handlers: ControlHandlers = {
  playPause: () => app.playPause(),
  restart: () => app.restart(),
  speed: (s) => app.setSpeed({ kind: "speed", speed: s }),
  fit: (n) => { ui.fitSeconds = n; app.setSpeed({ kind: "fit" }); },
  fitSeconds: (n) => { ui.fitSeconds = n; if (ui.speed.kind === "fit") app.setSpeed({ kind: "fit" }); },
  layout: (l) => { ui.layout = l; applyLayout(); syncControls(); },
  level: (l) => app.setLevel(l),
  record: () => enterRec(),
};

function syncControls(): void { controls?.set(ui); }
function mountControls(): void {
  if (controls) return;
  controls = new Controls(handlers, previewMode, ui);
  controls.mount(document.body);
}
function enterRec(): void {
  recView = true;
  document.body.classList.add("rec");
  controls?.destroy();
  controls = null;
  bumpCursor();
}
function leaveRec(): void {
  if (locked || !recView) return;
  recView = false;
  document.body.classList.remove("rec", "cursor-hidden");
  window.clearTimeout(cursorTimer);
  mountControls();
}
function bumpCursor(): void {
  if (!recView) return;
  document.body.classList.remove("cursor-hidden");
  window.clearTimeout(cursorTimer);
  cursorTimer = window.setTimeout(() => { if (recView) document.body.classList.add("cursor-hidden"); }, 2000);
}

function resolveLayout(): Layout {
  if (ui.layout === "vertical" || ui.layout === "wide") return ui.layout;
  return window.innerHeight >= window.innerWidth ? "vertical" : "wide";
}
function applyLayout(): void { stage?.setLayout(resolveLayout()); }

// ---------- app (filled in after load) ----------
interface App {
  playPause(): void;
  restart(): void;
  setSpeed(s: SpeedChoice): void;
  setLevel(l: CaptionLevel): void;
}
let app: App = { playPause() {}, restart() {}, setSpeed() {}, setLevel() {} };

async function fetchConfig(): Promise<Config> {
  try {
    const r = await fetch("/chispa.config.json", { cache: "no-store" });
    if (!r.ok) throw new Error("no config");
    const res = parseConfig(JSON.parse(await r.text()));
    if (res.ok) return res.config;
    notes.push("The settings file has a mistake. The standard settings are used.");
  } catch {
    notes.push("The settings file could not be read. The standard settings are used.");
  }
  return DEFAULT_CONFIG;
}

async function loadSkinWithFallback(name: string): Promise<LoadedSkin | null> {
  const wanted = SKIN_NAME.test(name) ? name : DEFAULT_SKIN;
  try {
    return await loadSkin(wanted);
  } catch (e) {
    console.warn("skin did not load", wanted, e instanceof Error ? e.message : "");
    if (wanted !== DEFAULT_SKIN) {
      notes.push("The chosen look could not load. The standard look shows.");
      try {
        return await loadSkin(DEFAULT_SKIN);
      } catch (e2) {
        console.warn("standard skin did not load", e2 instanceof Error ? e2.message : "");
      }
    }
    return null;
  }
}

async function fetchSession(name: string): Promise<string | null> {
  try {
    const r = await fetch(`/session/${name}`, { cache: "no-store" });
    if (!r.ok) return null;
    return await r.text();
  } catch {
    return null;
  }
}

function setPublic(state: PublicState, wall: number, duration: number): void {
  pubState = state;
  pubWall = wall;
  pubDuration = duration;
}

function hookPage(): void {
  window.addEventListener("resize", () => { if (ui.layout === "auto") applyLayout(); });
  motionQuery.addEventListener("change", () => stage?.setMotion(reducedNow()));
  document.addEventListener("pointermove", bumpCursor);

  let clickTimer = 0;
  document.addEventListener("click", () => {
    if (!recView) return;
    if (clickTimer) {
      window.clearTimeout(clickTimer);
      clickTimer = 0;
      leaveRec(); // double tap
      return;
    }
    clickTimer = window.setTimeout(() => { clickTimer = 0; app.playPause(); }, 280);
  });

  document.addEventListener("keydown", (e) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case " ": e.preventDefault(); app.playPause(); break;
      case "Home": app.restart(); break;
      case "1": app.setSpeed({ kind: "speed", speed: 1 }); break;
      case "2": app.setSpeed({ kind: "speed", speed: 4 }); break;
      case "3": app.setSpeed({ kind: "speed", speed: 16 }); break;
      case "f": case "F": app.setSpeed({ kind: "fit" }); break;
      case "h": case "H": if (recView) leaveRec(); else enterRec(); break;
      case "Escape": leaveRec(); break;
      default: break;
    }
  });
  // A button must not also click on Space (the key already did the action).
  document.addEventListener("keyup", (e) => {
    if (e.key === " " && (e.target as HTMLElement | null)?.tagName === "BUTTON") e.preventDefault();
  });
}

function makeStepsView(v: StageView, sessionMs: number, ended: boolean): StepsView {
  if (v.progress) {
    const p = progressInfo(v.progress, v.ended);
    return { kind: "pips", on: p.on, total: Math.max(1, Math.floor(v.progress.total)), text: p.text };
  }
  return { kind: "time", text: elapsedText(sessionMs, ended) };
}

async function start(): Promise<void> {
  hookPage();
  if (!recView) mountControls();

  const config = await fetchConfig();
  ui.level = params.level ?? config.captionLevel;
  let level: CaptionLevel = ui.level;

  const skin = await loadSkinWithFallback(config.skin);
  if (!skin) {
    fatalStage(document.body);
    notes.push("The look files could not load.");
    ui.time = "";
    syncControls();
    setPublic("ended", 0, 0);
    return;
  }

  const st = new Stage(document.body, skin, config.colours as Record<string, unknown>);
  stage = st;
  for (const [k, v] of st.tokens) document.documentElement.style.setProperty(k, v);
  if (st.coloursIgnored) notes.push("A colour in the settings was ignored.");
  st.setMotion(reducedNow());
  st.setLevel(level);
  applyLayout();

  // ---------- preview mode: one frozen frame ----------
  if (previewMode) {
    const show = (): void => {
      const v = deriveView(previewSnapshot(params, level, config.goal));
      st.setName(v.name);
      st.setAvatar(v.avatar);
      st.setCaption(v.caption);
      st.setGoal(v.goal);
      st.setSteps(makeStepsView(v, 0, v.ended));
      st.setHelpers(v.helperCount, v.helperFocus, level);
    };
    show();
    st.setReady();
    ui.time = "";
    syncControls();
    setPublic("paused", 0, 0);
    app = {
      playPause() {}, restart() {}, setSpeed() {},
      setLevel(l) { level = l; ui.level = l; st.setLevel(l); show(); syncControls(); },
    };
    return;
  }

  // ---------- session ----------
  const sessionName = params.session ?? config.session;
  const text = await fetchSession(sessionName);
  let events: SafeEvent[] = [];
  let skipped = 0;
  if (text === null) notes.push("This session was not found.");
  else {
    const parsed = parseSessionJsonl(text);
    events = parsed.events;
    skipped = parsed.errors.length;
    const lines = `${skipped} ${skipped === 1 ? "line" : "lines"} skipped`;
    if (events.length === 0) notes.push(skipped > 0 ? `${lines}. Nothing to show.` : "This session has no events.");
    else if (skipped > 0) notes.push(lines);
  }

  const idleView = (): StageView => {
    const cap: CaptionView | null = level === 0 ? null : { text: "No work to show yet", said: false, by: null, key: "none|empty", priority: false };
    return {
      avatar: makeAvatar("idle", null, null), caption: cap, name: null, goal: config.goal,
      progress: null, ended: false, helperCount: 0, helperFocus: false,
    };
  };

  if (events.length === 0) {
    const show = (): void => {
      const v = idleView();
      st.setName(null);
      st.setAvatar(v.avatar);
      st.setCaption(v.caption);
      st.setGoal(v.goal);
      st.setSteps({ kind: "none" });
      st.setHelpers(0, false, level);
    };
    show();
    st.setReady();
    ui.time = "";
    syncControls();
    setPublic("ended", 0, 0);
    app = {
      playPause() {}, restart() {}, setSpeed() {},
      setLevel(l) { level = l; ui.level = l; st.setLevel(l); show(); syncControls(); },
    };
    return;
  }

  // ---------- replay ----------
  const optsOf = (s: SpeedChoice): ReplayOptions => (s.kind === "fit" ? { fitSeconds: ui.fitSeconds } : { speed: s.speed });
  const player = new Player(events, { goal: config.goal, captionLevel: level, agents: config.agents }, optsOf(ui.speed));

  const stateHold = new Hold<AvatarView>({
    key: (a) => a.key, priority: (a) => a.priority, holdMs: (a) => (a.priority ? PRIORITY_HOLD_MS : STATE_HOLD_MS),
  });
  const capHold = new Hold<CaptionView | null>({
    key: (c) => c?.key ?? "", priority: (c) => !!c && c.priority, holdMs: () => CAPTION_HOLD_MS,
  });

  let needReset = true;
  let lastAvKey = "";
  let lastElapsedAt = -Infinity;
  let lastElapsed = "";
  let lastEnded = false;
  let delayTimer = 0;

  const label = (): string => (player.state === "ended" ? "Play again" : player.state === "playing" ? "Pause" : "Play");

  app = {
    playPause() {
      window.clearTimeout(delayTimer);
      if (player.state === "ended") { this.restart(); return; }
      if (player.state === "waiting") needReset = true;
      player.toggle();
    },
    restart() {
      window.clearTimeout(delayTimer);
      player.restart();
      st.buildAvatar();
      lastAvKey = "";
      lastElapsedAt = -Infinity;
      needReset = true;
      player.play();
    },
    setSpeed(s) {
      ui.speed = s;
      player.setOptions(optsOf(s));
      syncControls();
    },
    setLevel(l) {
      level = l;
      ui.level = l;
      st.setLevel(l);
      player.setLevel(l);
      needReset = true;
      syncControls();
    },
  };

  function frame(now: number): void {
    requestAnimationFrame(frame);
    try {
      const r = player.tick(now);
      const v = deriveView(r.snapshot);
      if (needReset) {
        stateHold.reset(v.avatar, now);
        capHold.reset(v.caption, now);
        needReset = false;
      } else {
        for (const s of r.passed) {
          const pv = deriveView(s);
          stateHold.observe(pv.avatar);
          capHold.observe(pv.caption);
        }
        stateHold.observe(v.avatar);
        capHold.observe(v.caption);
      }
      const av = stateHold.tick(now) ?? v.avatar;
      const cap = capHold.tick(now) ?? null;

      if (av.key !== lastAvKey) {
        lastAvKey = av.key;
        st.setAvatar(av);
      }
      st.setName(v.name);
      st.setCaption(cap);
      st.setGoal(v.goal);
      st.setHelpers(v.helperCount, v.helperFocus, level);

      const ended = v.ended;
      if (v.progress) st.setSteps(makeStepsView(v, r.sessionMs, ended));
      else if (now - lastElapsedAt >= 1000 || ended !== lastEnded) {
        lastElapsedAt = now;
        lastEnded = ended;
        lastElapsed = elapsedText(r.sessionMs, ended);
        st.setSteps({ kind: "time", text: lastElapsed });
      }
      st.setReady();

      setPublic(player.state, player.wallMs, player.durationMs);
      ui.playLabel = label();
      controls?.setPlayLabel(ui.playLabel);
      controls?.setTime(`${fmtClock(player.wallMs)} / ${fmtClock(player.durationMs)}`);
    } catch (e) {
      // A failed frame keeps the previous frame.
      console.warn("frame skipped", e instanceof Error ? e.message : "");
    }
  }

  ui.time = `0:00 / ${fmtClock(player.durationMs)}`;
  syncControls();
  setPublic("waiting", 0, player.durationMs);
  requestAnimationFrame(frame);

  if (!params.rec) player.play();
  else if (params.delay !== undefined) delayTimer = window.setTimeout(() => { needReset = true; player.play(); }, params.delay * 1000);
}

start().catch((e: unknown) => {
  console.warn("start failed", e instanceof Error ? e.message : "");
  setPublic("ended", 0, 0);
});

