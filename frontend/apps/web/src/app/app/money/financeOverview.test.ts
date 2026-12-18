import assert from "node:assert/strict";
import { billedCollectionSplit, formatFinanceKes, formatPayrollMonth, pendingPaymentSnapshot } from "./financeOverview.js";

assert.equal(formatFinanceKes(50), "Ksh 0.50");
assert.equal(formatFinanceKes(123456), "Ksh 1,234.56");

assert.deepEqual(billedCollectionSplit(0, 0), {
  confirmedAppliedCents: 0,
  outstandingCents: 0,
  collectionRate: 0,
});
assert.deepEqual(billedCollectionSplit(10_000, 4_000), {
  confirmedAppliedCents: 4_000,
  outstandingCents: 6_000,
  collectionRate: 40,
});
assert.deepEqual(billedCollectionSplit(10_000, 12_500), {
  confirmedAppliedCents: 10_000,
  outstandingCents: 0,
  collectionRate: 125,
});
assert.deepEqual(billedCollectionSplit(-1, Number.NaN), {
  confirmedAppliedCents: 0,
  outstandingCents: 0,
  collectionRate: 0,
});
assert.equal(formatPayrollMonth("2026-12"), "December 2026");
assert.equal(formatPayrollMonth("2026-13"), "Payroll period unavailable");
assert.deepEqual(pendingPaymentSnapshot({ count: 2, amountCents: "8400" }), { count: 2, amountCents: 8400 });
assert.deepEqual(pendingPaymentSnapshot({ count: 0, amountCents: "0" }), { count: 0, amountCents: 0 });
assert.equal(pendingPaymentSnapshot({ count: 2, amountCents: "bad" }), null);

console.log("Finance overview helpers: 9 assertions passed");
