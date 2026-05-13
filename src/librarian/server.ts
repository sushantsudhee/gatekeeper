import { createServer, type IncomingMessage, type ServerResponse } from "http";
import { readFileSync, existsSync } from "fs";
import { join, dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { LibrarianAgent } from "./agent.js";
import { ClaudeBackend } from "./backends/claude.js";
import { OllamaBackend } from "./backends/ollama.js";
import { ConfigStore } from "../admin/config-store.js";
import { buildKbTree } from "../admin/kb-tree.js";
import { wizardHtml } from "../admin/wizard.html.js";

const __dir = dirname(fileURLToPath(import.meta.url));
const root = join(__dir, "../..");

export interface LibrarianServerOptions {
  port?: number;
  gatekeeperUrl?: string;
  backend?: "claude" | "ollama";
  model?: string;
  ollamaUrl?: string;
  rolesPath?: string;
  kbPath?: string;
  opaUrl?: string;
}

function makeLlm(opts: LibrarianServerOptions) {
  if (opts.backend === "ollama") {
    return new OllamaBackend(opts.ollamaUrl ?? process.env.GK_OLLAMA_URL, opts.model);
  }
  return new ClaudeBackend(undefined, opts.model);
}

function extractToken(req: IncomingMessage): string | null {
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) return auth.slice(7);
  // Dev shortcut: ?role=engineering reads from test-tokens.json
  const url = new URL(req.url ?? "/", "http://localhost");
  const role = url.searchParams.get("role");
  if (role) {
    const tokensPath = join(root, "scripts", "test-tokens.json");
    if (existsSync(tokensPath)) {
      const tokens = JSON.parse(readFileSync(tokensPath, "utf-8")) as Record<string, string>;
      return tokens[role] ?? null;
    }
  }
  return null;
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString()));
    req.on("error", reject);
  });
}

