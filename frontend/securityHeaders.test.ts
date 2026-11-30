import assert from "node:assert/strict";
import { getFrontendSecurityHeaders } from "./securityHeaders";

const development = getFrontendSecurityHeaders({ production: false, tlsVerified: false });
const productionWithoutTlsEvidence = getFrontendSecurityHeaders({ production: true, tlsVerified: false });
const verifiedProduction = getFrontendSecurityHeaders({ production: true, tlsVerified: true });
const value = (headers: { key: string; value: string }[], key: string) =>
  headers.find((header) => header.key.toLowerCase() === key.toLowerCase())?.value;

for (const headers of [development, productionWithoutTlsEvidence, verifiedProduction]) {
  assert.equal(value(headers, "X-Content-Type-Options"), "nosniff");
  assert.equal(value(headers, "X-Frame-Options"), "DENY");
  assert.equal(value(headers, "Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.equal(value(headers, "Permissions-Policy"), "camera=(), microphone=(), geolocation=()");
  assert.match(value(headers, "Content-Security-Policy-Report-Only") ?? "", /object-src 'none'/);
  assert.match(value(headers, "Content-Security-Policy-Report-Only") ?? "", /frame-ancestors 'none'/);
}

assert.equal(value(development, "Strict-Transport-Security"), undefined);
assert.equal(value(productionWithoutTlsEvidence, "Strict-Transport-Security"), undefined);
assert.equal(value(verifiedProduction, "Strict-Transport-Security"), "max-age=31536000; includeSubDomains");
assert.match(value(development, "Content-Security-Policy-Report-Only") ?? "", /'unsafe-eval'/);
assert.doesNotMatch(value(verifiedProduction, "Content-Security-Policy-Report-Only") ?? "", /'unsafe-eval'/);

console.log("Frontend security header policy checks passed.");
