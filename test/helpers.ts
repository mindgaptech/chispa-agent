import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSessionJsonl, type SafeEvent } from "../src/core/events";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export const SAMPLE_NAMES = ["birthday-site", "party-team", "long-session"] as const;

export function loadSample(name: string): SafeEvent[] {
  const r = parseSessionJsonl(readFileSync(join(root, "samples", `${name}.jsonl`), "utf8"));
  if (r.errors.length > 0) throw new Error(`sample ${name} has errors`);
  return r.events;
}
