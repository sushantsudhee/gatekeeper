import { appendFileSync } from "fs";
import { homedir } from "os";
import { join, mkdirSync } from "path";
import { mkdirSync as mkdirSyncFs } from "fs";

export type AuditReason = "allow" | "no_matching_role" | "rate_limit_exceeded" | "blocked";

export interface AuditEntry {
  ts: string;
  identity_email: string;
  query: string;
  records_requested: number;
  records_returned: number;
  policy_version: string;
  matched_role: string | null;
  reason: AuditReason;
  decision_ms: number;
}

export class AuditLog {
  private path: string;

  constructor(path?: string) {
    const dir = path ? join(path, "..") : join(homedir(), ".gatekeeper");
    mkdirSyncFs(dir, { recursive: true });
    this.path = path ?? join(dir, "audit.jsonl");
  }

  write(entry: AuditEntry): void {
    appendFileSync(this.path, JSON.stringify(entry) + "\n");
  }
}
