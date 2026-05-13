// Run once: bun run scripts/generate-keys.ts
// Generates a test ES256 key pair and saves to scripts/test-keys.json
import { generateKeyPair, exportJWK, exportPKCS8 } from "jose";
import { writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dir = dirname(fileURLToPath(import.meta.url));

const { privateKey, publicKey } = await generateKeyPair("ES256", {
  extractable: true,
});

const privateJwk = await exportJWK(privateKey);
const publicJwk = await exportJWK(publicKey);

// Add key ID — JWKS clients use this to pick the right key
const kid = "gatekeeper-test-key-1";
privateJwk.kid = kid;
publicJwk.kid = kid;
publicJwk.use = "sig";
publicJwk.alg = "ES256";

const output = {
  privateKey: privateJwk,
  publicKey: publicJwk,
  jwks: { keys: [publicJwk] },
};

writeFileSync(join(__dir, "test-keys.json"), JSON.stringify(output, null, 2));
console.log("Keys written to scripts/test-keys.json");
console.log("kid:", kid);
