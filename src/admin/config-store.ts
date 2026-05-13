import yaml from "js-yaml";
import { readFileSync, writeFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import type { RolesConfig } from "../compiler/roles-compiler.js";

export interface AccessLevel {
  id: string;
  name: string;
  color: string;
  members: string[];     // ["*@eng.company.com", "alice@contractors.io", "engineering-group"]
  allowPaths: string[];  // glob patterns
  allowTags: string[];
  denyTags: string[];
}

export interface IdpConfig {
  provider: "okta" | "google" | "test";
  domain?: string;       // yourcompany.okta.com  or  yourcompany.com
  clientId?: string;     // Okta app client ID
  jwksUri: string;
  issuer?: string;
  audience: string;
  identityClaim: string;
}

export interface SetupConfig {
  identity: IdpConfig;
  kbPath: string;
  accessLevels: AccessLevel[];
  adminEmails: string[];
}

const LEVEL_COLORS = ["#2563eb","#16a34a","#d97706","#dc2626","#7c3aed","#0891b2","#db2777"];

export class ConfigStore {
  private rolesPath: string;
  private metaPath: string;

  constructor(rolesPath: string) {
    this.rolesPath = rolesPath;
    this.metaPath = join(dirname(rolesPath), ".gatekeeper-setup.json");
  }

  isConfigured(): boolean {
    if (!existsSync(this.rolesPath)) return false;
    try {
      const raw = yaml.load(readFileSync(this.rolesPath, "utf-8")) as RolesConfig;
      return Array.isArray(raw?.roles) && raw.roles.length > 0;
    } catch { return false; }
  }

  read(): SetupConfig {
    // Merge roles.yaml (authoritative) with meta file (wizard UI state like colors)
    const meta = this.readMeta();
    const rolesConfig = existsSync(this.rolesPath)
      ? (yaml.load(readFileSync(this.rolesPath, "utf-8")) as RolesConfig)
      : null;

    if (!rolesConfig) return this.defaultConfig();

    const identity: IdpConfig = {
      provider: (rolesConfig.identity as any).provider ?? "test",
      domain: (rolesConfig.identity as any).domain,
      clientId: (rolesConfig.identity as any).client_id,
      jwksUri: rolesConfig.identity.jwks_uri,
      issuer: (rolesConfig.identity as any).issuer,
      audience: rolesConfig.identity.audience,
      identityClaim: rolesConfig.identity.identity_claim ?? "email",
    };

    const accessLevels: AccessLevel[] = rolesConfig.roles.map((role, i) => {
      const metaLevel = meta.levels?.[role.name];
      const members =
        role.match.patterns ?? (role.match.pattern ? [role.match.pattern] : []);
      return {
        id: metaLevel?.id ?? role.name,
        name: role.name,
        color: metaLevel?.color ?? LEVEL_COLORS[i % LEVEL_COLORS.length],
        members,
        allowPaths: role.allow?.paths ?? [],
        allowTags: role.allow?.tags ?? [],
        denyTags: role.deny?.tags ?? [],
      };
    });

    return {
      identity,
      kbPath: meta.kbPath ?? "./docs",
      accessLevels,
      adminEmails: meta.adminEmails ?? [],
    };
  }

  write(config: SetupConfig): void {
    // Write roles.yaml
    writeFileSync(this.rolesPath, this.toYaml(config), "utf-8");

    // Write meta (wizard UI state — colors, kbPath, adminEmails)
    const levels: Record<string, { id: string; color: string }> = {};
    for (const level of config.accessLevels) {
      levels[level.name] = { id: level.id, color: level.color };
    }
    this.writeMeta({ levels, kbPath: config.kbPath, adminEmails: config.adminEmails });
  }

  private toYaml(config: SetupConfig): string {
    const idp = config.identity;
    const identity: Record<string, unknown> = {
      provider: idp.provider,
      jwks_uri: idp.jwksUri,
      audience: idp.audience,
      identity_claim: idp.identityClaim,
    };
    if (idp.domain) identity.domain = idp.domain;
    if (idp.clientId) identity.client_id = idp.clientId;
    if (idp.issuer) identity.issuer = idp.issuer;

    const roles = config.accessLevels.map((level) => ({
      name: level.name,
      match: {
        claim: idp.identityClaim,
        ...(level.members.length === 1
          ? { pattern: level.members[0] }
          : { patterns: level.members }),
      },
      allow: {
        paths: level.allowPaths,
        tags: level.allowTags,
      },
      deny: { tags: level.denyTags },
    }));

    const doc: Record<string, unknown> = { identity, roles };
    if (config.accessLevels.length > 0) {
      doc.rate_limits = { default: { requests_per_minute: 60, burst: 10 } };
    }

    return yaml.dump(doc, { lineWidth: 100, quotingType: '"' });
  }

  private defaultConfig(): SetupConfig {
    return {
      identity: {
        provider: "test",
        jwksUri: "http://localhost:4456/.well-known/jwks.json",
        audience: "https://gatekeeper.local",
        identityClaim: "email",
      },
      kbPath: "./docs",
      accessLevels: [],
      adminEmails: [],
    };
  }

  private readMeta(): { levels?: Record<string, { id: string; color: string }>; kbPath?: string; adminEmails?: string[] } {
    if (!existsSync(this.metaPath)) return {};
    try { return JSON.parse(readFileSync(this.metaPath, "utf-8")); } catch { return {}; }
  }

  private writeMeta(meta: unknown): void {
    writeFileSync(this.metaPath, JSON.stringify(meta, null, 2), "utf-8");
  }
}
