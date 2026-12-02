import { describe, expect, it } from "vitest";
import { IDLE_GAP_MS, IDLE_GAP_TO_MS, buildSchedule } from "../src/core/replay";
import { loadSample } from "./helpers";

const long = loadSample("long-session");
const birthday = loadSample("birthday-site");

describe("buildSchedule", () => {
  it("fit 60 s on the long sample", () => {
    const s = buildSchedule(long, { fitSeconds: 60 });
    expect(Math.abs(s.durationMs - 60000)).toBeLessThanOrEqual(2000);
    expect(s.durationMs).toBe(60000);
    expect(s.offsetsMs[0]).toBe(0);
    expect(s.offsetsMs[s.offsetsMs.length - 1]).toBe(60000);
    expect(s.offsetsMs).toHaveLength(long.length);
  });
  it("fit works for a short sample too", () => {
    expect(buildSchedule(birthday, { fitSeconds: 30 }).durationMs).toBe(30000);
  });
  it("speed 16 compresses idle", () => {
    const s16 = buildSchedule(long, { speed: 16 });
    expect(s16.durationMs).toBeLessThan(7_200_000 / 16 / 4);
    expect(IDLE_GAP_TO_MS).toBeLessThan(IDLE_GAP_MS);
  });
  it("speeds scale the duration", () => {
    const d1 = buildSchedule(birthday, { speed: 1 }).durationMs;
    expect(buildSchedule(birthday, { speed: 4 }).durationMs).toBeCloseTo(d1 / 4, 6);
    expect(buildSchedule(birthday, { speed: 16 }).durationMs).toBeCloseTo(d1 / 16, 6);
  });
  it("a gap of more than 8 s becomes 3 s at 1x; smaller gaps stay", () => {
    const ev = [
      { t: 0, agent: "A", kind: "start" as const },
      { t: 5000, agent: "A", kind: "think" as const },
      { t: 605000, agent: "A", kind: "end" as const },
    ];
    expect(buildSchedule(ev, { speed: 1 }).offsetsMs).toEqual([0, 5000, 8000]);
  });
  it("sorts events and handles empty and single input", () => {
    expect(buildSchedule([], { speed: 1 }).durationMs).toBe(0);
    expect(buildSchedule([], { fitSeconds: 5 }).sessionTimeAt(10)).toBe(0);
    const one = buildSchedule([birthday[0]!], { fitSeconds: 5 });
    expect(one.offsetsMs).toEqual([0]);
    const rev = buildSchedule([...birthday].reverse(), { speed: 1 });
    expect(rev.events.map((e) => e.t)).toEqual(birthday.map((e) => e.t));
  });
});

describe("sessionTimeAt", () => {
  for (const [name, opts] of [
    ["fit 60", { fitSeconds: 60 }],
    ["speed 16", { speed: 16 }],
    ["speed 1", { speed: 1 }],
  ] as const) {
    it(`is monotonic and in range (${name})`, () => {
      const s = buildSchedule(long, opts);
      let prev = -Infinity;
      for (let w = -100; w <= s.durationMs + 100; w += 37) {
        const t = s.sessionTimeAt(w);
        expect(t).toBeGreaterThanOrEqual(prev);
        expect(t).toBeGreaterThanOrEqual(0);
        expect(t).toBeLessThanOrEqual(7_200_000);
        prev = t;
      }
    });
  }
  it("returns the exact event time at each event offset", () => {
    const s = buildSchedule(long, { fitSeconds: 60 });
    s.events.forEach((e, i) => expect(s.sessionTimeAt(s.offsetsMs[i]!)).toBe(e.t));
    expect(s.sessionTimeAt(0)).toBe(0);
    expect(s.sessionTimeAt(1e12)).toBe(7_200_000);
  });
  it("runs through a compressed gap linearly", () => {
    const ev = [
      { t: 0, agent: "A", kind: "start" as const },
      { t: 100_000, agent: "A", kind: "end" as const },
    ];
    const s = buildSchedule(ev, { speed: 1 });
    expect(s.durationMs).toBe(3000);
    expect(s.sessionTimeAt(1500)).toBe(50_000);
  });
});
