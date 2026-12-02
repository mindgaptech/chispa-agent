/**
 * Story engine (requirements sections 7, 8, 8a). Safe events in, a snapshot out.
 *
 * Pure and deterministic: no timers, no clock, no DOM. The caller moves time by passing the session
 * time to {@link Engine.snapshot}. Apply the events with `t <= now` in order, then take the snapshot
 * (see {@link snapshotAt} for a helper that does this from scratch).
 */
import type { Action, SafeEvent } from "./events";
import type { CaptionLevel, Config } from "./config";

/** The eight avatar states (section 8). */
export type AvatarState = "idle" | "thinks" | "acts" | "speaks" | "waits" | "success" | "setback" | "done";

/** The object the avatar shows: an action of section 7. `ask_human` is also the object for `waits`. */
export type ShownAction = Action;

/** No event for this long (session ms): the agent shows `idle`, unless it is `done` or `waits`. */
export const IDLE_AFTER_MS = 10_000;
/** `success` is shown for this long after the event, then the agent is `idle` until its next event. */
export const SUCCESS_HOLD_MS = 3_000;
/** `setback` is shown for this long after the event (longer, so the caption can be read), then `idle`. */
export const SETBACK_HOLD_MS = 4_000;
/** `speaks` is shown for this long after a `say` event, then `idle`. A level 2 caption lasts as long. */
export const SPEAKS_HOLD_MS = 6_000;
/**
 * Minimum time (session ms) that an agent keeps the focus before another agent can take it.
 * This stops the focus from jumping when two agents give important events close together.
 * A change that was held back happens as soon as the hold has passed, if the newest important
 * event is still from another agent.
 */
export const FOCUS_HOLD_MS = 2_000;

/** Section 7 caption templates for the acts. Level 1 and 2 use them. */
export const ACTION_CAPTIONS: Readonly<Record<Action, string>> = {
  read: "Reads a document",
  look: "Looks for something",
  browse: "Looks on the internet",
  write: "Writes",
  run: "Runs a job",
  check: "Checks the work",
  delegate: "Asks a helper",
  plan: "Makes a plan",
  ask_human: "Waits for a person",
  tool: "Uses a tool",
};

/**
 * Short templates for the states that are not an act. `acts` uses {@link ACTION_CAPTIONS}.
 * `idle` has no caption. `speaks` at level 1 has no free text, so it uses this template.
 */
export const STATE_CAPTIONS: Readonly<Record<Exclude<AvatarState, "acts" | "idle">, string>> = {
  thinks: "Thinks",
  speaks: "Says something",
  waits: "Waits for a person",
  success: "A step is done",
  setback: "That did not work. Tries again.",
  done: "The work is done",
};

export interface AgentView {
  /** The name in the events. It is the key in {@link Snapshot.agents}. */
  readonly name: string;
  /** The name to show: the rename map of the config, or `name`. */
  readonly displayName: string;
  /** Event name of the parent, or null. The parent can be missing from `agents` if it never appeared. */
  readonly parent: string | null;
  readonly state: AvatarState;
  /** The object to show: the act's action when `acts`, `ask_human` when `waits`, else null. */
  readonly action: ShownAction | null;
  /** Public label of the event that caused the state, or null. Null when idle. */
  readonly label: string | null;
  /** Session time of the newest event of this agent. */
  readonly lastEventT: number;
}

export interface Caption {
  /** Event name of the agent that the caption is for (the focus agent). */
  readonly agent: string;
  /** Display name of that agent. */
  readonly agentName: string;
  readonly text: string;
  /** `template` for the tables above, `said` for a sentence from a `say` event (level 2). */
  readonly kind: "template" | "said";
}

export interface Progress { readonly done: number; readonly total: number }

export interface Snapshot {
  /** One entry for each agent, in the order in which they first appeared. */
  readonly agents: Readonly<Record<string, AgentView>>;
  /** The first agent with no parent (or the first agent, if all have a parent). Null with no events. */
  readonly lead: string | null;
  /** Agent in focus, or null with no events. See {@link FOCUS_HOLD_MS}. */
  readonly focus: string | null;
  /** Number of agents other than the lead. */
  readonly helperCount: number;
  /** At most one caption (NAR-7). Always null at caption level 0, and when the focus agent is idle. */
  readonly caption: Caption | null;
  /** Steps done of steps total, or null if there has been no plan with `count.steps`. */
  readonly progress: Progress | null;
  /** The goal sentence from the config. */
  readonly goal: string;
  /** True when the lead agent is `done`. */
  readonly ended: boolean;
}

export interface Engine {
  /** Apply one safe event. Events must come in order of `t`. Never throws for a valid event. */
  apply(event: SafeEvent): void;
  /** The view at session time `nowSessionMs`. It does not change the engine. */
  snapshot(nowSessionMs: number): Snapshot;
}

/** The part of {@link Config} that the engine uses. */
export type EngineConfig = Pick<Config, "goal" | "captionLevel" | "agents">;

interface AgentRec {
  name: string;
  parent: string | null;
  raw: AvatarState;
  action: Action | null;
  label: string | null;
  said: string | null;
  lastEventT: number;
  stateSince: number;
}

