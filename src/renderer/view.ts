/**
 * From an engine snapshot to what the stage shows (spec sections 8, 11, 13). Pure, no DOM.
 * It chooses the lead, applies the helper rules of M0 and prepares the caption and progress text.
 */
import type { AvatarState, Snapshot } from "../core/engine";

const KNOWN: readonly AvatarState[] = ["idle", "thinks", "acts", "speaks", "waits", "success", "setback", "done"];
/** States that are never dropped by the minimum-time rule (spec 6.6). */
export const PRIORITY_STATES: ReadonlySet<string> = new Set(["success", "setback", "waits", "done"]);

/** The part of the picture that has a minimum time on screen. */
export interface AvatarView {
  readonly state: AvatarState;
  /** Object key (action) when `acts`, else null. */
  readonly action: string | null;
  readonly label: string | null;
  readonly key: string;
  readonly priority: boolean;
}

export interface CaptionView {
  readonly text: string;
  readonly said: boolean;
  /** Display name of a helper when a helper is in focus, else null. */
  readonly by: string | null;
  readonly key: string;
  readonly priority: boolean;
}

export interface StageView {
  readonly avatar: AvatarView;
  readonly caption: CaptionView | null;
  /** Display name of the lead; null when there are no agents. */
  readonly name: string | null;
  readonly goal: string;
  readonly progress: { readonly done: number; readonly total: number } | null;
  readonly ended: boolean;
  readonly helperCount: number;
  /** A helper (not the lead) is in focus and is working. */
  readonly helperFocus: boolean;
}

export function makeAvatar(state: AvatarState, action: string | null, label: string | null): AvatarView {
  const s: AvatarState = KNOWN.includes(state) ? state : "idle";
  const a = s === "acts" ? action ?? "tool" : null;
  return { state: s, action: a, label: label && label.length > 0 ? label : null, key: `${s}|${a ?? ""}|${label ?? ""}`, priority: PRIORITY_STATES.has(s) };
}

export function deriveView(snap: Snapshot): StageView {
  const leadName = snap.lead !== null && snap.agents[snap.lead] ? snap.lead : Object.keys(snap.agents)[0] ?? null;
  const lead = leadName !== null ? snap.agents[leadName] : undefined;

  const focusName = snap.focus;
  const focus = focusName !== null ? snap.agents[focusName] : undefined;
  const helperFocus = lead !== undefined && focus !== undefined && focusName !== leadName && focus.state !== "idle";

  let avatar: AvatarView;
  if (!lead) avatar = makeAvatar("idle", null, null);
  else if (helperFocus && lead.state === "idle") avatar = makeAvatar("acts", "delegate", null);
  else avatar = makeAvatar(lead.state, lead.action, lead.label);

  let caption: CaptionView | null = null;
  if (snap.caption) {
    const c = snap.caption;
    const by = leadName !== null && c.agent !== leadName ? c.agentName : null;
    const st = snap.agents[c.agent]?.state ?? "idle";
    caption = {
      text: c.text,
      said: c.kind === "said",
      by,
      key: `${c.agent}|${c.text}`,
      priority: PRIORITY_STATES.has(st),
    };
  }

  return {
    avatar,
    caption,
    name: lead ? lead.displayName : null,
    goal: snap.goal,
    progress: snap.progress,
    ended: snap.ended,
    helperCount: snap.helperCount,
    helperFocus,
  };
}

/** "Step N of M" text and how many pips are on (spec section 11). */
export function progressInfo(p: { done: number; total: number }, ended: boolean): { on: number; text: string } {
  const total = Math.max(1, Math.floor(p.total));
  const finished = ended || p.done >= total;
  const on = finished ? total : Math.max(0, Math.min(Math.floor(p.done), total));
  const n = finished ? total : Math.min(on + 1, total);
  return { on, text: `Step ${n} of ${total}` };
}

/** "45 s", "12 min", "1 h 05 min". */
export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s} s`;
  const min = Math.floor(s / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${String(min % 60).padStart(2, "0")} min`;
}

/** Text of the progress row when there is no plan. */
export function elapsedText(ms: number, ended: boolean): string {
  return ended ? `Done in ${formatElapsed(ms)}` : `Time: ${formatElapsed(ms)}`;
}

export function helperWord(n: number, level: number): string {
  if (level === 0) return `+${n}`;
  return `+${n} ${n === 1 ? "helper" : "helpers"}`;
}
