// Generates two test JWTs — one for engineering, one for sales.
// Usage: bun run scripts/generate-tokens.ts
import { SignJWT, importJWK } from "jose";
import { readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dir = dirname(fileURLToPath(import.meta.url));
const keys = JSON.parse(readFileSync(join(__dir, "test-keys.json"), "utf-8"));

const privateKey = await importJWK(keys.privateKey, "ES256");
const audience = "https://gatekeeper.local";

async function makeToken(claims: Record<string, unknown>): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "ES256", kid: keys.privateKey.kid })
    .setIssuedAt()
    .setExpirationTime("8h")
    .setAudience(audience)
    .setIssuer("https://gatekeeper-test.local")
    .sign(privateKey);
}

const engToken = await makeToken({
  sub: "user-eng-001",
  email: "alice@eng.company.com",
  name: "Alice Engineer",
  groups: [],
});

const salesToken = await makeToken({
  sub: "user-sales-001",
  email: "bob@sales.company.com",
  name: "Bob Sales",
  groups: [],
});

const output = { engineering: engToken, sales: salesToken };
writeFileSync(join(__dir, "test-tokens.json"), JSON.stringify(output, null, 2));

console.log("Tokens written to scripts/test-tokens.json\n");
console.log("Engineering token (alice@eng.company.com):");
console.log(engToken);
console.log("\nSales token (bob@sales.company.com):");
console.log(salesToken);
