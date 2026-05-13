import type { KbRecord } from "./adapters/local-files.js";
import type { IdentityClaims } from "./auth/jwt-verifier.js";
import type { Role } from "./compiler/roles-compiler.js";

interface OpaInput {
  identity: IdentityClaims;
  records: KbRecord[];
}

interface OpaResponse {
  result: string[];
}

export class OpaClient {
  private baseUrl: string;
  private opaData: { roles: Role[] };

  constructor(opaUrl: string, opaData: { roles: Role[] }) {
    this.baseUrl = opaUrl.replace(/\/$/, "");
    this.opaData = opaData;
  }

  // Push roles config into OPA's data store so the policy can read data.roles.
  // Must be called after healthCheck() at startup, and again after roles reload.
  async pushData(): Promise<void> {
    const res = await fetch(`${this.baseUrl}/v1/data`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(this.opaData),
    });
    if (!res.ok) throw new Error(`OPA data push failed: ${res.status}: ${await res.text()}`);
  }

  // Single bulk HTTP call: send all records, get back allowed paths.
  // OPA evaluates the full Rego policy against all records at once.
  async filter(identity: IdentityClaims, records: KbRecord[]): Promise<string[]> {
    if (records.length === 0) return [];

    const res = await fetch(`${this.baseUrl}/v1/data/gatekeeper/allowed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ input: { identity, records } as OpaInput }),
    });

    if (!res.ok) {
      throw new Error(`OPA returned ${res.status}: ${await res.text()}`);
    }

    const body = (await res.json()) as OpaResponse;
    return body.result ?? [];
  }

  // Verify OPA is reachable. Called at startup — hard fail if unavailable.
  async healthCheck(): Promise<void> {
    const res = await fetch(`${this.baseUrl}/health`);
    if (!res.ok) throw new Error(`OPA health check failed: ${res.status}`);
  }
}