const HTML = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Gatekeeper Librarian</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f1117; color: #e2e8f0; height: 100vh; display: flex; flex-direction: column; }
  header { padding: 16px 24px; border-bottom: 1px solid #1e2533; display: flex; align-items: center; gap: 12px; }
  header h1 { font-size: 18px; font-weight: 600; color: #fff; }
  header span { font-size: 12px; color: #64748b; background: #1e2533; padding: 3px 8px; border-radius: 4px; }
  #chat { flex: 1; overflow-y: auto; padding: 24px; display: flex; flex-direction: column; gap: 16px; }
  .msg { max-width: 720px; line-height: 1.6; }
  .msg.user { align-self: flex-end; background: #1e40af; color: #fff; padding: 10px 16px; border-radius: 12px 12px 2px 12px; }
  .msg.assistant { align-self: flex-start; }
  .msg.assistant .bubble { background: #1e2533; padding: 12px 16px; border-radius: 2px 12px 12px 12px; white-space: pre-wrap; }
  .msg.tool-call { align-self: flex-start; font-size: 12px; color: #64748b; font-family: monospace; padding: 4px 8px; background: #111827; border-radius: 4px; border-left: 2px solid #334155; }
  .cursor { display: inline-block; width: 8px; height: 16px; background: #60a5fa; animation: blink .8s infinite; vertical-align: text-bottom; margin-left: 2px; }
  @keyframes blink { 0%,100% { opacity: 1; } 50% { opacity: 0; } }
  #form { display: flex; gap: 8px; padding: 16px 24px; border-top: 1px solid #1e2533; }
  #input { flex: 1; background: #1e2533; border: 1px solid #334155; border-radius: 8px; padding: 10px 14px; color: #e2e8f0; font-size: 15px; outline: none; }
  #input:focus { border-color: #3b82f6; }
  #send { background: #2563eb; color: #fff; border: none; border-radius: 8px; padding: 10px 20px; cursor: pointer; font-size: 15px; }
  #send:disabled { opacity: 0.4; cursor: not-allowed; }
  #identity { padding: 8px 24px; font-size: 12px; color: #64748b; border-bottom: 1px solid #1e2533; display: flex; gap: 16px; align-items: center; }
  #identity select { background: #1e2533; color: #e2e8f0; border: 1px solid #334155; border-radius: 4px; padding: 2px 6px; font-size: 12px; }
  .empty { text-align: center; color: #334155; margin-top: 80px; font-size: 15px; }
</style>
</head>
<body>
<header>
  <h1>Gatekeeper Librarian</h1>
  <span id="backend-label">claude</span>
</header>
<div id="identity">
  <span>Identity:</span>
  <select id="role-select">
    <option value="">— use Authorization header —</option>
    <option value="engineering">engineering (alice@eng.company.com)</option>
    <option value="sales">sales (bob@sales.company.com)</option>
  </select>
  <span id="identity-note" style="color:#f59e0b"></span>
</div>
<div id="chat">
  <div class="empty">Ask anything — your identity controls what you can see.</div>
</div>
<form id="form">
  <input id="input" type="text" placeholder="What is our system architecture?" autocomplete="off">
  <button id="send" type="submit">Send</button>
</form>
<script>
const chat = document.getElementById('chat');
const form = document.getElementById('form');
const input = document.getElementById('input');
const send = document.getElementById('send');
const roleSelect = document.getElementById('role-select');
const identityNote = document.getElementById('identity-note');

roleSelect.addEventListener('change', () => {
  identityNote.textContent = roleSelect.value ? '(dev token from test-tokens.json)' : '';
});

function addMsg(role, text) {
  const div = document.createElement('div');
  div.className = 'msg ' + role;
  if (role === 'user') { div.textContent = text; }
  else if (role === 'tool-call') { div.textContent = text; }
  else { const b = document.createElement('div'); b.className = 'bubble'; b.textContent = text; div.appendChild(b); }
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  send.disabled = true;

  // Remove empty state
  chat.querySelector('.empty')?.remove();

  addMsg('user', q);

  const role = roleSelect.value;
  const url = role ? '/ask?role=' + role : '/ask';
  const headers = { 'Content-Type': 'application/json' };
  // If no role selected, browser won't have a bearer token — server will reject with 401

  const aMsg = addMsg('assistant', '');
  const bubble = aMsg.querySelector('.bubble');
  const cursor = document.createElement('span');
  cursor.className = 'cursor';
  bubble.appendChild(cursor);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ question: q }),
    });

    if (!res.ok) {
      bubble.textContent = 'Error: ' + res.status + ' — ' + (res.status === 401 ? 'select an identity above' : await res.text());
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let text = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      for (const line of chunk.split('\\n')) {
        if (line.startsWith('data: ')) {
          const payload = JSON.parse(line.slice(6));
          if (payload.type === 'tool_call') {
            addMsg('tool-call', '⚙ ' + payload.name + '(' + JSON.stringify(payload.input) + ')');
          } else if (payload.type === 'delta') {
            text += payload.text;
            bubble.textContent = text;
            bubble.appendChild(cursor);
          } else if (payload.type === 'done') {
            bubble.textContent = text;
          }
        }
      }
      chat.scrollTop = chat.scrollHeight;
    }
  } catch (err) {
    bubble.textContent = 'Error: ' + err.message;
  } finally {
    cursor.remove();
    send.disabled = false;
    input.focus();
    chat.scrollTop = chat.scrollHeight;
  }
});

input.focus();
</script>
</body>
</html>`;

export async function startLibrarianServer(opts: LibrarianServerOptions = {}): Promise<void> {
  const port = opts.port ?? 3001;
  const gatekeeperUrl = opts.gatekeeperUrl ?? process.env.GK_URL ?? "http://localhost:3000";
  const llm = makeLlm(opts);
  const rolesPath = opts.rolesPath ?? process.env.GK_ROLES_PATH ?? resolve(root, "roles.yaml");
  const configStore = new ConfigStore(rolesPath);

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url ?? "/", `http://localhost:${port}`);

    // ── Setup wizard ──────────────────────────────────────────────────────
    if (req.method === "GET" && url.pathname === "/setup") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(wizardHtml());
      return;
    }

    // ── KB tree API (used by wizard step 2) ───────────────────────────────
    if (req.method === "GET" && url.pathname === "/api/kb-tree") {
      const kbPath = resolve(url.searchParams.get("path") ?? opts.kbPath ?? "./docs");
      try {
        const tree = buildKbTree(kbPath);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(tree));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: (e as Error).message }));
      }
      return;
    }

    // ── Config read API ───────────────────────────────────────────────────
    if (req.method === "GET" && url.pathname === "/api/config") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(configStore.isConfigured() ? configStore.read() : null));
      return;
    }

    // ── Config write API (wizard final step) ──────────────────────────────
    if (req.method === "POST" && url.pathname === "/api/config") {
      try {
        const body = JSON.parse(await readBody(req));
        configStore.write(body);
        // Hot-reload OPA data
        const opaUrl = opts.opaUrl ?? process.env.GK_OPA_URL ?? "http://localhost:8181";
        try {
          const { loadRoles, toOpaData } = await import("../compiler/roles-compiler.js");
          const config = loadRoles(rolesPath);
          await fetch(`${opaUrl}/v1/data`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(toOpaData(config)),
          });
        } catch { /* OPA may not be running yet — that's OK */ }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: (e as Error).message }));
      }
      return;
    }

    // ── Root: redirect to setup if not configured ─────────────────────────
    if (req.method === "GET" && url.pathname === "/") {
      if (!configStore.isConfigured()) {
        res.writeHead(302, { Location: "/setup" });
        res.end();
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(HTML);
      return;
    }

    if (req.method === "GET" && url.pathname === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", backend: llm.name }));
      return;
    }

    if (req.method === "POST" && url.pathname === "/ask") {
      const token = extractToken(req);
      if (!token) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Missing Authorization: Bearer <token> header or ?role= param" }));
        return;
      }

      let question: string;
      try {
        const body = await readBody(req);
        question = JSON.parse(body).question;
        if (!question?.trim()) throw new Error("empty");
      } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: 'Body must be {"question":"..."}' }));
        return;
      }

      // Stream the answer back as SSE
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });

      function send(payload: object) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }

      const agent = new LibrarianAgent({
        gatekeeperUrl,
        token,
        llm,
        onToolCall: (name, input) => send({ type: "tool_call", name, input }),
      });

      try {
        // Run the agent — stream the final answer word-by-word for responsiveness
        const answer = await agent.ask(question);
        // Simulate streaming by chunking words
        const words = answer.split(" ");
        for (let i = 0; i < words.length; i++) {
          send({ type: "delta", text: (i === 0 ? "" : " ") + words[i] });
          await new Promise((r) => setTimeout(r, 15));
        }
        send({ type: "done" });
      } catch (e) {
        send({ type: "error", message: (e as Error).message });
      }

      res.end();
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  });

  server.listen(port, () => {
    console.log(`\nLibrarian running on http://localhost:${port}`);
    console.log(`  Chat UI:      http://localhost:${port}/`);
    console.log(`  Ask API:      POST http://localhost:${port}/ask`);
    console.log(`  Backend:      ${llm.name}`);
    console.log(`  Gatekeeper:   ${gatekeeperUrl}`);
  });
}
