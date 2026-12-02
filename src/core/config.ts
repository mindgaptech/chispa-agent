/** Config file (CUS-1): skin, colours, agent names, goal text, caption level. DOM-free. */

/** The colour tokens of docs/DESIGN.md that a config may override. */
export const COLOUR_TOKENS = ["night", "cream", "dust", "amber", "sky", "magenta", "leaf"] as const;
export type ColourToken = (typeof COLOUR_TOKENS)[number];

/** Caption level: 0 = no text, 1 = templates, 2 = templates plus `say` sentences. */
export type CaptionLevel = 0 | 1 | 2;

export interface Config {
  /** Name of a skin folder under skins/. */
  readonly skin: string;
  /** Optional overrides of the colour tokens, as `#RRGGBB`. */
  readonly colours: Readonly<Partial<Record<ColourToken, string>>>;
  /** Optional rename map: event agent name to display name. */
  readonly agents: Readonly<Record<string, string>>;
  /** The goal, in one sentence (NAR-5). */
  readonly goal: string;
  readonly captionLevel: CaptionLevel;
  /** Name of the sample or stored session to play (file `<session>.jsonl`). */
  readonly session: string;
}

export const DEFAULT_CONFIG: Config = {
  skin: "abstract",
  colours: {},
  agents: {},
  goal: "Make a birthday page for Ana",
  captionLevel: 1,
  session: "birthday-site",
};

export type ConfigResult = { ok: true; config: Config } | { ok: false; errors: string[] };

const KEYS = ["skin", "colours", "agents", "goal", "captionLevel", "session"];
const MAX_GOAL = 140;
const MAX_NAME = 80;
const MAX_AGENTS = 64;

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Parse a config. A missing key gets its default. An unknown key, or a wrong type, is an error. */
export function parseConfig(input: unknown): ConfigResult {
  if (!isObj(input)) return { ok: false, errors: ["config must be an object"] };
  const errors: string[] = [];
  for (const k of Object.keys(input)) if (!KEYS.includes(k)) errors.push(`unknown key: ${k.slice(0, 40)}`);

  const str = (k: "skin" | "goal" | "session", max: number, pattern?: RegExp): string => {
    const v = input[k];
    if (v === undefined) return DEFAULT_CONFIG[k];
    if (typeof v !== "string" || v.length === 0 || v.length > max) {
      errors.push(`${k} must be a string of 1 to ${max} characters`);
      return DEFAULT_CONFIG[k];
    }
    if (pattern && !pattern.test(v)) {
      errors.push(`${k} may only have letters, digits, - and _`);
      return DEFAULT_CONFIG[k];
    }
    return v;
  };
  // skin and session become file names: allow a safe set only.
  const safeName = /^[A-Za-z0-9_-]+$/;
  const skin = str("skin", 40, safeName);
  const session = str("session", 60, safeName);
  const goal = str("goal", MAX_GOAL);

  let captionLevel: CaptionLevel = DEFAULT_CONFIG.captionLevel;
  if (input.captionLevel !== undefined) {
    const v = input.captionLevel;
    if (v === 0 || v === 1 || v === 2) captionLevel = v;
    else errors.push("captionLevel must be 0, 1 or 2");
  }

  const colourEntries: [string, string][] = [];
  if (input.colours !== undefined) {
    if (!isObj(input.colours)) errors.push("colours must be an object");
    else {
      for (const [k, v] of Object.entries(input.colours)) {
        if (!(COLOUR_TOKENS as readonly string[]).includes(k)) errors.push(`unknown colour: ${k.slice(0, 40)}`);
        else if (typeof v !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(v)) errors.push(`colour ${k} must be #RRGGBB`);
        else colourEntries.push([k, v]);
      }
    }
  }

  const agentEntries: [string, string][] = [];
  if (input.agents !== undefined) {
    if (!isObj(input.agents)) errors.push("agents must be an object");
    else {
      const entries = Object.entries(input.agents);
      if (entries.length > MAX_AGENTS) errors.push(`agents has more than ${MAX_AGENTS} entries`);
      for (const [k, v] of entries) {
        if (k.length === 0 || k.length > MAX_NAME) errors.push("agents key length is not valid");
        else if (typeof v !== "string" || v.length === 0 || v.length > MAX_NAME) {
          errors.push("agents values must be strings of 1 to 80 characters");
        } else agentEntries.push([k, v]);
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    config: {
      skin,
      colours: Object.fromEntries(colourEntries) as Config["colours"],
      agents: Object.fromEntries(agentEntries),
      goal,
      captionLevel,
      session,
    },
  };
}
