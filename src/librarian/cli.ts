#!/usr/bin/env bun
// Usage:
//   GK_IDENTITY=engineering bun run src/librarian/cli.ts "what's the architecture?"
//   bun run src/librarian/cli.ts --token <jwt> "what's the forecast?"
//   bun run src/librarian/cli.ts --backend ollama "explain the deployment pipeline"

import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { LibrarianAgent } from "./agent.js";
import { ClaudeBackend } from "./backends/claude.js";
import { OllamaBackend } from "./backends/ollama.js";

const __dir = dirname(fileURLToPath(import.meta.url));
const root = join(__dir, "../..");

const args = process.argv.slice(2);

function parseArgs() {
  let token: string | undefined;
  let backend: "claude" | "ollama" = "claude";
  let model: string | undefined;
  const question: string[] = [];

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--token" && args[i + 1]) { token = args[++i]; }
    else if (args[i] === "--backend" && args[i + 1]) { backend = args[++i] as "claude" | "ollama"; }
    else if (args[i] === "--model" && args[i + 1]) { model = args[++i]; }
    else { question.push(args[i]); }
  }

  return { token, backend, model, question: question.join(" ") };
}

const { token: argToken, backend, model, question } = parseArgs();

if (!question) {
  console.error('Usage: bun run src/librarian/cli.ts "your question"');
  console.error('       GK_IDENTITY=engineering bun run src/librarian/cli.ts "your question"');
  process.exit(1);
}

// Resolve token: --token flag > GK_TOKEN env > GK_IDENTITY shortcut (dev only)
function resolveToken(): string {
  if (argToken) return argToken;
  if (process.env.GK_TOKEN) return process.env.GK_TOKEN;

  const identity = process.env.GK_IDENTITY;
  if (identity) {
    const tokensPath = join(root, "scripts", "test-tokens.json");
    try {
      const tokens = JSON.parse(readFileSync(tokensPath, "utf-8")) as Record<string, string>;
      if (tokens[identity]) return tokens[identity];
      console.error(`Unknown GK_IDENTITY: '${identity}'. Available: ${Object.keys(tokens).join(", ")}`);
    } catch {
      console.error("GK_IDENTITY set but scripts/test-tokens.json not found. Run: bun run scripts/generate-tokens.ts");
    }
    process.exit(1);
  }

  console.error("No token provided. Use --token <jwt>, GK_TOKEN=<jwt>, or GK_IDENTITY=engineering|sales");
  process.exit(1);
}

const token = resolveToken();
const gatekeeperUrl = process.env.GK_URL ?? "http://localhost:3000";

const llm =
  backend === "ollama"
    ? new OllamaBackend(process.env.GK_OLLAMA_URL, model)
    : new ClaudeBackend(undefined, model);

const agent = new LibrarianAgent({
  gatekeeperUrl,
  token,
  llm,
  onToolCall: (name, input) => {
    process.stderr.write(`  [tool] ${name}(${JSON.stringify(input)})\n`);
  },
});

console.error(`Asking as: ${backend === "ollama" ? "ollama" : "claude"} | gatekeeper: ${gatekeeperUrl}\n`);
const answer = await agent.ask(question);
console.log(answer);
