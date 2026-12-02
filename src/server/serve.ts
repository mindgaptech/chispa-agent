/**
 * Static file server for dist/renderer. Node `http` only, no framework, no outbound network.
 * Listens on 127.0.0.1 only. Port from CHISPA_PORT (default 4173).
 */
import { createServer, type Server } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_PORT = 4173;
export const HOST = "127.0.0.1";

export const MIME: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jsonl": "application/x-ndjson; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

/**
 * Map a request URL to a file path under `root`, or null if it is not allowed.
 * Blocks `..`, encoded separators, NUL bytes and backslashes.
 */
export function resolveRequestPath(root: string, rawUrl: string): string | null {
  const pathPart = rawUrl.split("?")[0]!.split("#")[0]!;
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathPart);
  } catch {
    return null;
  }
  if (decoded.includes("\0") || decoded.includes("\\")) return null;
  if (decoded.split("/").some((seg) => seg === "..")) return null;
  const rel = decoded.endsWith("/") ? decoded + "index.html" : decoded;
  const full = resolve(join(root, rel));
  if (full !== root && !full.startsWith(root + sep)) return null;
  return full;
}

/** A session name: letters, digits, `_` and `-`. Never a path. */
export const SESSION_NAME = /^[a-z0-9_-]{1,64}$/;

/**
 * Map `/session/<name>` to `<root>/samples/<name>.jsonl`.
 * Returns null when the URL is not a session URL or the name is not valid, so the caller can
 * answer 404. The renderer sends a name and the server decides the file.
 */
export function resolveSessionPath(root: string, rawUrl: string): string | null {
  const pathPart = rawUrl.split("?")[0]!.split("#")[0]!;
  const m = /^\/session\/([^/]*)$/.exec(pathPart);
  if (!m) return null;
  const name = m[1]!;
  if (!SESSION_NAME.test(name)) return null;
  return join(root, "samples", `${name}.jsonl`);
}

/** Create the server (not started). */
export function createStaticServer(rootDir: string): Server {
  const root = resolve(rootDir);
  return createServer((req, res) => {
    void (async () => {
      const send = (status: number, body: string) =>
        res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" }).end(body);
      if (req.method !== "GET" && req.method !== "HEAD") return send(405, "Method not allowed");
      const url = req.url ?? "/";
      const isSession = url.split("?")[0]!.startsWith("/session/");
      const file = isSession ? resolveSessionPath(root, url) : resolveRequestPath(root, url);
      if (!file) return isSession ? send(404, "Not found") : send(400, "Bad request");
      try {
        if (!(await stat(file)).isFile()) return send(404, "Not found");
        const data = await readFile(file);
        res.writeHead(200, {
          "Content-Type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream",
          "Content-Length": data.length,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(req.method === "HEAD" ? undefined : data);
      } catch {
        send(404, "Not found");
      }
    })();
  });
}

export function portFromEnv(env: Record<string, string | undefined>): number {
  const raw = env.CHISPA_PORT;
  if (raw === undefined || raw === "") return DEFAULT_PORT;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 65535) throw new Error("CHISPA_PORT must be a port number");
  return n;
}

const isMain = process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "dist", "renderer");
  const port = portFromEnv(process.env);
  const server = createStaticServer(root);
  server.on("error", (e) => {
    console.error(`Server error: ${e.message}`);
    process.exit(1);
  });
  server.listen(port, HOST, () => {
    const a = server.address();
    const p = typeof a === "object" && a ? a.port : port;
    console.log(`Chispa Agent: http://${HOST}:${p}/`);
  });
}
