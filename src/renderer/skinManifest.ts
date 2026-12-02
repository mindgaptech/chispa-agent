/** Skin manifest (spec section 5.2): validation and colour tokens. Pure, no DOM. */
import type { Config } from "../core/config";

export const STATE_KEYS = ["idle", "thinks", "acts", "speaks", "waits", "success", "setback", "done"] as const;
export const OBJECT_KEYS = ["read", "look", "browse", "write", "run", "check", "delegate", "plan", "ask_human", "tool"] as const;

export interface SkinManifest {
  readonly name: string;
  readonly version: number;
  readonly licence: string;
  readonly credit: string;
  readonly viewBox: string;
  readonly states: Readonly<Record<string, string>>;
  readonly objects: Readonly<Record<string, string>>;
  /** State name to an object key or a mark key. */
  readonly stateObjects: Readonly<Record<string, string>>;
  readonly marks: Readonly<Record<string, string>>;
  readonly colours: Readonly<Record<string, string>>;
}

export const SKIN_NAME = /^[a-z0-9-]+$/;
const SKIN_PATH = /^[a-z0-9_/-]+\.svg$/;
const COLOUR_KEY = /^[a-zA-Z][a-zA-Z0-9]*$/;
const COLOUR_VALUE = /^(#[0-9a-fA-F]{3,8}|rgba?\([0-9., %]+\))$/;
const VIEWBOX = /^-?\d+(\.\d+)?( -?\d+(\.\d+)?){3}$/;

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function pathMap(v: unknown, label: string, errors: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isObj(v)) {
    errors.push(`${label} must be an object`);
    return out;
  }
  for (const [k, p] of Object.entries(v)) {
    if (!/^[a-z0-9_]+$/.test(k)) errors.push(`${label}: key ${k.slice(0, 20)} is not valid`);
    else if (typeof p !== "string" || !SKIN_PATH.test(p) || p.includes("..")) errors.push(`${label}.${k}: path is not valid`);
    else out[k] = p;
  }
  return out;
}

export type ManifestResult = { ok: true; manifest: SkinManifest } | { ok: false; errors: string[] };

/** Validate a parsed skin.json. All 8 state keys and 10 object keys are required. */
export function validateManifest(input: unknown): ManifestResult {
  if (!isObj(input)) return { ok: false, errors: ["manifest must be an object"] };
  const errors: string[] = [];
  const str = (k: string): string => {
    const v = input[k];
    if (typeof v !== "string" || v.length === 0 || v.length > 200) {
      errors.push(`${k} must be a short string`);
      return "";
    }
    return v;
  };
  const name = str("name");
  if (name !== "" && !SKIN_NAME.test(name)) errors.push("name is not valid");
  const licence = str("licence");
  const credit = str("credit");
  const viewBox = str("viewBox");
  if (viewBox !== "" && !VIEWBOX.test(viewBox)) errors.push("viewBox is not valid");
  const version = typeof input.version === "number" && Number.isFinite(input.version) ? input.version : (errors.push("version must be a number"), 0);

  const states = pathMap(input.states, "states", errors);
  for (const k of STATE_KEYS) if (!(k in states)) errors.push(`states.${k} is missing`);
  const objects = pathMap(input.objects, "objects", errors);
  for (const k of OBJECT_KEYS) if (!(k in objects)) errors.push(`objects.${k} is missing`);
  const marks = input.marks === undefined ? {} : pathMap(input.marks, "marks", errors);

  const stateObjects: Record<string, string> = {};
  if (input.stateObjects !== undefined) {
    if (!isObj(input.stateObjects)) errors.push("stateObjects must be an object");
    else {
      for (const [k, v] of Object.entries(input.stateObjects)) {
        if (!(STATE_KEYS as readonly string[]).includes(k) || k === "acts") errors.push("stateObjects has a key that is not valid");
        else if (typeof v !== "string" || !(v in objects || v in marks)) errors.push(`stateObjects.${k} points to nothing`);
        else stateObjects[k] = v;
      }
    }
  }

  const colours: Record<string, string> = {};
  if (!isObj(input.colours)) errors.push("colours must be an object");
  else {
    for (const [k, v] of Object.entries(input.colours)) {
      if (!COLOUR_KEY.test(k)) errors.push("colours: a key is not valid");
      else if (typeof v !== "string" || !COLOUR_VALUE.test(v)) errors.push(`colours.${k} is not a colour`);
      else colours[k] = v;
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, manifest: { name, version, licence, credit, viewBox, states, objects, stateObjects, marks, colours } };
}

/** `night2` to `--night-2`, `skyDeep` to `--sky-deep`, `rest` to `--rest`. */
export function tokenName(key: string): string {
  return "--" + key.replace(/([a-z])([A-Z0-9])/g, "$1-$2").toLowerCase();
}

export interface ColourResult {
  /** Custom property name to value, in manifest order, with the config overrides applied. */
  readonly tokens: ReadonlyArray<readonly [string, string]>;
  /** True when a config colour was ignored (unknown key or bad value). */
  readonly ignored: boolean;
}

/** Skin colours, then config colours on top. Only a key of the skin and a `#RRGGBB` value is used. */
export function resolveColours(manifest: SkinManifest, override: Readonly<Record<string, unknown>>): ColourResult {
  const merged: Record<string, string> = { ...manifest.colours };
  let ignored = false;
  for (const [k, v] of Object.entries(override)) {
    if (Object.hasOwn(manifest.colours, k) && typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v)) merged[k] = v;
    else ignored = true;
  }
  return { tokens: Object.entries(merged).map(([k, v]) => [tokenName(k), v] as const), ignored };
}

/** The object key to show for a displayed state and action; null for no object. Unknown action gives `tool`. */
export function objectFor(manifest: SkinManifest, state: string, action: string | null): string | null {
  if (state === "acts") return action !== null && action in manifest.objects ? action : "tool";
  const key = Object.hasOwn(manifest.stateObjects, state) ? (manifest.stateObjects[state] as string) : null;
  return key;
}

/** Config type is re-exported only so callers need one import. */
export type { Config };
