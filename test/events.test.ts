import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ACTIONS, parseSafeEvent, parseSessionJsonl } from "../src/core/events";
import { SAMPLE_NAMES, loadSample } from "./helpers";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const base = { t: 1000, agent: "Builder", kind: "think" };

describe("parseSafeEvent", () => {
  it("accepts every line of every sample", () => {
    for (const name of SAMPLE_NAMES) {
      const text = readFileSync(join(root, "samples", `${name}.jsonl`), "utf8");
      const r = parseSessionJsonl(text);
      expect(r.errors, name).toEqual([]);
      expect(r.events.length, name).toBe(text.trim().split("\n").length);
    }
  });

  it("builds a new object and does not keep the input reference", () => {
    const input = { ...base, count: { lines: 3 } };
    const r = parseSafeEvent(input);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.event).not.toBe(input);
      expect(r.event.count).not.toBe(input.count);
      expect(r.event).toEqual(input);
    }
  });

  it("accepts all ten actions and all fields", () => {
    for (const action of ACTIONS) {
      const extra = action === "delegate" ? { to: "Helper" } : {};
      expect(parseSafeEvent({ t: 0, agent: "A", kind: "act", action, label: "L", count: { n: 1 }, result: "ok", ...extra }).ok).toBe(true);
    }
    expect(parseSafeEvent({ t: 0, agent: "B", kind: "start", parent: "A" }).ok).toBe(true);
    expect(parseSafeEvent({ t: 0, agent: "B", kind: "say", text: "x".repeat(140) }).ok).toBe(true);
  });

  const bad: [string, unknown][] = [
    ["not an object", 5],
    ["null", null],
    ["array", []],
    ["unknown field", { ...base, path: "/x" }],
    ["unknown field cmd", { ...base, cmd: "ls" }],
    ["wrong type t", { ...base, t: "1" }],
    ["negative t", { ...base, t: -1 }],
    ["infinite t", { ...base, t: Infinity }],
    ["wrong type agent", { ...base, agent: 7 }],
    ["empty agent", { ...base, agent: "" }],
    ["wrong type label", { ...base, label: 3 }],
    ["unknown kind", { ...base, kind: "dance" }],
    ["unknown action", { t: 0, agent: "A", kind: "act", action: "fly" }],
    ["unknown result", { ...base, result: "maybe" }],
    ["action without kind act", { ...base, action: "read" }],
    ["act without action", { t: 0, agent: "A", kind: "act" }],
    ["parent without kind start", { ...base, parent: "Lead" }],
    ["to without action delegate", { t: 0, agent: "A", kind: "act", action: "read", to: "B" }],
    ["to without action", { ...base, to: "B" }],
    ["text without kind say", { ...base, text: "hi" }],
    ["say without text", { t: 0, agent: "A", kind: "say" }],
    ["text too long", { t: 0, agent: "A", kind: "say", text: "x".repeat(141) }],
    ["text not a string", { t: 0, agent: "A", kind: "say", text: 4 }],
    ["count NaN-like string", { ...base, count: { lines: "42" } }],
    ["count null", { ...base, count: { lines: null } }],
    ["count not an object", { ...base, count: 5 }],
    ["count array", { ...base, count: [1] }],
    ["missing t", { agent: "A", kind: "think" }],
    ["missing agent", { t: 0, kind: "think" }],
    ["missing kind", { t: 0, agent: "A" }],
  ];
  for (const [name, input] of bad) {
    it(`rejects: ${name}`, () => {
      const r = parseSafeEvent(input);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.length).toBeGreaterThan(0);
    });
  }

  it("rejects a count value that is not finite (JSON cannot hold it, so test in code)", () => {
    expect(parseSafeEvent({ ...base, count: { n: Number.NaN } }).ok).toBe(false);
    expect(parseSafeEvent({ ...base, count: { n: Infinity } }).ok).toBe(false);
  });

  it("does not let a __proto__ key change the prototype", () => {
    const r = parseSafeEvent(JSON.parse('{"t":0,"agent":"A","kind":"think","count":{"__proto__":1}}'));
    expect(r.ok).toBe(true);
    if (r.ok) expect(Object.getPrototypeOf(r.event.count)).toBe(Object.prototype);
  });
});

describe("parseSessionJsonl", () => {
  it("reports each bad line and keeps the good ones", () => {
    const text = [
      '{"t":0,"agent":"A","kind":"start"}',
      "",
      "not json",
      '{"t":1,"agent":"A","kind":"think","secret":"x"}',
      '{"t":2,"agent":"A","kind":"end","result":"ok"}',
    ].join("\n");
    const r = parseSessionJsonl(text);
    expect(r.events).toHaveLength(2);
    expect(r.errors.map((e) => e.line)).toEqual([3, 4]);
  });

  it("long sample covers all actions, all kinds and the 2 hour span", () => {
    const ev = loadSample("long-session");
    expect(new Set(ev.filter((e) => e.kind === "act").map((e) => e.action))).toEqual(new Set(ACTIONS));
    expect(new Set(ev.map((e) => e.kind)).size).toBe(8);
    expect(ev[ev.length - 1]!.t).toBe(7_200_000);
    expect(ev.some((e) => e.kind === "verdict" && e.result === "fail")).toBe(true);
    expect(ev.some((e) => e.kind === "start" && e.parent)).toBe(true);
    expect(ev.some((e) => e.action === "delegate" && e.to)).toBe(true);
    expect(ev.find((e) => e.action === "plan")?.count?.steps).toBe(12);
    let maxGap = 0;
    for (let i = 1; i < ev.length; i++) maxGap = Math.max(maxGap, ev[i]!.t - ev[i - 1]!.t);
    expect(maxGap).toBeGreaterThan(180_000);
  });
});
