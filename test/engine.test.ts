import { describe, expect, it } from "vitest";
import { ACTION_CAPTIONS, STATE_CAPTIONS, createEngine, snapshotAt } from "../src/core/engine";
import type { EngineConfig } from "../src/core/engine";
import { DEFAULT_CONFIG } from "../src/core/config";
import { SAMPLE_NAMES, loadSample } from "./helpers";

const cfg = (captionLevel: 0 | 1 | 2 = 1): EngineConfig => ({ goal: DEFAULT_CONFIG.goal, captionLevel, agents: {} });
const team = loadSample("party-team");

describe("engine on party-team", () => {
  const at = (t: number) => snapshotAt(team, cfg(), t);

  it("Reader acts read at 13500, with parent Lead", () => {
    const r = at(13500).agents["Reader"]!;
    expect(r.state).toBe("acts");
    expect(r.action).toBe("read");
    expect(r.label).toBe("Family notes");
    expect(r.parent).toBe("Lead");
  });
  it("Reader is done at 34000, and speaks at 30500", () => {
    expect(at(34000).agents["Reader"]!.state).toBe("done");
    expect(at(34000).agents["Reader"]!.parent).toBe("Lead");
    expect(at(30500).agents["Reader"]!.state).toBe("speaks");
  });
  it("Lead state over time", () => {
    expect(at(1000).agents["Lead"]!.state).toBe("thinks");
    expect(at(5500).agents["Lead"]!.state).toBe("acts");
    expect(at(5500).agents["Lead"]!.action).toBe("plan");
    expect(at(9500).agents["Lead"]!.state).toBe("success");
    expect(at(88500).agents["Lead"]!.state).toBe("waits");
    expect(at(88500).agents["Lead"]!.action).toBe("ask_human");
    expect(at(96000).agents["Lead"]!.action).toBe("run");
    expect(at(80000).agents["Lead"]!.parent).toBeNull();
  });
  it("Checker: acts check, then setback on the fail verdict", () => {
    expect(at(52500).agents["Checker"]!.action).toBe("check");
    expect(at(55500).agents["Checker"]!.state).toBe("setback");
    expect(at(55500).agents["Checker"]!.parent).toBe("Lead");
    expect(at(66500).agents["Checker"]!.state).toBe("success");
  });
  it("Writer and photo helpers", () => {
    expect(at(36500).agents["Writer"]!.action).toBe("write");
    expect(at(69500).agents["Photo helper 1"]!.parent).toBe("Lead");
    expect(at(69500).agents["Photo helper 2"]!.parent).toBe("Lead");
    expect(at(69500).agents["Photo helper 2"]!.state).toBe("thinks");
  });
  it("the lead is Lead and the helper count grows to 5", () => {
    const s = at(40000);
    expect(s.lead).toBe("Lead");
    expect(s.helperCount).toBe(2);
    expect(at(102000).helperCount).toBe(5);
  });
  it("at the end all helpers and Lead are done", () => {
    const s = at(102000);
    for (const n of ["Lead", "Reader", "Writer", "Checker", "Photo helper 1", "Photo helper 2"]) {
      expect(s.agents[n]!.state, n).toBe("done");
    }
    expect(s.ended).toBe(true);
    expect(at(101000).ended).toBe(false);
  });
  it("does not end the picture early", () => {
    expect(at(90000).ended).toBe(false);
  });
});

describe("captions", () => {
  it("at most one caption at every 100 ms step, all samples, all levels, with the right shape", () => {
    for (const name of SAMPLE_NAMES) {
      const ev = loadSample(name);
      const end = name === "long-session" ? 400_000 : ev[ev.length - 1]!.t + 15000;
      for (const level of [0, 1, 2] as const) {
        const eng = createEngine(cfg(level));
        let i = 0;
        for (let now = 0; now <= end; now += 100) {
          while (i < ev.length && ev[i]!.t <= now) eng.apply(ev[i++]!);
          const c = eng.snapshot(now).caption;
          if (level === 0) expect(c).toBeNull();
          else if (c) {
            expect(typeof c.text).toBe("string");
            expect(c.text.length).toBeGreaterThan(0);
            expect(["template", "said"]).toContain(c.kind);
            if (level === 1) expect(c.kind).toBe("template");
          }
        }
      }
    }
  });
  it("level 0 never has a caption", () => {
    for (const t of [0, 5500, 9500, 88500, 102000]) expect(snapshotAt(team, cfg(0), t).caption).toBeNull();
  });
  it("level 1 uses the templates", () => {
    const bs = loadSample("birthday-site");
    const c = (t: number) => snapshotAt(bs, cfg(1), t).caption;
    expect(c(15500)).toEqual({ agent: "Builder", agentName: "Builder", text: ACTION_CAPTIONS.read, kind: "template" });
    expect(c(9500)!.text).toBe(STATE_CAPTIONS.speaks);
    expect(c(2500)!.text).toBe(STATE_CAPTIONS.thinks);
    expect(c(13000)!.text).toBe(STATE_CAPTIONS.success);
    expect(c(57000)!.text).toBe(STATE_CAPTIONS.setback);
    expect(c(93000)!.text).toBe(STATE_CAPTIONS.waits);
    expect(c(111000)!.text).toBe(STATE_CAPTIONS.done);
    expect(c(47000)).toBeNull(); // idle
  });
  it("level 2 shows say text as said", () => {
    const bs = loadSample("birthday-site");
    expect(snapshotAt(bs, cfg(2), 9500)!.caption).toEqual({
      agent: "Builder", agentName: "Builder", text: "First the plan: five steps.", kind: "said",
    });
    expect(snapshotAt(bs, cfg(2), 15500)!.caption!.kind).toBe("template");
  });
  it("uses the rename map", () => {
    const s = snapshotAt(loadSample("birthday-site"), { ...cfg(1), agents: { Builder: "Chispa" } }, 15500);
    expect(s.agents["Builder"]!.displayName).toBe("Chispa");
    expect(s.caption!.agentName).toBe("Chispa");
  });
});

