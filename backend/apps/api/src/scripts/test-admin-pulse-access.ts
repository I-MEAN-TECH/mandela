import assert from "node:assert/strict";
import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { assertAdminPulseAccess } from "../web/adminAccess.js";
import type { Principal } from "../web/queries.js";

const allowed = [
  { kind: "staff", userId: "admin-1", role: "admin" },
  { kind: "staff", userId: "principal-1", role: "principal" },
] as const;
for (const principal of allowed) assert.doesNotThrow(() => assertAdminPulseAccess(principal));

const denied: Principal[] = [
  { kind: "staff", userId: "teacher-1", role: "teacher" },
  { kind: "staff", userId: "bursar-1", role: "bursar" },
  { kind: "staff", userId: "counter-1", role: "counter" },
];
for (const principal of denied) {
  assert.throws(() => assertAdminPulseAccess(principal), ForbiddenException);
}

assert.throws(() => assertAdminPulseAccess({ kind: "guardian", guardianId: "guardian-1" }), UnauthorizedException);
assert.throws(() => assertAdminPulseAccess(null), UnauthorizedException);
console.log("Admin pulse access checks passed: admin/principal allowed; other roles denied.");
