import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import type { Principal } from "./queries.js";

/** Shared fail-closed rule for Admin-only dashboard data. */
export function assertAdminPulseAccess(principal: Principal | null): asserts principal is Extract<Principal, { kind: "staff" }> {
  if (!principal || principal.kind !== "staff") throw new UnauthorizedException("staff session required");
  if (!["admin", "principal"].includes(principal.role)) throw new ForbiddenException("admin access required");
}
