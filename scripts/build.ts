/**
 * Build: bundle src/renderer/main.ts into dist/renderer/ and copy the static files.
 * The typecheck runs before this script (see package.json). To copy more files, add to COPY_LIST.
 */
import { build } from "esbuild";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist", "renderer");

/** What to copy into dist/renderer/. `dir` is relative to the repo root; `match` tests a file name. */
interface CopyRule { dir: string; match: RegExp; recursive: boolean; flatten?: boolean }
export const COPY_LIST: CopyRule[] = [
  { dir: "src/renderer", match: /\.(html|css)$/, recursive: true, flatten: false },
  { dir: "skins", match: /./, recursive: true },
  { dir: "samples", match: /\.jsonl$/, recursive: false },
];
/**
 * Fonts (SIL OFL 1.1): from the approved dev dependencies to dist/renderer/fonts/.
 * Only the latin and latin-ext files with the variable axes are copied, plus each licence text.
 */
export const FONT_FILES: ReadonlyArray<{ pkg: string; files: string[] }> = [
  {
    pkg: "bricolage-grotesque",
    files: ["bricolage-grotesque-latin-opsz-normal.woff2", "bricolage-grotesque-latin-ext-opsz-normal.woff2"],
  },
  { pkg: "figtree", files: ["figtree-latin-wght-normal.woff2", "figtree-latin-ext-wght-normal.woff2"] },
];
/** Single files. */
export const COPY_FILES = ["chispa.config.json"];

function copyTo(src: string, destRel: string): void {
  const dest = join(out, destRel);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
}

function walk(dir: string, rule: CopyRule, base: string, destPrefix: string): void {
  if (!existsSync(dir)) return;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, ent.name);
    if (ent.isDirectory()) {
      if (rule.recursive) walk(full, rule, base, destPrefix);
    } else if (rule.match.test(ent.name)) {
      copyTo(full, join(destPrefix, relative(base, full)));
    }
  }
}

rmSync(join(root, "dist"), { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  entryPoints: [join(root, "src/renderer/main.ts")],
  bundle: true,
  format: "esm",
  target: "es2022",
  outfile: join(out, "main.js"),
  sourcemap: false,
  logLevel: "warning",
});

for (const rule of COPY_LIST) {
  const base = join(root, rule.dir);
  // src/renderer files go to the top of dist/renderer; skins/ and samples/ keep their folder name.
  const prefix = rule.dir === "src/renderer" ? "" : rule.dir;
  walk(base, rule, base, prefix);
}
for (const { pkg, files } of FONT_FILES) {
  const base = join(root, "node_modules", "@fontsource-variable", pkg);
  for (const f of files) copyTo(join(base, "files", f), join("fonts", f));
  copyTo(join(base, "LICENSE"), join("fonts", `${pkg}-LICENSE.txt`));
}
for (const f of COPY_FILES) copyTo(join(root, f), f);
console.log("built dist/renderer");
