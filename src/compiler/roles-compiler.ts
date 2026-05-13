import yaml from "js-yaml";
import { readFileSync } from "fs";

export interface IdentityConfig {
  provider: string;
  jwks_uri: string;
  audience: string;
  identity_claim: string;
}

export interface RoleMatch {
  type: "pattern" | "patterns" | "contains";
  claim: string;
  pattern?: string;
  patterns?: string[];   // multi-member: array of glob patterns (from setup wizard)
  contains?: string[];
}

export interface RoleAllow {
  paths: string[];
  tags: string[];
}

export interface RoleDeny {
  tags: string[];
}

export interface Role {
  name: string;
  match: RoleMatch;
  allow: RoleAllow;
  deny: RoleDeny;
}

export interface RateLimit {
  requests_per_minute: number;
  burst: number;
}

export interface RateLimitsConfig {
  default?: RateLimit;
  overrides?: Array<{ match: { claim: string; pattern: string }; requests_per_minute: number }>;
}

export interface RolesConfig {
  identity: IdentityConfig;
  roles: Role[];
  rate_limits?: RateLimitsConfig;
}

export function loadRoles(path: string): RolesConfig {
  const raw = readFileSync(path, "utf-8");
  const config = yaml.load(raw) as RolesConfig;
  validate(config, path);
  return config;
}

function validate(config: RolesConfig, path: string): void {
  if (!config.identity?.jwks_uri) throw new Error(`${path}: identity.jwks_uri is required`);
  if (!config.identity?.audience) throw new Error(`${path}: identity.audience is required`);
  if (!Array.isArray(config.roles)) throw new Error(`${path}: roles must be an array`);

  for (const role of config.roles) {
    if (!role.name) throw new Error(`${path}: every role must have a name`);
    if (!role.match?.claim) throw new Error(`${path}: role '${role.name}' must have match.claim`);
    if (!role.match.pattern && !role.match.patterns && !role.match.contains) {
      throw new Error(`${path}: role '${role.name}' match must have pattern, patterns, or contains`);
    }

    // Normalize: fill in defaults so OPA always sees the same shape
    role.match.type = role.match.contains ? "contains"
      : role.match.patterns ? "patterns"
      : "pattern";
    role.allow ??= { paths: [], tags: [] };
    role.allow.paths ??= [];
    role.allow.tags ??= [];
    role.deny ??= { tags: [] };
    role.deny.tags ??= [];
  }

  config.identity.identity_claim ??= "email";
}

// Serialise roles into the shape OPA data.roles expects
export function toOpaData(config: RolesConfig): { roles: Role[] } {
  return { roles: config.roles };
}
