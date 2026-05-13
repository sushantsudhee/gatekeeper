import { startServer } from "./server.js";

// Entry point: reads config from env (used by integration tests + docker-compose)
// or falls back to default paths for `bun run src/cli.ts`
await startServer({
  kbPath: process.env.GK_KB_PATH ?? "./docs",
  rolesPath: process.env.GK_ROLES_PATH ?? "./roles.yaml",
  opaUrl: process.env.GK_OPA_URL ?? "http://localhost:8181",
  port: Number(process.env.GK_PORT ?? 3000),
  auditLogPath: process.env.GK_AUDIT_LOG,
});
