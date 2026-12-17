import type { PaymentDetails } from "@/lib/api";

export type PaymentRetryRequest = {
  learnerId: string;
  amountCents: number;
  method: string;
  reference?: string;
  details?: PaymentDetails;
  paidAt?: string;
  state?: "pending" | "confirmed";
};

type RetryEntries = Record<string, string>;
export type RetryStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const STORAGE_KEY = "mandela.finance.payment-retry.v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const memoryEntries: RetryEntries = {};

export function getSessionRetryStorage(): RetryStorage | null {
  try {
    return globalThis.sessionStorage;
  } catch {
    return null;
  }
}

export async function paymentRequestFingerprint(input: PaymentRetryRequest): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error("Secure payment retry keys are unavailable in this browser");
  const canonical = JSON.stringify({
    learnerId: input.learnerId,
    amountCents: input.amountCents,
    method: input.method,
    reference: input.reference ?? null,
    details: input.details ?? null,
    paidAt: input.paidAt ?? null,
    state: input.state ?? "confirmed",
  });
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function getPaymentIdempotencyKey(
  input: PaymentRetryRequest,
  storage: RetryStorage | null,
  generateKey: () => string = () => globalThis.crypto.randomUUID(),
): Promise<string> {
  const fingerprint = await paymentRequestFingerprint(input);
  let entries: RetryEntries = { ...memoryEntries };
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (raw) {
      const candidate = JSON.parse(raw) as unknown;
      if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
        // Read the previous single-entry format once, then persist the multi-request map.
        const legacy = candidate as { fingerprint?: unknown; key?: unknown };
        if (typeof legacy.fingerprint === "string" && typeof legacy.key === "string" && UUID.test(legacy.key)) {
          entries[legacy.fingerprint] = legacy.key;
        } else {
          for (const [savedFingerprint, key] of Object.entries(candidate)) {
            if (/^[0-9a-f]{64}$/.test(savedFingerprint) && typeof key === "string" && UUID.test(key)) {
              entries[savedFingerprint] = key;
            }
          }
        }
      }
    }
  } catch { /* Use in-memory retry keys when session storage is unavailable or malformed. */ }
  const savedKey = entries[fingerprint];
  if (savedKey) return savedKey;

  const key = generateKey();
  if (!UUID.test(key)) throw new Error("Could not create a safe payment retry key");
  entries[fingerprint] = key;
  Object.assign(memoryEntries, entries);
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // The in-memory entry still covers retries until this page is closed.
  }
  return key;
}

export function clearPaymentIdempotencyKey(storage: RetryStorage | null, key: string): void {
  for (const [fingerprint, savedKey] of Object.entries(memoryEntries)) {
    if (savedKey === key) delete memoryEntries[fingerprint];
  }
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
    const entries = parsed as RetryEntries;
    let changed = false;
    for (const [fingerprint, savedKey] of Object.entries(entries)) {
      if (savedKey === key) {
        delete entries[fingerprint];
        changed = true;
      }
    }
    if (changed) storage?.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // A completed save should not fail because browser storage is unavailable.
  }
}
