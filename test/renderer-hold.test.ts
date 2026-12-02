import { describe, expect, it } from "vitest";
import { Hold } from "../src/renderer/hold";
import { deriveView, elapsedText, formatElapsed, makeAvatar, progressInfo } from "../src/renderer/view";
import type { Snapshot } from "../src/core/engine";

interface V { k: string; p: boolean }
const v = (k: string, p = false): V => ({ k, p });
const mk = () => new Hold<V>({ key: (x) => x.k, priority: (x) => x.p, holdMs: (x) => (x.p ? 1200 : 600) });

describe("Hold", () => {
  it("shows the first value at once", () => {
    const h = mk();
    h.observe(v("a"));
    expect(h.tick(0)?.k).toBe("a");
  });
  it("keeps a value for 0.6 s and then shows the newest", () => {
    const h = mk();
    h.observe(v("a"));
    h.tick(0);
    h.observe(v("b"));
    expect(h.tick(500)?.k).toBe("a");
    h.observe(v("c"));
    expect(h.tick(599)?.k).toBe("a");
    expect(h.tick(600)?.k).toBe("c");
  });
  it("keeps a priority value for 1.2 s", () => {
    const h = mk();
    h.observe(v("s", true));
    h.tick(0);
    h.observe(v("b"));
    expect(h.tick(1100)?.k).toBe("s");
    expect(h.tick(1200)?.k).toBe("b");
  });
  it("shows a priority value that was seen in the hold first, then the newest", () => {
    const h = mk();
    h.observe(v("a"));
    h.tick(0);
    h.observe(v("ok", true));
    h.observe(v("x"));
    h.observe(v("y"));
    expect(h.tick(700)?.k).toBe("ok");
    expect(h.tick(1000)?.k).toBe("ok"); // 1.2 s hold
    expect(h.tick(1900)?.k).toBe("y");
  });
  it("shows the newest of several priority values", () => {
    const h = mk();
    h.observe(v("a"));
    h.tick(0);
    h.observe(v("p1", true));
    h.observe(v("p2", true));
    h.observe(v("z"));
    expect(h.tick(600)?.k).toBe("p2");
  });
  it("reset shows a value at once and drops what waits", () => {
    const h = mk();
    h.observe(v("a"));
    h.tick(0);
    h.observe(v("p", true));
    h.reset(v("n"), 100);
    expect(h.tick(200)?.k).toBe("n");
    expect(h.tick(800)?.k).toBe("n");
  });
  it("works with null values", () => {
    const h = new Hold<V | null>({ key: (x) => x?.k ?? "", priority: (x) => !!x && x.p, holdMs: () => 1500 });
    h.observe(null);
    expect(h.tick(0)).toBeNull();
    h.observe(v("a"));
    expect(h.tick(1000)).toBeNull();
    expect(h.tick(1500)?.k).toBe("a");
  });
});

describe("view helpers", () => {
  it("formats the elapsed time", () => {
    expect(formatElapsed(45_000)).toBe("45 s");
    expect(formatElapsed(12 * 60_000 + 5_000)).toBe("12 min");
    expect(formatElapsed(65 * 60_000)).toBe("1 h 05 min");
    expect(elapsedText(65 * 60_000, true)).toBe("Done in 1 h 05 min");
    expect(elapsedText(45_000, false)).toBe("Time: 45 s");
  });
  it("computes the step text", () => {
    expect(progressInfo({ done: 2, total: 5 }, false)).toEqual({ on: 2, text: "Step 3 of 5" });
    expect(progressInfo({ done: 5, total: 5 }, false)).toEqual({ on: 5, text: "Step 5 of 5" });
    expect(progressInfo({ done: 1, total: 5 }, true)).toEqual({ on: 5, text: "Step 5 of 5" });
  });
  it("makes an avatar with a safe fallback", () => {
    expect(makeAvatar("acts", null, "").action).toBe("tool");
    expect(makeAvatar("nonsense" as never, "read", null).state).toBe("idle");
    expect(makeAvatar("success", null, null).priority).toBe(true);
    expect(makeAvatar("thinks", null, null).priority).toBe(false);
  });

  const snap = (over: Partial<Snapshot>): Snapshot => ({
    agents: {
      Lead: { name: "Lead", displayName: "Lead", parent: null, state: "idle", action: null, label: null, lastEventT: 0 },
      Writer: { name: "Writer", displayName: "Scribe", parent: "Lead", state: "acts", action: "write", label: "Note", lastEventT: 0 },
    },
    lead: "Lead", focus: "Writer", helperCount: 1,
    caption: { agent: "Writer", agentName: "Scribe", text: "Writes", kind: "template" },
    progress: null, goal: "g", ended: false, ...over,
  });
  it("shows delegate when a helper works and the lead is idle", () => {
    const view = deriveView(snap({}));
    expect(view.avatar.state).toBe("acts");
    expect(view.avatar.action).toBe("delegate");
    expect(view.helperFocus).toBe(true);
    expect(view.caption?.by).toBe("Scribe");
    expect(view.name).toBe("Lead");
  });
  it("shows no by-name for the lead and no delegate when the lead works", () => {
    const s = snap({ focus: "Lead", caption: { agent: "Lead", agentName: "Lead", text: "Thinks", kind: "template" } });
    const view = deriveView(s);
    expect(view.caption?.by).toBeNull();
    expect(view.helperFocus).toBe(false);
    expect(view.avatar.state).toBe("idle");
  });
  it("handles no agents and a missing lead", () => {
    const e = deriveView({ agents: {}, lead: null, focus: null, helperCount: 0, caption: null, progress: null, goal: "", ended: false });
    expect(e.avatar.state).toBe("idle");
    expect(e.name).toBeNull();
    const m = deriveView(snap({ lead: null }));
    expect(m.name).toBe("Lead");
  });
});
