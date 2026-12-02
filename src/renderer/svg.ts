/**
 * Sanitiser for skin SVG text (spec section 5.3). Pure string work, no DOM.
 *
 * It reads the text as a list of tags and writes a new string from the allowed parts only:
 * allowed elements, attributes with a safe name, no `on*` attribute, no `style`, and `href` only when
 * it starts with `#`. Text, comments, CDATA, processing instructions and doctypes are dropped.
 * An element that is not allowed is removed with everything inside it.
 * The only text change that the renderer makes after this is {@link withUid}.
 */

export const ALLOWED_ELEMENTS: ReadonlySet<string> = new Set([
  "svg", "g", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon",
  "defs", "radialGradient", "linearGradient", "stop",
]);

const ATTR = /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const SAFE_ATTR_NAME = /^[a-zA-Z][a-zA-Z0-9_:-]*$/;

function escAttr(v: string): string {
  return v.replace(/&(?!(?:[a-zA-Z]+|#[0-9]+|#x[0-9a-fA-F]+);)/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function cleanAttrs(raw: string): string {
  let out = "";
  ATTR.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ATTR.exec(raw)) !== null) {
    const name = m[1] as string;
    const value = m[2] ?? m[3] ?? m[4] ?? "";
    const lower = name.toLowerCase();
    if (!SAFE_ATTR_NAME.test(name)) continue;
    if (lower.startsWith("on")) continue;
    if (lower === "style" || lower.startsWith("xmlns")) continue;
    if (lower === "href" || lower === "xlink:href") {
      if (!value.startsWith("#")) continue;
    }
    // A url() in an attribute may only point to a fragment of the same file.
    if (/url\(/i.test(value) && /url\(\s*['"]?\s*(?!#)/i.test(value)) continue;
    if (/javascript:/i.test(value)) continue;
    out += ` ${name}="${escAttr(value)}"`;
  }
  return out;
}

/** Return a clean SVG string, or null when there is no `<svg>` root. */
export function sanitizeSvg(input: string): string | null {
  const tagRe = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let out = "";
  let skipDepth = 0; // inside a removed element
  let hasRoot = false;
  const stack: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(input)) !== null) {
    if (m[2] === undefined) continue; // comment, cdata, pi, doctype
    const closing = m[1] === "/";
    const name = m[2];
    const rest = m[3] ?? "";
    const selfClosing = !closing && /\/\s*$/.test(rest);
    const allowed = ALLOWED_ELEMENTS.has(name);
    if (skipDepth > 0) {
      if (closing) skipDepth--;
      else if (!selfClosing) skipDepth++;
      continue;
    }
    if (closing) {
      if (stack.length > 0 && stack[stack.length - 1] === name) {
        stack.pop();
        out += `</${name}>`;
      }
      continue;
    }
    if (!allowed || (stack.length === 0 && (name !== "svg" || hasRoot))) {
      if (!selfClosing) skipDepth = 1;
      continue;
    }
    if (name === "svg" && stack.length === 0) hasRoot = true;
    const attrs = cleanAttrs(rest.replace(/\/\s*$/, ""));
    if (selfClosing) out += `<${name}${attrs}/>`;
    else {
      out += `<${name}${attrs}>`;
      stack.push(name);
    }
  }
  if (!hasRoot) return null;
  while (stack.length > 0) out += `</${stack.pop() as string}>`;
  return out;
}

/** Replace each `__UID__` with `uid` (letters and digits only). The one text change after sanitising. */
export function withUid(svg: string, uid: string): string {
  return svg.split("__UID__").join(uid.replace(/[^a-zA-Z0-9]/g, ""));
}
