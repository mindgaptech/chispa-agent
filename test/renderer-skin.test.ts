import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const names = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).map((e) => e.name);
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { OBJECT_KEYS, STATE_KEYS, objectFor, resolveColours, tokenName, validateManifest } from "../src/renderer/skinManifest";

const skinDir = join(dirname(fileURLToPath(import.meta.url)), "..", "skins", "abstract");
const raw = JSON.parse(readFileSync(join(skinDir, "skin.json"), "utf8")) as Record<string, unknown>;

describe("abstract skin folder", () => {
  const res = validateManifest(raw);
  it("has a valid manifest", () => {
    expect(res.ok).toBe(true);
  });
  it("has one file for each state, object and mark, and no extra svg", () => {
    if (!res.ok) throw new Error("invalid");
    const m = res.manifest;
    expect(Object.keys(m.states).sort()).toEqual([...STATE_KEYS].sort());
    expect(Object.keys(m.objects).sort()).toEqual([...OBJECT_KEYS].sort());
    const listed = new Set([...Object.values(m.states), ...Object.values(m.objects), ...Object.values(m.marks)]);
    for (const p of listed) expect(existsSync(join(skinDir, p)), p).toBe(true);
    const onDisk = [...names(join(skinDir, "states")).map((f) => `states/${f}`), ...names(join(skinDir, "objects")).map((f) => `objects/${f}`)];
    expect(onDisk.sort()).toEqual([...listed].sort());
  });
  it("uses __UID__ in every gradient id and uses no hard-coded colour in the files", () => {
    for (const dir of ["states", "objects"]) {
      for (const f of names(join(skinDir, dir))) {
        const t = readFileSync(join(skinDir, dir, f), "utf8");
        for (const m of t.matchAll(/\bid="([^"]*)"/g)) expect(m[1], f).toContain("__UID__");
        expect(t, f).not.toMatch(/#[0-9a-fA-F]{3,6}\b(?!["')]*\))/);
        expect(t.replace(/url\(#[^)]*\)/g, ""), f).not.toMatch(/(fill|stroke|stop-color)="#/);
      }
    }
  });
  it("css: every selector starts with .skin-abstract", () => {
    const css = readFileSync(join(skinDir, "skin.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    // Drop at-rule blocks that hold no selectors of their own.
    const noKeyframes = css.replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "").replace(/@property[^{]+\{[^}]*\}/g, "");
    const selectors = [...noKeyframes.matchAll(/(^|\})\s*([^{}@]+)\{/g)].map((m) => (m[2] as string).trim());
    expect(selectors.length).toBeGreaterThan(20);
    for (const group of selectors) for (const s of group.split(",")) expect(s.trim(), s).toMatch(/^\.skin-abstract\b/);
  });
});

describe("validateManifest", () => {
  const bad = (patch: (m: Record<string, any>) => void) => {
    const m = JSON.parse(JSON.stringify(raw)) as Record<string, any>;
    patch(m);
    return validateManifest(m);
  };
  it("fails on a missing state or object", () => {
    expect(bad((m) => delete m.states.idle).ok).toBe(false);
    expect(bad((m) => delete m.objects.tool).ok).toBe(false);
  });
  it("fails on a path that is not safe", () => {
    expect(bad((m) => (m.states.idle = "../x.svg")).ok).toBe(false);
    expect(bad((m) => (m.states.idle = "states/idle.png")).ok).toBe(false);
    expect(bad((m) => (m.objects.read = "http://x/y.svg")).ok).toBe(false);
  });
  it("fails on a stateObjects entry that points to nothing", () => {
    expect(bad((m) => (m.stateObjects.waits = "nope")).ok).toBe(false);
    expect(bad((m) => (m.stateObjects.acts = "read")).ok).toBe(false);
  });
  it("fails when it is not an object", () => {
    expect(validateManifest(null).ok).toBe(false);
    expect(validateManifest([]).ok).toBe(false);
  });
});

describe("colours and objects", () => {
  it("maps keys to custom property names", () => {
    expect(tokenName("night2")).toBe("--night-2");
    expect(tokenName("skyDeep")).toBe("--sky-deep");
    expect(tokenName("rest")).toBe("--rest");
    expect(tokenName("magentaDeep")).toBe("--magenta-deep");
  });
  it("applies only valid config colours for keys of the skin", () => {
    const res = validateManifest(raw);
    if (!res.ok) throw new Error("invalid");
    const r = resolveColours(res.manifest, { amber: "#112233", sky: "red", nope: "#112233", leaf: "#12345" });
    const map = new Map(r.tokens);
    expect(map.get("--amber")).toBe("#112233");
    expect(map.get("--sky")).toBe("#5FA8D3");
    expect(map.get("--leaf")).toBe("#8CC56B");
    expect(map.has("--nope")).toBe(false);
    expect(r.ignored).toBe(true);
    expect(resolveColours(res.manifest, {}).ignored).toBe(false);
  });
  it("picks the object of a state", () => {
    const res = validateManifest(raw);
    if (!res.ok) throw new Error("invalid");
    const m = res.manifest;
    expect(objectFor(m, "acts", "write")).toBe("write");
    expect(objectFor(m, "acts", null)).toBe("tool");
    expect(objectFor(m, "acts", "unknown")).toBe("tool");
    expect(objectFor(m, "waits", null)).toBe("ask_human");
    expect(objectFor(m, "setback", null)).toBe("retry");
    expect(objectFor(m, "done", null)).toBe("done");
    expect(objectFor(m, "success", null)).toBeNull();
    expect(objectFor(m, "idle", null)).toBeNull();
    expect(objectFor(m, "toString", null)).toBeNull();
  });
});
