import assert from "node:assert/strict";
import {
  canManagePeople,
  canReadGuardianDirectory,
  peopleStaffDirectoryColumns,
} from "./peopleAccess.js";

assert.equal(canManagePeople("admin"), true);
assert.equal(canManagePeople("principal"), true);
assert.equal(canManagePeople("teacher"), false);
assert.equal(canManagePeople(null), false);
assert.equal(canReadGuardianDirectory("bursar"), false);
assert.equal(canReadGuardianDirectory("principal"), true);
assert.match(peopleStaffDirectoryColumns("teacher"), /NULL::text AS tsc_no/);
assert.match(peopleStaffDirectoryColumns("teacher"), /NULL::text AS national_id/);
assert.match(peopleStaffDirectoryColumns("admin"), /tsc_no, national_id/);

console.log("People access checks passed.");
