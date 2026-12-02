/**
 * Make samples/long-session.jsonl: 2 hours of session time, fake data, deterministic.
 * Run: npm run make:long-sample
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSafeEvent, type SafeEvent } from "../src/core/events";

const SEED = 20261202;
const TWO_HOURS = 7_200_000;
const PHASES = 12;
const PHASE_MS = TWO_HOURS / PHASES; // 10 minutes

/** Small seeded generator (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = rng(SEED);
const between = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));

const LEAD = "Builder";
const HELPER = "Photo helper";
const LABELS = ["Family notes", "Invitation", "Guest list", "Party photos", "Menu ideas", "Music list"];
const SENTENCES = [
  "The page will be warm and simple.",
  "Ana likes sunflowers and salsa music.",
  "Now the photos go in the gallery.",
  "Almost there, one more step.",
];
const CYCLE = ["read", "look", "browse", "write", "run", "check", "tool"] as const;

const events: SafeEvent[] = [];
let cycle = 0;

function push(e: unknown): void {
  const r = parseSafeEvent(e);
  if (!r.ok) throw new Error(`generator made a bad event: ${r.errors.join("; ")}`);
  events.push(r.event);
}

let t = 0;
const step = (lo = 1500, hi = 9000) => (t += between(lo, hi));

for (let p = 0; p < PHASES; p++) {
  t = p * PHASE_MS + (p === 0 ? 0 : between(0, 3000));
  if (p === 0) {
    push({ t, agent: LEAD, kind: "start" });
    step();
    push({ t, agent: LEAD, kind: "think" });
    step();
    push({ t, agent: LEAD, kind: "act", action: "plan", count: { steps: PHASES }, result: "ok" });
    step();
  } else {
    push({ t, agent: LEAD, kind: "think" });
    step();
  }

  const acts = between(2, 3);
  for (let i = 0; i < acts; i++) {
    const action = CYCLE[cycle++ % CYCLE.length] as (typeof CYCLE)[number];
    const label = LABELS[between(0, LABELS.length - 1)] as string;
    push({ t, agent: LEAD, kind: "act", action, label, count: { lines: between(5, 200) }, result: "ok" });
    step(4000, 40000);
  }
  if (p % 3 === 1) {
    push({ t, agent: LEAD, kind: "say", text: SENTENCES[p % SENTENCES.length] });
    step(3000, 12000);
  }

  if (p === 3) {
    // A failed check, a fail verdict, then a fix.
    push({ t, agent: LEAD, kind: "act", action: "check", result: "fail" });
    step();
    push({ t, agent: LEAD, kind: "verdict", result: "fail" });
    step();
    push({ t, agent: LEAD, kind: "think" });
    step();
    push({ t, agent: LEAD, kind: "act", action: "write", label: "Invitation", count: { lines: 6 }, result: "ok" });
    step();
    push({ t, agent: LEAD, kind: "act", action: "check", result: "ok" });
    step();
    push({ t, agent: LEAD, kind: "verdict", result: "ok" });
    step(3000, 8000);
  }

  if (p === 4) {
    // A helper.
    push({ t, agent: LEAD, kind: "act", action: "delegate", to: HELPER, label: HELPER, result: "ok" });
    step(400, 900);
    push({ t, agent: HELPER, kind: "start", parent: LEAD });
    step();
    push({ t, agent: HELPER, kind: "act", action: "browse", result: "ok" });
    step(4000, 30000);
    push({ t, agent: HELPER, kind: "act", action: "write", label: "Party photos", result: "ok" });
    step(4000, 30000);
    push({ t, agent: HELPER, kind: "end", result: "ok" });
    step(3000, 8000);
  }

  if (p === 6) {
    push({ t, agent: LEAD, kind: "act", action: "ask_human", result: "none" });
    step(5000, 30000);
  }
  if (p === 7) {
    push({ t, agent: LEAD, kind: "ask_human" });
    step(5000, 30000);
  }

  push({ t, agent: LEAD, kind: "milestone", result: "ok" });
  if (t >= (p + 1) * PHASE_MS) throw new Error(`phase ${p} ran past its slot`);
}

push({ t: TWO_HOURS, agent: LEAD, kind: "end", result: "ok" });

const lines = events.map((e) => JSON.stringify(e)).join("\n") + "\n";
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "samples", "long-session.jsonl");
writeFileSync(out, lines);
console.log(`wrote ${events.length} events`);
