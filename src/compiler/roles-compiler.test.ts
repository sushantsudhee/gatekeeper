import { expect, test, describe } from "bun:test";
import { loadRoles } from "./roles-compiler.js";
import { writeFileSync, unlinkSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

function writeTmp(content: string): string {
  const p = join(tmpdir(), `gatekeeper-test-${Date.now()}.yaml`);
  writeFileSync(p, content);
  return p;
}

describe("loadRoles", () => {
  test("loads valid roles.yaml", () => {
    const p = writeTmp(`
identity:
  provider: google
  jwks_uri: https://example.com/.well-known/jwks.json
  audience: https://gatekeeper.local
  identity_claim: email
roles:
  - name: eng
    match:
      claim: email
      pattern: "*@eng.com"
    allow:
      paths: ["engineering/**"]
`);
    const cfg = loadRoles(p);
    expect(cfg.roles).toHaveLength(1);
    expect(cfg.roles[0].name).toBe("eng");
    expect(cfg.roles[0].match.type).toBe("pattern");
    expect(cfg.roles[0].deny.tags).toEqual([]);
    unlinkSync(p);
  });

  test("sets defaults for missing allow/deny fields", () => {
    const p = writeTmp(`
identity:
  jwks_uri: https://example.com/.well-known/jwks.json
  audience: https://gatekeeper.local
roles:
  - name: minimal
    match:
      claim: email
      pattern: "*@test.com"
`);
    const cfg = loadRoles(p);
    expect(cfg.roles[0].allow.paths).toEqual([]);
    expect(cfg.roles[0].allow.tags).toEqual([]);
    expect(cfg.roles[0].deny.tags).toEqual([]);
    expect(cfg.identity.identity_claim).toBe("email");
    unlinkSync(p);
  });

  test("sets match.type contains for contains-style match", () => {
    const p = writeTmp(`
identity:
  jwks_uri: https://example.com/.well-known/jwks.json
  audience: https://gatekeeper.local
roles:
  - name: infra
    match:
      claim: groups
      contains: ["infra@company.com"]
`);
    const cfg = loadRoles(p);
    expect(cfg.roles[0].match.type).toBe("contains");
    unlinkSync(p);
  });

  test("throws when audience is missing", () => {
    const p = writeTmp(`
identity:
  jwks_uri: https://example.com/.well-known/jwks.json
roles:
  - name: eng
    match:
      claim: email
      pattern: "*@eng.com"
`);
    expect(() => loadRoles(p)).toThrow("audience");
    unlinkSync(p);
  });

  test("throws when role has no match.claim", () => {
    const p = writeTmp(`
identity:
  jwks_uri: https://example.com/.well-known/jwks.json
  audience: https://gatekeeper.local
roles:
  - name: broken
    match:
      pattern: "*@test.com"
`);
    expect(() => loadRoles(p)).toThrow("match.claim");
    unlinkSync(p);
  });
});