describe("progress, idle, focus, robustness", () => {
  it("progress counts milestones against the plan, capped", () => {
    const bs = loadSample("birthday-site");
    expect(snapshotAt(bs, cfg(), 4000).progress).toBeNull();
    expect(snapshotAt(bs, cfg(), 6000).progress).toEqual({ done: 0, total: 5 });
    expect(snapshotAt(bs, cfg(), 13000).progress).toEqual({ done: 1, total: 5 });
    expect(snapshotAt(bs, cfg(), 80000).progress).toEqual({ done: 3, total: 5 });
    expect(snapshotAt(bs, cfg(), 110000).progress).toEqual({ done: 5, total: 5 });
    expect(snapshotAt(team, cfg(), 102000).progress).toEqual({ done: 5, total: 5 });
    const eng = createEngine(cfg());
    eng.apply({ t: 0, agent: "A", kind: "act", action: "plan", count: { steps: 1 } });
    eng.apply({ t: 1, agent: "A", kind: "milestone", result: "ok" });
    eng.apply({ t: 2, agent: "A", kind: "milestone", result: "ok" });
    expect(eng.snapshot(3).progress).toEqual({ done: 1, total: 1 });
  });
  it("goal comes from the config", () => {
    expect(snapshotAt(team, cfg(), 0).goal).toBe("Make a birthday page for Ana");
  });
  it("idle after 10 s; success and setback fall back; done and waits stay", () => {
    const bs = loadSample("birthday-site");
    expect(snapshotAt(bs, cfg(), 47000).agents["Builder"]!.state).toBe("idle"); // 11 s after the write at 36000
    expect(snapshotAt(bs, cfg(), 31000).agents["Builder"]!.state).toBe("success");
    expect(snapshotAt(bs, cfg(), 34000 + 7000).agents["Builder"]!.state).toBe("acts");
    expect(snapshotAt(bs, cfg(), 100000).agents["Builder"]!.state).toBe("waits");
    expect(snapshotAt(bs, cfg(), 5_000_000).agents["Builder"]!.state).toBe("done");
  });
  it("every state shows in the samples", () => {
    const seen = new Set<string>();
    for (const name of SAMPLE_NAMES) {
      const ev = loadSample(name);
      const eng = createEngine(cfg(2));
      let i = 0;
      for (let now = 0; now <= 400_000; now += 250) {
        while (i < ev.length && ev[i]!.t <= now) eng.apply(ev[i++]!);
        for (const a of Object.values(eng.snapshot(now).agents)) seen.add(a.state);
      }
    }
    expect([...seen].sort()).toEqual(["acts", "done", "idle", "setback", "speaks", "success", "thinks", "waits"]);
  });
  it("each of the ten actions can be the shown object", () => {
    const ev = loadSample("long-session");
    const actions = new Set<string>();
    const eng = createEngine(cfg());
    let i = 0;
    for (let now = 0; now <= 7_200_000; now += 500) {
      while (i < ev.length && ev[i]!.t <= now) eng.apply(ev[i++]!);
      for (const a of Object.values(eng.snapshot(now).agents)) if (a.action) actions.add(a.action);
    }
    expect(actions.size).toBe(10);
  });
  it("does not throw for a start with an unknown parent", () => {
    const eng = createEngine(cfg());
    eng.apply({ t: 0, agent: "Helper", kind: "start", parent: "Ghost" });
    const s = eng.snapshot(100);
    expect(s.agents["Helper"]!.parent).toBe("Ghost");
    expect(s.lead).toBe("Helper");
    expect(s.helperCount).toBe(0);
  });
  it("an empty engine gives an empty snapshot", () => {
    const s = createEngine(cfg()).snapshot(0);
    expect(s.lead).toBeNull();
    expect(s.focus).toBeNull();
    expect(s.caption).toBeNull();
    expect(s.ended).toBe(false);
  });
  it("focus holds for 2 s, then moves", () => {
    const eng = createEngine(cfg());
    eng.apply({ t: 0, agent: "Lead", kind: "start" });
    eng.apply({ t: 100, agent: "Lead", kind: "act", action: "plan" });
    eng.apply({ t: 600, agent: "Helper", kind: "start", parent: "Lead" });
    eng.apply({ t: 1000, agent: "Helper", kind: "act", action: "read" });
    expect(eng.snapshot(1500).focus).toBe("Lead");
    expect(eng.snapshot(1500).caption!.agent).toBe("Lead");
    expect(eng.snapshot(2100).focus).toBe("Helper");
    expect(eng.snapshot(2100).caption!.agent).toBe("Helper");
  });
  it("focus does not move if the newest important event is back from the focus agent", () => {
    const eng = createEngine(cfg());
    eng.apply({ t: 0, agent: "Lead", kind: "act", action: "plan" });
    eng.apply({ t: 500, agent: "Helper", kind: "act", action: "read" });
    eng.apply({ t: 900, agent: "Lead", kind: "act", action: "write" });
    expect(eng.snapshot(5000).focus).toBe("Lead");
  });
  it("is deterministic and does not change on snapshot", () => {
    const e1 = createEngine(cfg(2));
    const e2 = createEngine(cfg(2));
    for (const e of team) { e1.apply(e); e2.apply(e); }
    e1.snapshot(3); e1.snapshot(99999);
    expect(e1.snapshot(70000)).toEqual(e2.snapshot(70000));
  });
});
