import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { IdentityConfig } from "../compiler/roles-compiler.js";

export interface IdentityClaims {
  sub: string;
  email?: string;
  groups?: string[];
  [key: string]: unknown;
}

export class JwtVerifier {
  private jwks: ReturnType<typeof createRemoteJWKSet>;
  private jwksUri: URL;
  private audience: string;
  private identityClaim: string;

  constructor(config: IdentityConfig) {
    this.audience = config.audience;
    this.identityClaim = config.identity_claim ?? "email";
    this.jwksUri = new URL(config.jwks_uri);
    this.jwks = this.makeJwks();
  }

  private makeJwks() {
    return createRemoteJWKSet(this.jwksUri, {
      cooldownDuration: 6 * 60 * 60 * 1000, // 6 hours
      cacheMaxAge: 6 * 60 * 60 * 1000,
    });
  }

  async verify(token: string): Promise<IdentityClaims> {
    let payload: JWTPayload;
    try {
      const result = await jwtVerify(token, this.jwks, { audience: this.audience });
      payload = result.payload;
    } catch {
      // Refresh JWKS and retry once — handles IdP key rotation mid-run
      this.jwks = this.makeJwks();
      const result = await jwtVerify(token, this.jwks, { audience: this.audience });
      payload = result.payload;
    }

    const identity = payload[this.identityClaim] as string | undefined;
    if (!identity) {
      throw new Error(`JWT missing required identity claim: '${this.identityClaim}'`);
    }

    return {
      sub: payload.sub ?? "",
      email: payload.email as string | undefined,
      groups: (payload.groups ?? payload["cognito:groups"] ?? []) as string[],
      [this.identityClaim]: identity,
      ...payload,
    };
  }
}