/** Create a story engine. */
export function createEngine(config: EngineConfig): Engine {
  const agents = new Map<string, AgentRec>();
  let milestones = 0;
  let planSteps: number | null = null;
  let focus: { agent: string; since: number } | null = null;
  let candidate: { agent: string; t: number } | null = null;

  const level: CaptionLevel = config.captionLevel;
  const display = (n: string) => (Object.hasOwn(config.agents, n) ? (config.agents[n] as string) : n);

  function ensure(name: string, t: number): AgentRec {
    let a = agents.get(name);
    if (!a) {
      a = { name, parent: null, raw: "idle", action: null, label: null, said: null, lastEventT: t, stateSince: t };
      agents.set(name, a);
    }
    return a;
  }

  function lead(): string | null {
    let first: string | null = null;
    for (const a of agents.values()) {
      if (first === null) first = a.name;
      if (a.parent === null) return a.name;
    }
    return first;
  }

  function setState(a: AgentRec, s: AvatarState, t: number, action: Action | null, label: string | null) {
    a.raw = s;
    a.action = action;
    a.label = label;
    a.stateSince = t;
  }

  function effective(a: AgentRec, now: number): AvatarState {
    if (a.raw === "done" || a.raw === "waits") return a.raw;
    if (now - a.lastEventT >= IDLE_AFTER_MS) return "idle";
    const held = now - a.stateSince;
    if (a.raw === "success" && held >= SUCCESS_HOLD_MS) return "idle";
    if (a.raw === "setback" && held >= SETBACK_HOLD_MS) return "idle";
    if (a.raw === "speaks" && held >= SPEAKS_HOLD_MS) return "idle";
    return a.raw;
  }

  function noteImportant(agent: string, t: number) {
    // First settle a change that was held back and is now due.
    if (focus && candidate && candidate.agent !== focus.agent && t >= focus.since + FOCUS_HOLD_MS) {
      focus = { agent: candidate.agent, since: Math.max(candidate.t, focus.since + FOCUS_HOLD_MS) };
    }
    candidate = { agent, t };
    if (!focus) focus = { agent, since: t };
    else if (focus.agent === agent) candidate = null;
  }

  function effectiveFocus(now: number): string | null {
    if (!focus) return lead();
    if (candidate && candidate.agent !== focus.agent && now >= focus.since + FOCUS_HOLD_MS && now >= candidate.t) {
      return candidate.agent;
    }
    return focus.agent;
  }

  return {
    apply(e: SafeEvent): void {
      const a = ensure(e.agent, e.t);
      a.lastEventT = e.t;
      let important = true;
      switch (e.kind) {
        case "start":
          if (e.parent !== undefined && e.parent !== e.agent) a.parent = e.parent;
          setState(a, "thinks", e.t, null, e.label ?? null);
          important = false;
          break;
        case "think":
          setState(a, "thinks", e.t, null, e.label ?? null);
          important = false;
          break;
        case "act": {
          const action: Action = e.action ?? "tool";
          if (action === "ask_human") setState(a, "waits", e.t, "ask_human", e.label ?? null);
          else setState(a, "acts", e.t, action, e.label ?? null);
          if (action === "plan") {
            const s = e.count?.steps;
            if (typeof s === "number" && Number.isFinite(s) && s >= 1) planSteps = Math.floor(s);
          }
          break;
        }
        case "say":
          a.said = e.text ?? null;
          setState(a, "speaks", e.t, null, e.label ?? null);
          break;
        case "ask_human":
          setState(a, "waits", e.t, "ask_human", e.label ?? null);
          break;
        case "milestone":
          milestones += 1;
          setState(a, e.result === "fail" ? "setback" : "success", e.t, null, e.label ?? null);
          break;
        case "verdict":
          // A verdict with result none says nothing about the state.
          if (e.result === "ok") setState(a, "success", e.t, null, e.label ?? null);
          else if (e.result === "fail") setState(a, "setback", e.t, null, e.label ?? null);
          break;
        case "end":
          setState(a, "done", e.t, null, e.label ?? null);
          break;
      }
      if (important) noteImportant(e.agent, e.t);
    },

    snapshot(now: number): Snapshot {
      const views: [string, AgentView][] = [];
      const states = new Map<string, AvatarState>();
      for (const a of agents.values()) {
        const s = effective(a, now);
        states.set(a.name, s);
        views.push([
          a.name,
          {
            name: a.name,
            displayName: display(a.name),
            parent: a.parent,
            state: s,
            action: s === "acts" ? a.action : s === "waits" ? "ask_human" : null,
            label: s === "idle" ? null : a.label,
            lastEventT: a.lastEventT,
          },
        ]);
      }
      const leadName = lead();
      const focusName = effectiveFocus(now);

      let caption: Caption | null = null;
      if (level > 0 && focusName !== null) {
        const a = agents.get(focusName);
        const s = states.get(focusName);
        if (a && s && s !== "idle") {
          let text: string;
          let kind: Caption["kind"] = "template";
          if (s === "acts") text = ACTION_CAPTIONS[a.action ?? "tool"];
          else if (s === "speaks" && level === 2 && a.said) {
            text = a.said;
            kind = "said";
          } else text = STATE_CAPTIONS[s];
          caption = { agent: a.name, agentName: display(a.name), text, kind };
        }
      }

      return {
        agents: Object.fromEntries(views),
        lead: leadName,
        focus: focusName,
        helperCount: Math.max(0, agents.size - 1),
        caption,
        progress:
          planSteps === null ? null : { done: Math.min(milestones, planSteps), total: planSteps },
        goal: config.goal,
        ended: leadName !== null && states.get(leadName) === "done",
      };
    },
  };
}

/** Build a snapshot from scratch: apply the events with `t <= nowSessionMs`, then take the snapshot. */
export function snapshotAt(events: readonly SafeEvent[], config: EngineConfig, nowSessionMs: number): Snapshot {
  const engine = createEngine(config);
  for (const e of events) {
    if (e.t > nowSessionMs) break;
    engine.apply(e);
  }
  return engine.snapshot(nowSessionMs);
}
