import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HOST, MIME, createStaticServer, portFromEnv, resolveRequestPath } from "../src/server/serve";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Server } from "node:http";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "samples");

describe("resolveRequestPath", () => {
  const r = resolve("/srv/root");
  it("maps normal paths", () => {
    expect(resolveRequestPath(r, "/a/b.txt?x=1")).toBe("/srv/root/a/b.txt");
    expect(resolveRequestPath(r, "/")).toBe("/srv/root/index.html");
  });
  it("blocks traversal", () => {
    for (const u of ["/../x", "/a/../../x", "/%2e%2e/x", "/a/%2e%2e/%2e%2e/x", "/..%2fx", "/a\\..\\x", "/%00", "/%zz"]) {
      expect(resolveRequestPath(r, u), u).toBeNull();
    }
  });
});

describe("server", () => {
  let server: Server;
  let base = "";
  beforeAll(async () => {
    server = createStaticServer(root);
    await new Promise<void>((ok) => server.listen(0, HOST, ok));
    const a = server.address();
    base = `http://${HOST}:${typeof a === "object" && a ? a.port : 0}`;
  });
  afterAll(() => new Promise<void>((ok) => server.close(() => ok())));

  it("listens on 127.0.0.1 only", () => {
    const a = server.address();
    expect(typeof a === "object" && a ? a.address : "").toBe("127.0.0.1");
  });
  it("serves a jsonl file with its type and blocks traversal", async () => {
    const ok = await fetch(`${base}/birthday-site.jsonl`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toContain("ndjson");
    expect((await fetch(`${base}/../package.json`)).status).not.toBe(200);
    expect((await fetch(`${base}/%2e%2e/package.json`)).status).not.toBe(200);
    expect((await fetch(`${base}/nope`)).status).toBe(404);
  });
  it("has the right MIME types and port default", () => {
    expect(MIME[".woff2"]).toBe("font/woff2");
    expect(MIME[".svg"]).toBe("image/svg+xml");
    expect(portFromEnv({})).toBe(4173);
    expect(portFromEnv({ CHISPA_PORT: "5000" })).toBe(5000);
    expect(() => portFromEnv({ CHISPA_PORT: "abc" })).toThrow();
  });
});
