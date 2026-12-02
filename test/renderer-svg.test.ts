import { readdirSync, readFileSync } from "node:fs";

const names = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).map((e) => e.name);
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { sanitizeSvg, withUid } from "../src/renderer/svg";

const skinDir = join(dirname(fileURLToPath(import.meta.url)), "..", "skins", "abstract");

describe("sanitizeSvg", () => {
  it("removes script, foreignObject, handlers, bad hrefs and style", () => {
    const dirty =
      '<svg viewBox="0 0 1 1" onload="x()"><script>alert(1)</script><g onclick="x()" style="fill:red">' +
      '<path d="M0 0" fill="url(#a)"/><use href="http://evil/x"/><circle r="1" fill="url(http://evil/a)"/></g>' +
      '<foreignObject><div>hi</div></foreignObject><image href="data:..."/><a href="javascript:x()"><path d="M1 1"/></a>' +
      '<!-- c --><![CDATA[x]]></svg>';
    const out = sanitizeSvg(dirty) as string;
    expect(out).not.toMatch(/script|onload|onclick|style|foreignObject|http|javascript|image|<use|<a|div|CDATA|<!--/i);
    expect(out).toContain('<path d="M0 0" fill="url(#a)"/>');
    expect(out).toContain('<circle r="1"/>');
    expect(out.startsWith('<svg viewBox="0 0 1 1">')).toBe(true);
    expect(out.endsWith("</svg>")).toBe(true);
  });
  it("keeps a href that starts with #", () => {
    expect(sanitizeSvg('<svg><g href="#a"/></svg>')).toContain('href="#a"');
    expect(sanitizeSvg('<svg><g xlink:href="//x"/></svg>')).not.toContain("href");
  });
  it("needs an svg root and drops a second root", () => {
    expect(sanitizeSvg("<div></div>")).toBeNull();
    expect(sanitizeSvg("not svg")).toBeNull();
    expect(sanitizeSvg("<svg/><svg><g/></svg>")).toBe("<svg/>");
  });
  it("closes what is left open and escapes attribute text", () => {
    expect(sanitizeSvg('<svg><g id=\'a"b\'>')).toBe('<svg><g id="a&quot;b"></g></svg>');
  });
  it("does not change any skin file except for nothing that matters", () => {
    for (const dir of ["states", "objects"]) {
      for (const f of names(join(skinDir, dir))) {
        const text = readFileSync(join(skinDir, dir, f), "utf8").trim();
        expect(sanitizeSvg(text), `${dir}/${f}`).toBe(text);
      }
    }
  });
});

describe("withUid", () => {
  it("replaces each __UID__ and strips other characters from the id", () => {
    expect(withUid('id="a__UID__" x="url(#a__UID__)"', "u-1;")).toBe('id="au1" x="url(#au1)"');
  });
});
