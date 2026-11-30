import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const apiSource = readFileSync(fileURLToPath(new URL("./api.ts", import.meta.url)), "utf8");

const hasLegacySignIn = /export async function login(?:Staff|Guardian)\(/.test(apiSource);
assert.equal(
  hasLegacySignIn,
  false,
  "the Next auth route must remain the only supported browser sign-in entry",
);
assert.match(apiSource, /export async function logout\(/, "logout must remain available");

console.log("Authentication boundary checks passed.");
