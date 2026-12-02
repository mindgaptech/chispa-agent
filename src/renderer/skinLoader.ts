/** Loads a skin folder from the local server (spec 5.5). Browser only. */
import { sanitizeSvg } from "./svg";
import { SKIN_NAME, validateManifest, type SkinManifest } from "./skinManifest";

export interface LoadedSkin {
  readonly manifest: SkinManifest;
  /** Sanitised SVG text for each state. */
  readonly states: Readonly<Record<string, string>>;
  /** Sanitised SVG text for each object key and mark key. */
  readonly objects: Readonly<Record<string, string>>;
  readonly link: HTMLLinkElement;
}

export const LOAD_TIMEOUT_MS = 5000;
export const DEFAULT_SKIN = "abstract";

async function getText(url: string, signal: AbortSignal): Promise<string> {
  const r = await fetch(url, { signal, cache: "no-store" });
  if (!r.ok) throw new Error("file did not load");
  return r.text();
}

/** Load one skin. Throws when anything is wrong. On failure the stylesheet link is removed. */
export async function loadSkin(name: string): Promise<LoadedSkin> {
  if (!SKIN_NAME.test(name)) throw new Error("skin name is not valid");
  const base = `/skins/${name}/`;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), LOAD_TIMEOUT_MS);
  let link: HTMLLinkElement | null = null;
  try {
    const parsed: unknown = JSON.parse(await getText(base + "skin.json", ctl.signal));
    const res = validateManifest(parsed);
    if (!res.ok) throw new Error("skin.json is not valid");
    const manifest = res.manifest;
    if (manifest.name !== name) throw new Error("skin name does not match its folder");

    const cssLoaded = new Promise<HTMLLinkElement>((ok, fail) => {
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = base + "skin.css";
      l.addEventListener("load", () => ok(l));
      l.addEventListener("error", () => fail(new Error("skin.css did not load")));
      ctl.signal.addEventListener("abort", () => fail(new Error("timeout")));
      document.head.appendChild(l);
      link = l;
    });

    const paths = new Map<string, string>(); // "state:idle" -> path
    for (const [k, p] of Object.entries(manifest.states)) paths.set(`s:${k}`, p);
    for (const [k, p] of Object.entries(manifest.objects)) paths.set(`o:${k}`, p);
    for (const [k, p] of Object.entries(manifest.marks)) paths.set(`o:${k}`, p);
    const entries = [...paths.entries()];
    const [, ...texts] = await Promise.all([
      cssLoaded,
      ...entries.map(([, p]) => getText(base + p, ctl.signal)),
    ]);
    const states: Record<string, string> = {};
    const objects: Record<string, string> = {};
    entries.forEach(([k, _p], i) => {
      const clean = sanitizeSvg(texts[i] as string);
      if (clean === null) throw new Error("an image file is not valid");
      if (k.startsWith("s:")) states[k.slice(2)] = clean;
      else objects[k.slice(2)] = clean;
    });
    return { manifest, states, objects, link: link as unknown as HTMLLinkElement };
  } catch (e) {
    (link as HTMLLinkElement | null)?.remove();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
