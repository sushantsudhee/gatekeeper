// Lightweight JWKS server for local testing.
// Serves the test public key at /.well-known/jwks.json
// Usage: bun run scripts/jwks-server.ts
import { createServer } from "http";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dir = dirname(fileURLToPath(import.meta.url));
const keys = JSON.parse(readFileSync(join(__dir, "test-keys.json"), "utf-8"));
const PORT = 4456;

const server = createServer((req, res) => {
  if (req.url === "/.well-known/jwks.json") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(keys.jwks));
    return;
  }
  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`JWKS server: http://localhost:${PORT}/.well-known/jwks.json`);
});
