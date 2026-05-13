import { startLibrarianServer } from "./server.js";

await startLibrarianServer({
  port: Number(process.env.GK_LIBRARIAN_PORT ?? 3001),
  gatekeeperUrl: process.env.GK_URL ?? "http://localhost:3000",
  backend: (process.env.GK_BACKEND as "claude" | "ollama") ?? "claude",
  model: process.env.GK_MODEL,
  ollamaUrl: process.env.GK_OLLAMA_URL,
  rolesPath: process.env.GK_ROLES_PATH ?? "./roles.yaml",
  kbPath: process.env.GK_KB_PATH ?? "./docs",
  opaUrl: process.env.GK_OPA_URL ?? "http://localhost:8181",
});
