/**
 * URL parameters of the renderer (spec section 10). Pure: no DOM, no URL class.
 * An invalid value is ignored (the default is used) and named in `notes` in plain words.
 * A note names the parameter only. It never repeats the value, so no free text from the URL is shown.
 */
import { ACTIONS, type Action } from "../core/events";
import type { AvatarState } from "../core/engine";
import type { CaptionLevel } from "../core/config";

export const STATE_NAMES: readonly AvatarState[] = ["idle", "thinks", "acts", "speaks", "waits", "success", "setback", "done"];
export const SESSION_NAME = /^[a-z0-9_-]{1,64}$/;

export type LayoutChoice = "vertical" | "wide" | "auto";

export interface Params {
  readonly session?: string;
  readonly speed: 1 | 4 | 16;
  readonly fit?: number;
  readonly layout: LayoutChoice;
  readonly level?: CaptionLevel;
  readonly rec: boolean;
  readonly lock: boolean;
  /** Seconds, 0 to 30. Only used with rec. */
  readonly delay?: number;
  /** `motion=0`: force the reduced-motion poses. */
  readonly motionOff: boolean;
  readonly preview?: AvatarState;
  readonly action: Action;
  readonly helpers: number;
  readonly focusHelper: boolean;
  /** Plain-words notes for the control bar. */
  readonly notes: readonly string[];
}

/** Split a query string into a map. The first value of a repeated key wins. `+` is a space. */
export function queryMap(search: string): Map<string, string> {
  const map = new Map<string, string>();
  const q = search.startsWith("?") ? search.slice(1) : search;
  for (const part of q.split("&")) {
    if (part === "") continue;
    const eq = part.indexOf("=");
    const rawK = eq < 0 ? part : part.slice(0, eq);
    const rawV = eq < 0 ? "" : part.slice(eq + 1);
    let k: string;
    let v: string;
    try {
      k = decodeURIComponent(rawK.replace(/\+/g, " "));
      v = decodeURIComponent(rawV.replace(/\+/g, " "));
    } catch {
      continue;
    }
    if (!map.has(k)) map.set(k, v);
  }
  return map;
}

export function parseParams(search: string): Params {
  const q = queryMap(search);
  const notes: string[] = [];
  const bad = (name: string) => notes.push(`The setting "${name}" is not valid. The standard value is used.`);

  let session: string | undefined;
  if (q.has("session")) {
    const v = q.get("session") as string;
    if (SESSION_NAME.test(v)) session = v;
    else bad("session");
  }

  let speed: 1 | 4 | 16 = 1;
  if (q.has("speed")) {
    const v = q.get("speed");
    if (v === "1" || v === "4" || v === "16") speed = Number(v) as 1 | 4 | 16;
    else bad("speed");
  }

  let fit: number | undefined;
  if (q.has("fit")) {
    const v = q.get("fit") as string;
    const n = Number(v);
    if (/^\d+$/.test(v) && n >= 10 && n <= 3600) fit = n;
    else bad("fit");
  }

  let layout: LayoutChoice = "auto";
  if (q.has("layout")) {
    const v = q.get("layout");
    if (v === "vertical" || v === "wide" || v === "auto") layout = v;
    else bad("layout");
  }

  let level: CaptionLevel | undefined;
  if (q.has("level")) {
    const v = q.get("level");
    if (v === "0" || v === "1" || v === "2") level = Number(v) as CaptionLevel;
    else bad("level");
  }

  const flag = (name: string): boolean => {
    if (!q.has(name)) return false;
    if (q.get(name) === "1") return true;
    bad(name);
    return false;
  };
  const rec = flag("rec");
  const lock = flag("lock");

  let delay: number | undefined;
  if (q.has("delay")) {
    const v = q.get("delay") as string;
    const n = Number(v);
    if (/^\d+(\.\d+)?$/.test(v) && n >= 0 && n <= 30) delay = n;
    else bad("delay");
  }

  let motionOff = false;
  if (q.has("motion")) {
    if (q.get("motion") === "0") motionOff = true;
    else bad("motion");
  }

  let preview: AvatarState | undefined;
  if (q.has("preview")) {
    const v = q.get("preview") as string;
    if ((STATE_NAMES as readonly string[]).includes(v)) preview = v as AvatarState;
    else bad("preview");
  }
  let action: Action = "read";
  if (q.has("action")) {
    const v = q.get("action") as string;
    if ((ACTIONS as readonly string[]).includes(v)) {
      action = v as Action;
      if (preview === undefined && !q.has("preview")) preview = "acts";
    } else bad("action");
  }

  let helpers = 0;
  if (q.has("helpers")) {
    const v = q.get("helpers") as string;
    if (/^[0-9]$/.test(v)) helpers = Number(v);
    else bad("helpers");
  }
  let focusHelper = false;
  if (q.has("focus")) {
    if (q.get("focus") === "helper") focusHelper = true;
    else bad("focus");
  }

  return { session, speed, fit, layout, level, rec, lock, delay, motionOff, preview, action, helpers, focusHelper, notes };
}
