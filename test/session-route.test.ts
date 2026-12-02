import type { Server } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HOST, createStaticServer, resolveSessionPath } from "../src/server/serve";

describe("resolveSessionPath", () => {
  it("maps a valid name to samples/<name>.jsonl", () => {
    expect(resolveSessionPath("/r", "/session/party-team")).toBe("/r/samples/party-team.jsonl");
    expect(resolveSessionPath("/r", "/session/a_1?x=1")).toBe("/r/samples/a_1.jsonl");
  });
  it("rejects anything that is not a plain name", () => {
    for (const u of ["/session/", "/session/..", "/session/a/b", "/session/%2e%2e", "/session/A", "/session/a.b", "/session/a%2fb", "/session/" + "a".repeat(65), "/sessions/x", "/x"]) {
      expect(resolveSessionPath("/r", u), u).toBeNull();
    }
  });
});

describe("session route", () => {
  let server: Server;
  let base = "";
  beforeAll(async () => {
    // The repo root has samples/birthday-site.jsonl and package.json (a file that must stay out of reach).
    const root = join(dirname(fileURLToPath(import.meta.url)), "..");
    server = createStaticServer(root);
    await new Promise<void>((ok) => server.listen(0, HOST, ok));
    const a = server.address();
    base = `http://${HOST}:${typeof a === "object" && a ? a.port : 0}`;
  });
  afterAll(() => new Promise<void>((ok) => server.close(() => ok())));

  it("serves a session by name", async () => {
    const r = await fetch(`${base}/session/birthday-site`);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("ndjson");
  });
  it("answers 404 for an unknown name and for a path", async () => {
    expect((await fetch(`${base}/session/nope`)).status).toBe(404);
    expect((await fetch(`${base}/session/..%2fpackage.json`)).status).toBe(404);
    expect((await fetch(`${base}/session/birthday-site.jsonl`)).status).toBe(404);
  });
});
