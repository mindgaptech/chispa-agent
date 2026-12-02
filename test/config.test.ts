import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, parseConfig } from "../src/core/config";

describe("parseConfig", () => {
  it("gives the defaults for an empty object", () => {
    const r = parseConfig({});
    expect(r).toEqual({ ok: true, config: DEFAULT_CONFIG });
    expect(DEFAULT_CONFIG.goal).toBe("Make a birthday page for Ana");
  });
  it("accepts the config file at the root", () => {
    const f = join(dirname(fileURLToPath(import.meta.url)), "..", "chispa.config.json");
    expect(parseConfig(JSON.parse(readFileSync(f, "utf8"))).ok).toBe(true);
  });
  it("accepts a full config", () => {
    const r = parseConfig({ skin: "abstract", colours: { amber: "#FFAA00" }, agents: { Builder: "Chispa" }, goal: "g", captionLevel: 2, session: "party-team" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.config.agents).toEqual({ Builder: "Chispa" });
  });
  for (const [name, input] of [
    ["unknown key", { extra: 1 }],
    ["bad level", { captionLevel: 3 }],
    ["string level", { captionLevel: "1" }],
    ["unknown colour", { colours: { pink: "#FFFFFF" } }],
    ["bad colour value", { colours: { amber: "orange" } }],
    ["agents not strings", { agents: { A: 1 } }],
    ["skin with a path", { skin: "../x" }],
    ["long goal", { goal: "x".repeat(141) }],
    ["not an object", "x"],
  ] as [string, unknown][]) {
    it(`rejects: ${name}`, () => expect(parseConfig(input).ok).toBe(false));
  }
});
