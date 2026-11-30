import assert from "node:assert/strict";
import { getMutationError } from "./apiErrors";

assert.equal(
  getMutationError(500, { message: "postgres password=private at /srv/app" }),
  "We couldn't save this change. Check the details and try again.",
  "server failures must never surface internal response details",
);
assert.equal(
  getMutationError(403, { message: "You can only mark attendance for your assigned class." }),
  "You can only mark attendance for your assigned class.",
  "actionable client errors should preserve the server's school-facing reason",
);
assert.equal(
  getMutationError(422, {}),
  "This change couldn't be saved. Check the details and try again.",
  "missing details should fall back to neutral copy",
);
assert.equal(
  getMutationError(400, { error: ` ${"x".repeat(300)} ` }).length,
  240,
  "server-provided client errors must be bounded",
);

console.log("API mutation error copy checks passed.");
