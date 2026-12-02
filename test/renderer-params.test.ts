import { describe, expect, it } from "vitest";
import { parseParams, queryMap } from "../src/renderer/params";

describe("parseParams", () => {
  it("has defaults", () => {
    const p = parseParams("");
    expect(p).toMatchObject({ speed: 1, layout: "auto", rec: false, lock: false, motionOff: false, helpers: 0, focusHelper: false, action: "read" });
    expect(p.session).toBeUndefined();
    expect(p.preview).toBeUndefined();
    expect(p.notes).toEqual([]);
  });
  it("reads valid values", () => {
    const p = parseParams("?session=party-team&speed=16&layout=wide&level=2&rec=1&lock=1&delay=2.5&motion=0&preview=waits&helpers=3&focus=helper");
    expect(p).toMatchObject({ session: "party-team", speed: 16, layout: "wide", level: 2, rec: true, lock: true, delay: 2.5, motionOff: true, preview: "waits", helpers: 3, focusHelper: true });
    expect(p.notes).toEqual([]);
  });
  it("fit wins as a value and is 10 to 3600", () => {
    expect(parseParams("?fit=60").fit).toBe(60);
    for (const v of ["9", "3601", "abc", "6.5", "-10", ""]) expect(parseParams(`?fit=${v}`).fit, v).toBeUndefined();
  });
  it("rejects a session name that is a path", () => {
    for (const v of ["../x", "a/b", "A", "x.y", "", "a".repeat(65), "%2e%2e%2fx"]) {
      const p = parseParams(`?session=${v}`);
      expect(p.session, v).toBeUndefined();
      expect(p.notes.length, v).toBe(1);
    }
  });
  it("names a bad value without repeating it", () => {
    const p = parseParams("?speed=7&layout=sideways&level=9&preview=<script>&motion=1&helpers=10&focus=lead&delay=31");
    expect(p.speed).toBe(1);
    expect(p.layout).toBe("auto");
    expect(p.notes).toHaveLength(8);
    for (const n of p.notes) {
      expect(n).not.toMatch(/sideways|script|31/);
      expect(n).toMatch(/is not valid/);
    }
  });
  it("action alone implies preview=acts", () => {
    const p = parseParams("?action=browse");
    expect(p.preview).toBe("acts");
    expect(p.action).toBe("browse");
  });
  it("action with another preview keeps that preview", () => {
    expect(parseParams("?preview=done&action=write").preview).toBe("done");
  });
  it("bad action is ignored", () => {
    const p = parseParams("?action=rm");
    expect(p.preview).toBeUndefined();
    expect(p.action).toBe("read");
    expect(p.notes).toHaveLength(1);
  });
  it("first value wins, bad encoding is skipped", () => {
    expect(queryMap("a=1&a=2").get("a")).toBe("1");
    expect(queryMap("%zz=1&b=2").has("%zz")).toBe(false);
    expect(queryMap("q=a+b").get("q")).toBe("a b");
  });
});
