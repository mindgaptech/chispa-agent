/**
 * Safe event format (requirements section 6) and its validator.
 *
 * DOM-free and Node-free. The validator is an allowlist: it builds a NEW object field by field
 * and never copies the input object.
 */

/** The kinds of safe event. */
export const KINDS = ["start", "think", "act", "say", "ask_human", "milestone", "verdict", "end"] as const;
export type Kind = (typeof KINDS)[number];

/** The ten plain-language actions (section 7). */
export const ACTIONS = [
  "read", "look", "browse", "write", "run", "check", "delegate", "plan", "ask_human", "tool",
] as const;
export type Action = (typeof ACTIONS)[number];

export const RESULTS = ["ok", "fail", "none"] as const;
export type Result = (typeof RESULTS)[number];

/** Maximum length of `text` (section 6). */
export const MAX_TEXT_LENGTH = 140;
/** Maximum length of a name or label (validator limit, not in section 6). */
export const MAX_NAME_LENGTH = 80;
/** Limits on the `count` object (validator limit, not in section 6). */
export const MAX_COUNT_KEYS = 16;
export const MAX_COUNT_KEY_LENGTH = 40;

/** One safe event. Every field is from section 6. */
export interface SafeEvent {
  /** Milliseconds from the start of the session. Finite and not negative. */
  readonly t: number;
  /** Public role name. Unique in a session. */
  readonly agent: string;
  /** Agent that started this agent. Only with kind `start`. */
  readonly parent?: string;
  /** Helper that gets the work. Only with action `delegate`. */
  readonly to?: string;
  readonly kind: Kind;
  /** Only with kind `act`. */
  readonly action?: Action;
  readonly label?: string;
  /** Numbers only. */
  readonly count?: Readonly<Record<string, number>>;
  readonly result?: Result;
  /** Only with kind `say`. Maximum 140 characters. */
  readonly text?: string;
}

export type ParseResult = { ok: true; event: SafeEvent } | { ok: false; errors: string[] };

const FIELDS = ["t", "agent", "parent", "to", "kind", "action", "label", "count", "result", "text"];

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function oneOf<T extends string>(list: readonly T[], v: unknown): v is T {
  return typeof v === "string" && (list as readonly string[]).includes(v);
}

/**
 * Validate an unknown value and build a new {@link SafeEvent} from it.
 *
 * Rejects: a field that is not in section 6; a wrong type; an unknown kind, action or result;
 * `action` without kind `act` (and `act` without `action`); `parent` without kind `start`;
 * `to` without action `delegate`; `text` without kind `say` (and `say` without `text`) or longer
 * than 140 characters; a `count` value that is not a finite number; a missing `t`, `agent` or `kind`.
 */
export function parseSafeEvent(input: unknown): ParseResult {
  if (!isPlainObject(input)) return { ok: false, errors: ["event must be an object"] };
  const errors: string[] = [];
  const has = (k: string) => Object.prototype.hasOwnProperty.call(input, k) && input[k] !== undefined;

  for (const k of Object.keys(input)) {
    if (!FIELDS.includes(k)) errors.push(`unknown field: ${k.slice(0, 40)}`);
  }

  const name = (k: string): string | undefined => {
    if (!has(k)) return undefined;
    const v = input[k];
    if (typeof v !== "string" || v.length === 0 || v.length > MAX_NAME_LENGTH) {
      errors.push(`${k} must be a string of 1 to ${MAX_NAME_LENGTH} characters`);
      return undefined;
    }
    return v;
  };

  // t
  let t: number | undefined;
  if (!has("t")) errors.push("missing t");
  else if (typeof input.t !== "number" || !Number.isFinite(input.t) || input.t < 0) {
    errors.push("t must be a finite number, 0 or more");
  } else t = input.t;

  // agent
  if (!has("agent")) errors.push("missing agent");
  const agent = name("agent");

  // kind
  let kind: Kind | undefined;
  if (!has("kind")) errors.push("missing kind");
  else if (!oneOf(KINDS, input.kind)) errors.push("unknown kind");
  else kind = input.kind;

  const parent = name("parent");
  const to = name("to");
  const label = name("label");

  let action: Action | undefined;
  if (has("action")) {
    if (!oneOf(ACTIONS, input.action)) errors.push("unknown action");
    else action = input.action;
  }

  let result: Result | undefined;
  if (has("result")) {
    if (!oneOf(RESULTS, input.result)) errors.push("unknown result");
    else result = input.result;
  }

  let text: string | undefined;
  if (has("text")) {
    if (typeof input.text !== "string") errors.push("text must be a string");
    else if (input.text.length === 0) errors.push("text must not be empty");
    else if (input.text.length > MAX_TEXT_LENGTH) errors.push(`text is longer than ${MAX_TEXT_LENGTH} characters`);
    else text = input.text;
  }

  let count: Record<string, number> | undefined;
  if (has("count")) {
    const c = input.count;
    if (!isPlainObject(c)) errors.push("count must be an object");
    else {
      const keys = Object.keys(c);
      const entries: [string, number][] = [];
      if (keys.length > MAX_COUNT_KEYS) errors.push(`count has more than ${MAX_COUNT_KEYS} keys`);
      for (const k of keys) {
        const v = c[k];
        if (k.length === 0 || k.length > MAX_COUNT_KEY_LENGTH) errors.push("count key length is not valid");
        else if (typeof v !== "number" || !Number.isFinite(v)) errors.push("count values must be finite numbers");
        else entries.push([k, v]);
      }
      count = Object.fromEntries(entries);
    }
  }

  // Cross-field rules.
  if (has("action") && kind !== undefined && kind !== "act") errors.push("action needs kind act");
  if (kind === "act" && !has("action")) errors.push("kind act needs an action");
  if (has("parent") && kind !== undefined && kind !== "start") errors.push("parent needs kind start");
  if (has("to") && action !== undefined && action !== "delegate") errors.push("to needs action delegate");
  if (has("to") && !has("action")) errors.push("to needs action delegate");
  if (has("text") && kind !== undefined && kind !== "say") errors.push("text needs kind say");
  if (kind === "say" && !has("text")) errors.push("kind say needs text");

  if (errors.length > 0 || t === undefined || agent === undefined || kind === undefined) {
    return { ok: false, errors };
  }

  // Build a new object, field by field. Key order follows section 6.
  const event: {
    t: number; agent: string; parent?: string; to?: string; kind: Kind; action?: Action;
    label?: string; count?: Record<string, number>; result?: Result; text?: string;
  } = { t, agent, kind };
  if (parent !== undefined) event.parent = parent;
  if (to !== undefined) event.to = to;
  if (action !== undefined) event.action = action;
  if (label !== undefined) event.label = label;
  if (count !== undefined) event.count = count;
  if (result !== undefined) event.result = result;
  if (text !== undefined) event.text = text;
  return { ok: true, event };
}

/** One bad line of a session file. `line` starts at 1. */
export interface LineError { readonly line: number; readonly errors: string[] }

export interface SessionParse { readonly events: SafeEvent[]; readonly errors: LineError[] }

/** Parse a JSONL session. Blank lines are skipped. A bad line is reported and does not stop the parse. */
export function parseSessionJsonl(text: string): SessionParse {
  const events: SafeEvent[] = [];
  const errors: LineError[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    if (raw.trim() === "") return;
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      errors.push({ line: i + 1, errors: ["line is not valid JSON"] });
      return;
    }
    const r = parseSafeEvent(json);
    if (r.ok) events.push(r.event);
    else errors.push({ line: i + 1, errors: r.errors });
  });
  return { events, errors };
}
