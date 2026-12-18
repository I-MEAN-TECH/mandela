export interface BilledCollectionSplit {
  confirmedAppliedCents: number;
  outstandingCents: number;
  collectionRate: number;
}

export interface PendingPaymentSnapshot {
  count: number;
  amountCents: number;
}

/** Display exact cents in financial values, including amounts below one shilling. */
export function formatFinanceKes(cents: number): string {
  return `Ksh ${(cents / 100).toLocaleString("en-KE", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** Keep the count and amount tied to the same all-dates pending queue. */
export function pendingPaymentSnapshot(summary: { count: number; amountCents: string } | null): PendingPaymentSnapshot | null {
  if (!summary || !Number.isSafeInteger(summary.count) || summary.count < 0 || !/^\d+$/.test(summary.amountCents)) {
    return null;
  }
  const amountCents = Number(summary.amountCents);
  if (!Number.isSafeInteger(amountCents)) return null;
  return { count: summary.count, amountCents };
}

/** Split billed value without treating unconfirmed receipts as collected. */
export function billedCollectionSplit(billedCents: number, confirmedCents: number): BilledCollectionSplit {
  const billed = Number.isFinite(billedCents) ? Math.max(0, Math.trunc(billedCents)) : 0;
  const confirmed = Number.isFinite(confirmedCents) ? Math.max(0, Math.trunc(confirmedCents)) : 0;
  return {
    confirmedAppliedCents: Math.min(confirmed, billed),
    outstandingCents: Math.max(0, billed - confirmed),
    collectionRate: billed > 0 ? Math.round((confirmed / billed) * 100) : 0,
  };
}

/** Backend payroll periods are Nairobi calendar months in YYYY-MM form. */
export function formatPayrollMonth(month: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) return "Payroll period unavailable";
  return new Intl.DateTimeFormat("en-KE", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1)));
}
