import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { defaultTenantFallbackAllowed, hashLoginCode, issueToken, otpDeliveryUnavailable, refreshPrincipal, verifyLoginCodeHash, verifyToken, type Principal } from "../web/queries.js";

let failures = 0;

function assert(condition: boolean, label: string) {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    failures++;
    console.error(`  ✗ FAIL: ${label}`);
  }
}

function productionConfigStarts(overrides: Record<string, string>): boolean {
  const env = {
    ...process.env,
    NODE_ENV: "production",
    POSTGRES_HOST: "db.example.internal",
    POSTGRES_PASSWORD: "production-db-password-0123456789-abcdef",
    WEB_SESSION_SECRET: "production-session-secret-0123456789-abcdef",
    CONTROL_PLANE_TOKEN: "production-control-token-0123456789-abcdef",
    PROVISION_TOKEN: "production-provision-token-0123456789-abcdef",
    VAULT_MASTER_KEY: "production-vault-key-0123456789-abcdef",
    DARAJA_VALIDATION_TOKEN: "production-daraja-validation-token",
    DARAJA_SHORTCODE: "123456",
    WHATSAPP_PROVIDER: "meta",
    WHATSAPP_TOKEN: "production-whatsapp-token",
    WHATSAPP_PHONE_NUMBER_ID: "1234567890",
    ...overrides,
  };
  const apiRoot = fileURLToPath(new URL("../..", import.meta.url));
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "-e", "await import('./src/config.ts')"],
    { cwd: apiRoot, env, encoding: "utf8" },
  );
  return result.status === 0;
}

function main() {
  console.log("\nSecurity regression tests");

  const staff: Principal = { kind: "staff", userId: "f89614fc-78d4-4c4e-8b6b-2f47723cbe20", role: "admin" };
  const token = issueToken(staff, "school-a");
  const parsed = verifyToken(token, "school-a") as (Principal & { tenant?: string; exp?: number }) | null;

  assert(Boolean(parsed), "session token is accepted by its issuing tenant");
  assert(verifyToken(token, "school-b") === null, "session token is rejected for a different tenant");
  assert(verifyToken(token, "school-a", Date.now() + 13 * 60 * 60 * 1000) === null, "session token expires after its short lifetime");
  const staleAdminClaim = verifyToken(token, "school-a");
  const downgraded = refreshPrincipal(staleAdminClaim, { active: true, role: "teacher" });
  assert(
    downgraded?.kind === "staff" && downgraded.role === "teacher",
    "an existing staff session uses the current database role after a downgrade",
  );
  assert(refreshPrincipal(staleAdminClaim, { active: false, role: "admin" }) === null, "inactive staff sessions are rejected");
  const guardian = verifyToken(issueToken({ kind: "guardian", guardianId: "guardian-1" }, "school-a"), "school-a");
  assert(refreshPrincipal(guardian, { active: false }) === null, "inactive guardian sessions are rejected");
  assert(defaultTenantFallbackAllowed("development"), "development may use the configured default school without a tenant host");
  assert(!defaultTenantFallbackAllowed("production"), "production does not route unknown or missing hosts to the default school");
  assert(otpDeliveryUnavailable("production"), "production OTP is unavailable until a real sender is implemented");
  assert(!otpDeliveryUnavailable("development"), "development can return a test-only OTP code");
  const hashedOtp = hashLoginCode("123456");
  assert(!hashedOtp.includes("123456"), "one-time codes are never stored in plaintext");
  assert(!verifyLoginCodeHash(hashedOtp, "654321"), "an incorrect one-time code is rejected");
  assert(verifyLoginCodeHash(hashedOtp, "123456"), "a valid one-time code hash is accepted");
  assert(!productionConfigStarts({ POSTGRES_HOST: "" }), "production refuses to start without a database host");
  assert(!productionConfigStarts({ POSTGRES_PASSWORD: "mandela_dev_pw" }), "production refuses the development database password");
  assert(!productionConfigStarts({ POSTGRES_PASSWORD: "short-password" }), "production refuses a short database password");
  assert(productionConfigStarts({}), "production accepts a configured host and long database password");

  if (failures) process.exitCode = 1;
  else console.log("All security regression assertions passed.");
}

main();
