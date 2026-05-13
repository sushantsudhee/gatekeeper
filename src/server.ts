import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer, type IncomingMessage, type ServerResponse } from "http";
import { z } from "zod";
import { loadRoles, toOpaData } from "./compiler/roles-compiler.js";
import { JwtVerifier } from "./auth/jwt-verifier.js";
import { LocalFilesAdapter } from "./adapters/local-files.js";
import { OpaClient } from "./opa-client.js";
import { RateLimiter } from "./rate-limiter.js";
import { AuditLog } from "./audit-log.js";

export interface ServerOptions {
  kbPath: string;
  rolesPath: string;
  opaUrl?: string;
  port?: number;
  auditLogPath?: string;
}

export async function startServer(opts: ServerOptions): Promise<void> {
  const opaUrl = opts.opaUrl ?? "http://localhost:8181";
  const port = opts.port ?? 3000;

  console.log("Loading roles.yaml...");
  const config = loadRoles(opts.rolesPath);

  console.log("Connecting to OPA sidecar...");
  const opaClient = new OpaClient(opaUrl, toOpaData(config));
  await opaClient.healthCheck(); // Hard fail if OPA is down
  await opaClient.pushData();    // Load roles into OPA data store

  console.log("Indexing KB...");
  const adapter = new LocalFilesAdapter(opts.kbPath);

  const verifier = new JwtVerifier(config.identity);
  const rateLimiter = new RateLimiter(config.rate_limits);
  const auditLog = new AuditLog(opts.auditLogPath);

  console.log(`KB indexed: ${adapter.allRecords().length} files`);

  // MCP server — one per connection (stateless, no sessions needed for v1)
  function makeMcpServer() {
    const mcp = new McpServer({ name: "gatekeeper", version: "0.1.0" });

    // Tool: query_kb — returns policy-filtered excerpts
    mcp.tool(
      "query_kb",
      "Query the knowledge base. Results are filtered to what your identity is permitted to read.",
      { query: z.string().describe("Natural language query") },
      async (args, extra) => {
        const start = Date.now();
        const token = extractBearer(extra.authInfo);
        if (!token) return errorResult("Missing Authorization header");

        let identity;
        try {
          identity = await verifier.verify(token);
        } catch (e) {
          return errorResult(`Invalid token: ${(e as Error).message}`);
        }

        const identityEmail = String(identity[config.identity.identity_claim] ?? identity.sub);

        if (!rateLimiter.check(identityEmail)) {
          auditLog.write({
            ts: new Date().toISOString(),
            identity_email: identityEmail,
            query: args.query,
            records_requested: 0,
            records_returned: 0,
            policy_version: "v1",
            matched_role: null,
            reason: "rate_limit_exceeded",
            decision_ms: Date.now() - start,
          });
          return errorResult("Rate limit exceeded. Retry after 60s.");
        }

        const allRecords = adapter.allRecords();
        let allowedPaths: string[];
        try {
          allowedPaths = await opaClient.filter(identity, allRecords);
        } catch (e) {
          return errorResult(`Policy evaluation failed: ${(e as Error).message}`);
        }

        const results = allowedPaths
          .map((p) => adapter.getExcerpt(p))
          .filter(Boolean)
          .filter((f) => {
            // Simple keyword match against the query
            const q = args.query.toLowerCase();
            return (
              f!.path.toLowerCase().includes(q.split(" ")[0]) ||
              f!.excerpt.toLowerCase().includes(q.split(" ")[0]) ||
              allowedPaths.includes(f!.path) // include all allowed if no keyword match
            );
          });

        // If keyword filter removed everything, return all allowed results
        const finalResults = results.length > 0 ? results : allowedPaths
          .map((p) => adapter.getExcerpt(p))
          .filter(Boolean);

        const reason = allowedPaths.length > 0 ? "allow" : "no_matching_role";
        auditLog.write({
          ts: new Date().toISOString(),
          identity_email: identityEmail,
          query: args.query,
          records_requested: allRecords.length,
          records_returned: finalResults.length,
          policy_version: "v1",
          matched_role: allowedPaths.length > 0 ? "matched" : null,
          reason,
          decision_ms: Date.now() - start,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                results: finalResults.map((f) => ({
                  file: f!.path,
                  excerpt: f!.excerpt,
                  tags: f!.tags,
                  full_content_available: true,
                })),
                filtered_count: allRecords.length - allowedPaths.length,
                policy_version: "v1",
              }, null, 2),
            },
          ],
        };
      }
    );

    // Tool: get_kb_file — returns full content of a single allowed file
    mcp.tool(
      "get_kb_file",
      "Get the full content of a file from the knowledge base. Returns 404 if not found or not permitted.",
      { path: z.string().describe("Relative file path, e.g. engineering/arch.md") },
      async (args, extra) => {
        const start = Date.now();
        const token = extractBearer(extra.authInfo);
        if (!token) return errorResult("Missing Authorization header");

        let identity;
        try {
          identity = await verifier.verify(token);
        } catch (e) {
          return errorResult(`Invalid token: ${(e as Error).message}`);
        }

        const identityEmail = String(identity[config.identity.identity_claim] ?? identity.sub);

        // Check if this specific file is allowed by policy
        const fileRecord = adapter.getExcerpt(args.path);
        if (!fileRecord) {
          // 404: file doesn't exist (don't reveal whether it's missing vs blocked)
          return notFoundResult();
        }

        const allowedPaths = await opaClient.filter(identity, [fileRecord]);
        if (!allowedPaths.includes(args.path)) {
          // 404: file exists but is blocked — don't reveal existence
          auditLog.write({
            ts: new Date().toISOString(),
            identity_email: identityEmail,
            query: `get_kb_file: ${args.path}`,
            records_requested: 1,
            records_returned: 0,
            policy_version: "v1",
            matched_role: null,
            reason: "blocked",
            decision_ms: Date.now() - start,
          });
          return notFoundResult();
        }

        const file = adapter.getFile(args.path);
        if (!file) return notFoundResult();

        auditLog.write({
          ts: new Date().toISOString(),
          identity_email: identityEmail,
          query: `get_kb_file: ${args.path}`,
          records_requested: 1,
          records_returned: 1,
          policy_version: "v1",
          matched_role: "matched",
          reason: "allow",
          decision_ms: Date.now() - start,
        });

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({
                file: file.path,
                content: file.fullContent,
                tags: file.tags,
              }, null, 2),
            },
          ],
        };
      }
    );

    return mcp;
  }

  // HTTP server — each request gets a fresh MCP server + transport
  const httpServer = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok", kb_files: adapter.allRecords().length }));
      return;
    }

    if (req.url === "/mcp" || req.url?.startsWith("/mcp")) {
      // Extract Bearer token and set req.auth so StreamableHTTPServerTransport
      // surfaces it as extra.authInfo in tool handlers
      const authHeader = req.headers.authorization;
      if (authHeader?.startsWith("Bearer ")) {
        (req as IncomingMessage & { auth?: unknown }).auth = { token: authHeader.slice(7) };
      }
      const mcp = makeMcpServer();
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      await mcp.connect(transport);
      await transport.handleRequest(req, res);
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  });

  httpServer.listen(port, () => {
    console.log(`\ngatekeeper running on http://localhost:${port}`);
    console.log(`  MCP endpoint: http://localhost:${port}/mcp`);
    console.log(`  Health:       http://localhost:${port}/health`);
    console.log(`  KB files:     ${adapter.allRecords().length}`);
    console.log(`  Roles:        ${config.roles.map((r) => r.name).join(", ")}`);
  });

  // Graceful shutdown
  process.on("SIGINT", () => {
    adapter.close();
    httpServer.close();
    process.exit(0);
  });
}

function extractBearer(authInfo: unknown): string | null {
  // authInfo from MCP SDK or fall through to null
  if (authInfo && typeof authInfo === "object" && "token" in authInfo) {
    return (authInfo as { token: string }).token;
  }
  return null;
}

function errorResult(message: string) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify({ error: message }) }],
    isError: true,
  };
}

function notFoundResult() {
  return {
    content: [{ type: "text" as const, text: JSON.stringify({ error: "Not found" }) }],
    isError: true,
  };
}
