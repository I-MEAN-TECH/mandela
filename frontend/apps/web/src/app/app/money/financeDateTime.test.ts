import assert from "node:assert/strict";
import {
  formatNairobiDateTimeInput,
  nairobiDateTimeInputToIso,
} from "./financeDateTime.js";

const receiptInstant = "2026-12-17T09:00:00.000Z";
const inputValue = formatNairobiDateTimeInput(receiptInstant);
assert.equal(inputValue, "2026-12-17T12:00");
assert.equal(nairobiDateTimeInputToIso(inputValue), receiptInstant);
const termBoundaryInstant = "2026-12-31T21:30:00.000Z";
const termBoundaryInput = formatNairobiDateTimeInput(termBoundaryInstant);
assert.equal(termBoundaryInput, "2027-01-01T00:30");
assert.equal(nairobiDateTimeInputToIso(termBoundaryInput), termBoundaryInstant);
assert.equal(nairobiDateTimeInputToIso("2026-02-30T12:00"), null);
assert.equal(nairobiDateTimeInputToIso("2026-12-17T25:00"), null);
assert.equal(nairobiDateTimeInputToIso("not-a-date"), null);
assert.equal(formatNairobiDateTimeInput("invalid"), "");

console.log("Finance date/time helpers: 8 assertions passed");
