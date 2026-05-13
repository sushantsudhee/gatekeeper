#!/usr/bin/env bun
// One-command demo: starts JWKS, OPA, Gatekeeper, and Librarian.
// Usage: bun run demo
//
// What it does:
//   1. Generates test keys + tokens if missing
//   2. Starts JWKS dev server (port 4456)
//   3. Starts OPA (port 8181)
//   4. Starts Gatekeeper MCP server (port 3000)
//   5. Starts Librarian chat UI (port 3001)
//   6. Prints URLs and test tokens
//
// Stop with Ctrl+C — all child processes are cleaned up.

import { spawn, type ChildProcess } from "child_process";
import { existsSync, readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dir = dirname(fileURLToPath(import.meta.url));
const root = join(__dir, "..");

const services: { name: string; proc: ChildProcess; color: string }[] = [];

const colors = {
  jwks: "\x1b[36m",       // cyan
  opa: "\x1b[35m",        // magenta
  gatekeeper: "\x1b[33m", // yellow
  librarian: "\x1b[32m",  // green
  meta: "\x1b[34m",       // blue
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
};

function log(name: keyof typeof colors, msg: string) {
  const label = name.padEnd(11);
  console.log(`${colors[name]}${label}${colors.reset} ${colors.dim}│${colors.reset} ${msg}`);
}

function pipe(name: keyof typeof colors, proc: ChildProcess) {
  proc.stdout?.on("data", (data: Buffer) => {
    for (const line of data.toString().split("\n")) {
      if (line.trim()) log(name, line.trim());
    }
  });
  proc.stderr?.on("data", (data: Buffer) => {
    for (const line of data.toString().split("\n")) {
      if (line.trim()) log(name, `${colors.dim}${line.trim()}${colors.reset}`);
    }
  });
}

async function waitForPort(name: string, url: string, timeoutMs = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`${name} did not become ready in ${timeoutMs}ms`);
}

function shutdown() {
  console.log(`\n${colors.meta}━━ Shutting down...${colors.reset}`);
  for (const s of services.reverse()) {
    try { s.proc.kill("SIGTERM"); } catch {}
  }
  setTimeout(() => process.exit(0), 500);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

// ─── Step 0: Prerequisite checks ─────────────────────────────────────────────
console.log(`${colors.bold}${colors.meta}━━━ Gatekeeper Demo ━━━${colors.reset}\n`);

const opaPath = await (async () => {
  const which = spawn("which", ["opa"]);
  let out = "";
  which.stdout.on("data", (d) => { out += d.toString(); });
  await new Promise((r) => which.on("close", r));
  return out.trim();
})();

if (!opaPath) {
  console.error(`${colors.bold}✗ OPA not installed.${colors.reset} Install with: ${colors.bold}brew install opa${colors.reset}`);
  process.exit(1);
}
log("meta", `✓ OPA found at ${opaPath}`);

// Generate test keys + tokens if missing
if (!existsSync(join(root, "scripts/test-keys.json"))) {
  log("meta", "Generating test ES256 keys...");
  const keygen = spawn("bun", ["run", "scripts/generate-keys.ts"], { cwd: root });
  await new Promise((r) => keygen.on("close", r));
}
if (!existsSync(join(root, "scripts/test-tokens.json"))) {
  log("meta", "Generating test JWTs...");
  const tokgen = spawn("bun", ["run", "scripts/generate-tokens.ts"], { cwd: root });
  await new Promise((r) => tokgen.on("close", r));
}
log("meta", "✓ Test keys + tokens ready");

// ─── Step 1: JWKS dev server ─────────────────────────────────────────────────
const jwks = spawn("bun", ["run", "scripts/jwks-server.ts"], { cwd: root });
pipe("jwks", jwks);
services.push({ name: "jwks", proc: jwks, color: colors.jwks });
await waitForPort("JWKS", "http://localhost:4456/.well-known/jwks.json");

// ─── Step 2: OPA ──────────────────────────────────────────────────────────────
const opa = spawn(opaPath, ["run", "--server", "--addr", "0.0.0.0:8181", "--log-level", "error", "policies/gatekeeper.rego"], { cwd: root });
pipe("opa", opa);
services.push({ name: "opa", proc: opa, color: colors.opa });
await waitForPort("OPA", "http://localhost:8181/health");

// ─── Step 3: Gatekeeper ───────────────────────────────────────────────────────
const gk = spawn("bun", ["run", "src/cli.ts"], {
  cwd: root,
  env: { ...process.env, GK_KB_PATH: "./docs", GK_ROLES_PATH: "./roles.yaml", GK_OPA_URL: "http://localhost:8181", GK_PORT: "3000" },
});
pipe("gatekeeper", gk);
services.push({ name: "gatekeeper", proc: gk, color: colors.gatekeeper });
await waitForPort("Gatekeeper", "http://localhost:3000/health");

// ─── Step 4: Librarian ────────────────────────────────────────────────────────
if (!process.env.ANTHROPIC_API_KEY) {
  log("meta", `${colors.dim}(no ANTHROPIC_API_KEY — librarian will start but /ask will 401)${colors.reset}`);
}
const lib = spawn("bun", ["run", "src/librarian/index.ts"], {
  cwd: root,
  env: {
    ...process.env,
    GK_LIBRARIAN_PORT: "3001",
    GK_URL: "http://localhost:3000",
    GK_BACKEND: "claude",
    GK_ROLES_PATH: "./roles.yaml",
    GK_KB_PATH: "./docs",
    GK_OPA_URL: "http://localhost:8181",
  },
});
pipe("librarian", lib);
services.push({ name: "librarian", proc: lib, color: colors.librarian });
await waitForPort("Librarian", "http://localhost:3001/health");

// ─── Done ─────────────────────────────────────────────────────────────────────
const tokens = JSON.parse(readFileSync(join(root, "scripts/test-tokens.json"), "utf-8")) as Record<string, string>;

console.log(`
${colors.bold}${colors.meta}━━━ Ready ━━━${colors.reset}

  ${colors.bold}Chat UI:${colors.reset}      ${colors.bold}http://localhost:3001${colors.reset}
  ${colors.bold}Setup wizard:${colors.reset} http://localhost:3001/setup
  ${colors.bold}Gatekeeper:${colors.reset}   http://localhost:3000/mcp
  ${colors.bold}OPA:${colors.reset}          http://localhost:8181
  ${colors.bold}JWKS:${colors.reset}         http://localhost:4456/.well-known/jwks.json

${colors.dim}Open the chat UI, pick an identity from the dropdown, and ask a question.
Or test via curl with these tokens:${colors.reset}

  ${colors.bold}engineering${colors.reset} (alice@eng.company.com):
    ${colors.dim}${tokens.engineering.slice(0, 60)}...${colors.reset}

  ${colors.bold}sales${colors.reset} (bob@sales.company.com):
    ${colors.dim}${tokens.sales.slice(0, 60)}...${colors.reset}

${colors.dim}Press Ctrl+C to stop all services.${colors.reset}
`);

// Keep alive
await new Promise(() => {});
