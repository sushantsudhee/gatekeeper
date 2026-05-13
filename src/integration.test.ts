import { expect, test, describe, beforeAll, afterAll } from "bun:test";
import { spawn, type ChildProcess } from "child_process";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dir = dirname(fileURLToPath(import.meta.url));
const root = join(__dir, "..");
const scripts = join(root, "scripts");

const JWKS_PORT = 4456;
const OPA_PORT = 8181;
const GK_PORT = 3001; // use a different port than dev to avoid conflicts

let jwksProc: ChildProcess;
let opaProc: ChildProcess;
let gkProc: ChildProcess;

async function waitForPort(port: number, timeoutMs = 10000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://localhost:${port}/health`).catch(() =>
        fetch(`http://localhost:${port}/.well-known/jwks.json`)
      );
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Port ${port} did not become ready in ${timeoutMs}ms`);
}

async function waitForHealth(url: string, timeoutMs = 10000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`${url} not healthy in ${timeoutMs}ms`);
}

beforeAll(async () => {
  // 1. Start JWKS server
  jwksProc = spawn("bun", ["run", join(scripts, "jwks-server.ts")], {
    stdio: "pipe",
    cwd: root,
  });
  await waitForHealth(`http://localhost:${JWKS_PORT}/.well-known/jwks.json`);

  // 2. Start OPA with the gatekeeper policy
  opaProc = spawn(
    "opa",
    ["run", "--server", "--addr", `0.0.0.0:${OPA_PORT}`, "--log-level", "error",
     join(root, "policies", "gatekeeper.rego")],
    { stdio: "pipe", cwd: root }
  );
  await waitForHealth(`http://localhost:${OPA_PORT}/health`);

  // 3. Start gatekeeper
  gkProc = spawn(
    "bun",
    ["run", join(root, "src", "cli.ts")],
    {
      stdio: "pipe",
      cwd: root,
      env: {
        ...process.env,
        GK_KB_PATH: join(root, "docs"),
        GK_ROLES_PATH: join(root, "roles.yaml"),
        GK_OPA_URL: `http://localhost:${OPA_PORT}`,
        GK_PORT: String(GK_PORT),
      },
    }
  );
  await waitForHealth(`http://localhost:${GK_PORT}/health`);
}, 30000);

afterAll(() => {
  gkProc?.kill();
  opaProc?.kill();
  jwksProc?.kill();
});

// Load pre-generated test tokens
const tokens = JSON.parse(readFileSync(join(scripts, "test-tokens.json"), "utf-8")) as {
  engineering: string;
  sales: string;
};

// Parse a response that may be application/json or text/event-stream (SSE)
async function parseMcpResponse(res: Response): Promise<{
  result?: { content: Array<{ text: string }>; isError?: boolean };
  error?: unknown;
}> {
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("text/event-stream")) {
    const text = await res.text();
    // Each SSE message: "data: {...}\n\n"
    for (const line of text.split("\n")) {
      if (line.startsWith("data: ")) {
        return JSON.parse(line.slice(6));
      }
    }
    throw new Error("No data line in SSE response");
  }
  return res.json();
}

async function mcpPost(token: string, body: object) {
  const res = await fetch(`http://localhost:${GK_PORT}/mcp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  return parseMcpResponse(res);
}

async function queryKb(token: string, query: string) {
  return mcpPost(token, {
    jsonrpc: "2.0",
    method: "tools/call",
    params: { name: "query_kb", arguments: { query } },
    id: 1,
  });
}

describe("gatekeeper integration", () => {
  test("engineering token sees engineering files only", async () => {
    const resp = await queryKb(tokens.engineering, "architecture");
    expect(resp.result).toBeDefined();
    const text = resp.result!.content[0].text;
    const body = JSON.parse(text);
    const paths = body.results.map((r: { file: string }) => r.file) as string[];
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.every((p) => p.startsWith("engineering/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("sales/"))).toBe(false);
  }, 15000);

  test("sales token sees sales files but never engineering files", async () => {
    const resp = await queryKb(tokens.sales, "forecast");
    expect(resp.result).toBeDefined();
    const text = resp.result!.content[0].text;
    const body = JSON.parse(text);
    const paths = body.results.map((r: { file: string }) => r.file) as string[];
    expect(paths.length).toBeGreaterThan(0);
    // Sales may also see onboarding/external-tagged files — that's by design (OR semantics).
    // The critical security property: no engineering/ files leak to sales.
    expect(paths.some((p) => p.startsWith("sales/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("engineering/"))).toBe(false);
  }, 15000);

  test("same query returns different files for different identities", async () => {
    const [engResp, salesResp] = await Promise.all([
      queryKb(tokens.engineering, "internal"),
      queryKb(tokens.sales, "internal"),
    ]);
    const engPaths = JSON.parse(engResp.result!.content[0].text).results.map(
      (r: { file: string }) => r.file
    ) as string[];
    const salesPaths = JSON.parse(salesResp.result!.content[0].text).results.map(
      (r: { file: string }) => r.file
    ) as string[];
    // Their result sets must not overlap
    const overlap = engPaths.filter((p) => salesPaths.includes(p));
    expect(overlap).toHaveLength(0);
  }, 15000);

  test("engineering token cannot read sales files via get_kb_file", async () => {
    const body = await mcpPost(tokens.engineering, {
      jsonrpc: "2.0",
      method: "tools/call",
      params: { name: "get_kb_file", arguments: { path: "sales/q4-forecast.md" } },
      id: 2,
    });
    // Should get an error result (404)
    expect(body.result?.isError).toBe(true);
  }, 15000);

  test("health endpoint reports kb file count", async () => {
    const res = await fetch(`http://localhost:${GK_PORT}/health`);
    const body = await res.json() as { status: string; kb_files: number };
    expect(body.status).toBe("ok");
    expect(body.kb_files).toBeGreaterThan(10);
  });
});
