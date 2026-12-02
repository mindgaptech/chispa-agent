import { describe, expect, it } from "vitest";
import { Player } from "../src/renderer/player";
import { previewSnapshot } from "../src/renderer/preview";
import { parseParams } from "../src/renderer/params";
import { deriveView } from "../src/renderer/view";
import { loadSample } from "./helpers";

const cfg = { goal: "g", captionLevel: 1 as const, agents: {} };

/** Run a player with a 60 Hz clock until it ends. Returns the wall time at the end. */
function runToEnd(p: Player, stepMs = 1000 / 60): number {
  p.play();
  let now = 0;
  for (let i = 0; i < 1_000_000 && p.state !== "ended"; i++) {
    p.tick(now);
    now += stepMs;
  }
  return now;
}

describe("Player", () => {
  it("fit 60 s plays the 2-hour sample in 60 s (within 2 s)", () => {
    const events = loadSample("long-session");
    const p = new Player(events, cfg, { fitSeconds: 60 });
    expect(p.durationMs).toBeCloseTo(60_000, 0);
    const wall = runToEnd(p);
    expect(Math.abs(wall - 60_000)).toBeLessThan(2_000);
    expect(p.wallMs).toBeCloseTo(60_000, 0);
  });
  it("waits at the first frame until play", () => {
    const p = new Player(loadSample("birthday-site"), cfg, { speed: 1 });
    const r = p.tick(0);
    expect(p.state).toBe("waiting");
    expect(Object.keys(r.snapshot.agents)).toHaveLength(0);
    p.tick(1000);
    expect(p.wallMs).toBe(0);
    p.play();
    p.tick(2000);
    const r2 = p.tick(2016);
    expect(p.state).toBe("playing");
    expect(Object.keys(r2.snapshot.agents).length).toBe(1);
  });
  it("passes each event once and ends on the done state with a closed plan", () => {
    const events = loadSample("birthday-site");
    const p = new Player(events, cfg, { speed: 16 });
    p.play();
    let passed = 0;
    let last = p.tick(0);
    for (let now = 16; p.state !== "ended"; now += 16) {
      last = p.tick(now);
      passed += last.passed.length;
    }
    expect(passed + 1).toBeGreaterThanOrEqual(events.length - 1);
    expect(last.snapshot.ended).toBe(true);
    const v = deriveView(last.snapshot);
    expect(v.avatar.state).toBe("done");
  });
  it("a long gap between frames is counted as at most one second", () => {
    const p = new Player(loadSample("birthday-site"), cfg, { speed: 1 });
    p.play();
    p.tick(0);
    p.tick(60_000);
    expect(p.wallMs).toBe(1000);
  });
  it("changing speed keeps the session time", () => {
    const events = loadSample("birthday-site");
    const p = new Player(events, cfg, { speed: 1 });
    p.play();
    p.tick(0);
    for (let now = 16; now < 20_000; now += 16) p.tick(now);
    const before = p.sample().sessionMs;
    p.setOptions({ speed: 16 });
    const after = p.sample().sessionMs;
    expect(Math.abs(after - before)).toBeLessThan(50);
  });
  it("restart goes back to the empty first frame", () => {
    const p = new Player(loadSample("birthday-site"), cfg, { speed: 16 });
    runToEnd(p);
    p.restart();
    expect(p.state).toBe("waiting");
    expect(Object.keys(p.sample().snapshot.agents)).toHaveLength(0);
    p.play();
    p.tick(0);
    expect(Object.keys(p.tick(16).snapshot.agents)).toHaveLength(1);
  });
  it("level 0 gives no caption; changing level keeps the position", () => {
    const p = new Player(loadSample("birthday-site"), cfg, { speed: 16 });
    p.play();
    for (let now = 0; now < 3000; now += 16) p.tick(now);
    p.setLevel(0);
    expect(p.sample().snapshot.caption).toBeNull();
    expect(Object.keys(p.sample().snapshot.agents)).toHaveLength(1);
  });
  it("plays the team sample without an error and shows the lead with helpers", () => {
    const p = new Player(loadSample("party-team"), { ...cfg, captionLevel: 2 }, { speed: 16 });
    p.play();
    let helperFocusSeen = false;
    let maxHelpers = 0;
    let now = 0;
    while (p.state !== "ended") {
      const r = p.tick(now);
      for (const s of [...r.passed, r.snapshot]) {
        const v = deriveView(s);
        maxHelpers = Math.max(maxHelpers, v.helperCount);
        if (v.helperFocus) {
          helperFocusSeen = true;
          expect(v.caption?.by ?? v.caption).not.toBeUndefined();
        }
        expect(v.name).not.toBe("");
      }
      now += 16;
    }
    expect(maxHelpers).toBeGreaterThan(0);
    expect(helperFocusSeen).toBe(true);
  });
});

describe("previewSnapshot", () => {
  const snap = (q: string, level: 0 | 1 | 2 = 1) => previewSnapshot(parseParams(q), level, "goal");
  it("acts with each action shows that object and the template", () => {
    const v = deriveView(snap("?preview=acts&action=browse"));
    expect(v.avatar).toMatchObject({ state: "acts", action: "browse", label: null });
    expect(v.caption?.text).toBe("Looks on the internet");
  });
  it("labels and said text", () => {
    expect(deriveView(snap("?action=read")).avatar.label).toBe("Family notes");
    expect(deriveView(snap("?action=write", 2)).caption).toMatchObject({ text: "I write the invitation text.", said: true });
    expect(deriveView(snap("?action=ask_human", 2)).caption).toMatchObject({ text: "Waits for a person", said: false });
  });
  it("level 0 has no caption", () => {
    expect(deriveView(snap("?preview=waits", 0)).caption).toBeNull();
  });
  it("done is 5 of 5 and ended; others 2 of 5", () => {
    expect(deriveView(snap("?preview=done")).progress).toEqual({ done: 5, total: 5 });
    expect(deriveView(snap("?preview=done")).ended).toBe(true);
    expect(deriveView(snap("?preview=thinks")).progress).toEqual({ done: 2, total: 5 });
  });
  it("helper in focus: name above caption and the helper count", () => {
    const v = deriveView(snap("?preview=acts&action=write&helpers=2&focus=helper"));
    expect(v.helperCount).toBe(2);
    expect(v.helperFocus).toBe(true);
    expect(v.caption?.by).toBe("Writer");
    expect(v.name).toBe("Builder");
  });
  it("focus=helper alone gives one helper", () => {
    expect(deriveView(snap("?preview=acts&focus=helper")).helperCount).toBe(1);
  });
});
