// Minimal ambient declarations for the Node APIs that the server, scripts and tests use.
// @types/node is not an approved dependency, so only what is needed is declared here.
declare module "node:http" {
  interface IncomingMessage { url?: string; method?: string }
  interface ServerResponse {
    writeHead(status: number, headers?: Record<string, string | number>): ServerResponse;
    end(data?: string | Uint8Array): void;
  }
  interface Server {
    listen(port: number, host: string, cb?: () => void): Server;
    close(cb?: () => void): Server;
    address(): { port: number; address: string } | string | null;
    on(event: "error", cb: (e: Error) => void): Server;
  }
  function createServer(handler: (req: IncomingMessage, res: ServerResponse) => void): Server;
}
declare module "node:fs" {
  function readFileSync(path: string, enc: "utf8"): string;
  function writeFileSync(path: string, data: string): void;
  function mkdirSync(path: string, opts?: { recursive?: boolean }): void;
  function copyFileSync(src: string, dest: string): void;
  function readdirSync(path: string, opts: { withFileTypes: true }): { name: string; isDirectory(): boolean }[];
  function existsSync(path: string): boolean;
  function rmSync(path: string, opts?: { recursive?: boolean; force?: boolean }): void;
}
declare module "node:fs/promises" {
  function readFile(path: string): Promise<Uint8Array>;
  function stat(path: string): Promise<{ isFile(): boolean }>;
}
declare module "node:path" {
  function resolve(...p: string[]): string;
  function join(...p: string[]): string;
  function dirname(p: string): string;
  function extname(p: string): string;
  function relative(from: string, to: string): string;
  const sep: string;
}
declare module "node:url" {
  function fileURLToPath(u: string | URL): string;
}
declare const process: { env: Record<string, string | undefined>; exit(code?: number): never; argv: string[] };
declare const console: { log(...a: unknown[]): void; error(...a: unknown[]): void };
declare function fetch(url: string): Promise<{ status: number; headers: { get(n: string): string | null } }>;
interface ImportMeta { readonly url: string }
