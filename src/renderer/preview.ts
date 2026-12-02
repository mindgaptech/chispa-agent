/**
 * Preview mode (spec 10.1): one frozen frame with fixed content. Pure, no DOM.
 * No free text from the URL is used. The snapshot has the same shape as an engine snapshot,
 * so the stage shows it by the same code as a replay.
 */
import { ACTION_CAPTIONS, type AgentView, type AvatarState, type Caption, type Snapshot } from "../core/engine";
import type { Action } from "../core/events";
import type { CaptionLevel } from "../core/config";
import type { Params } from "./params";

export const PREVIEW_GOAL = "make a birthday website for Ana";
export const PREVIEW_LEAD = "Builder";
export const PREVIEW_HELPER = "Writer";

const LABELS: Readonly<Partial<Record<Action, string>>> = { read: "Family notes", look: "Photos", write: "Invitation" };

const SAID: Readonly<Partial<Record<Action, string>>> = {
  read: "I read the notes from the family of Ana.",
  look: "I look for the photos that we have.",
  browse: "I look for ideas for a birthday page.",
  write: "I write the invitation text.",
  run: "I put the page together.",
  check: "I make sure that each link opens.",
  delegate: "I ask a helper to do this part.",
  plan: "First the plan: five steps.",
  tool: "I use a tool for the colours.",
};
export const PREVIEW_SPEAKS = "The page will be warm and simple.";

const STATE_TEXT: Readonly<Record<Exclude<AvatarState, "acts">, string>> = {
  idle: "Rests",
  thinks: "Thinks",
  speaks: PREVIEW_SPEAKS,
  waits: "Waits for a person",
  success: "A step is done",
  setback: "That did not work. Tries again.",
  done: "The work is done",
};

function captionFor(state: AvatarState, action: Action, level: CaptionLevel): { text: string; kind: Caption["kind"] } | null {
  if (level === 0) return null;
  if (state === "acts") {
    if (action === "ask_human") return { text: ACTION_CAPTIONS.ask_human, kind: "template" };
    if (level === 2) return { text: SAID[action] ?? ACTION_CAPTIONS[action], kind: "said" };
    return { text: ACTION_CAPTIONS[action], kind: "template" };
  }
  if (state === "speaks") return { text: PREVIEW_SPEAKS, kind: "said" };
  return { text: STATE_TEXT[state], kind: "template" };
}

export function previewSnapshot(p: Params, level: CaptionLevel, goal: string): Snapshot {
  const state: AvatarState = p.preview ?? "acts";
  const action = p.action;
  const acts = state === "acts";
  const helperCount = Math.max(p.helpers, p.focusHelper ? 1 : 0);

  const view = (name: string, parent: string | null, s: AvatarState): AgentView => ({
    name,
    displayName: name,
    parent,
    state: s,
    action: s === "acts" ? action : s === "waits" ? "ask_human" : null,
    label: s === "idle" ? null : acts ? LABELS[action] ?? null : null,
    lastEventT: 0,
  });

  const agents: Record<string, AgentView> = { [PREVIEW_LEAD]: view(PREVIEW_LEAD, null, state) };
  for (let i = 0; i < helperCount; i++) {
    const name = i === 0 ? PREVIEW_HELPER : `Helper ${i + 1}`;
    agents[name] = view(name, PREVIEW_LEAD, i === 0 && p.focusHelper ? state : "idle");
  }

  const cap = captionFor(state, action, level);
  const owner = p.focusHelper ? PREVIEW_HELPER : PREVIEW_LEAD;
  const caption: Caption | null = cap ? { agent: owner, agentName: owner, text: cap.text, kind: cap.kind } : null;

  return {
    agents,
    lead: PREVIEW_LEAD,
    focus: owner,
    helperCount,
    caption,
    progress: { done: state === "done" ? 5 : 2, total: 5 },
    goal,
    ended: state === "done",
  };
}
