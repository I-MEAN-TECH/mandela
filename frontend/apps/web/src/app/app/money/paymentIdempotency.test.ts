import assert from "node:assert/strict";
import { getPaymentIdempotencyKey, clearPaymentIdempotencyKey } from "./paymentIdempotency";

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

const storage = new MemoryStorage();
let next = 0;
const generateKey = () => `00000000-0000-4000-8000-${String(++next).padStart(12, "0")}`;
const request = {
  learnerId: "00000000-0000-4000-8000-000000000001",
  amountCents: 850000,
  method: "cash",
  reference: "receipt-counter-note",
  state: "confirmed" as const,
};

async function main() {
  const firstKey = await getPaymentIdempotencyKey(request, storage, generateKey);
  const retryKey = await getPaymentIdempotencyKey(request, storage, generateKey);
  assert.equal(retryKey, firstKey, "an uncertain retry with identical payment details reuses its key");

const changedKey = await getPaymentIdempotencyKey({ ...request, amountCents: 900000 }, storage, generateKey);
assert.notEqual(changedKey, firstKey, "a changed payment request receives a new key");

const stillCurrent = await getPaymentIdempotencyKey({ ...request, amountCents: 900000 }, storage, generateKey);
assert.equal(stillCurrent, changedKey, "starting another request does not replace the first retry key");
const originalStillRecoverable = await getPaymentIdempotencyKey(request, storage, generateKey);
assert.equal(originalStillRecoverable, firstKey, "another pending payment keeps its retry key when a different request is started");
clearPaymentIdempotencyKey(storage, firstKey);
const afterClear = await getPaymentIdempotencyKey({ ...request, amountCents: 900000 }, storage, generateKey);
assert.equal(afterClear, changedKey, "clearing one completed key leaves another pending payment key intact");
  clearPaymentIdempotencyKey(storage, changedKey);
  const afterSuccess = await getPaymentIdempotencyKey({ ...request, amountCents: 900000 }, storage, generateKey);
  assert.notEqual(afterSuccess, changedKey, "a successful payment starts a fresh retry identity");

  console.log("Payment retry key helpers: 5 assertions passed");
}

void main();
