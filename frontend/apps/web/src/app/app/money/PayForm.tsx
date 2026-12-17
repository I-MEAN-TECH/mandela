"use client";

import { Check } from "lucide-react";
import Link from "next/link";

import { useState } from "react";
import { Button, EmptyState, Money, Wizard } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";
import type { LearnerRow, PaymentDetails } from "@/lib/api";
import { nairobiDateTimeInputToIso } from "./financeDateTime";
import { clearPaymentIdempotencyKey, getPaymentIdempotencyKey, getSessionRetryStorage } from "./paymentIdempotency";

const METHODS = ["mpesa", "cash", "bank", "cheque"] as const;
type PaymentMethod = (typeof METHODS)[number];
const INITIAL_LEARNER_LIMIT = 5;

const METHOD_LABELS: Record<PaymentMethod, string> = {
  mpesa: "M-Pesa",
  cash: "Cash",
  bank: "Bank",
  cheque: "Cheque",
};

export function paymentLearnerChoices<T extends { name: string; class: string | null; stream?: string | null; admission_no: string }>(
  learners: readonly T[],
  query: string,
  classFilter: string,
  streamFilter = "",
): T[] {
  const needle = query.trim().toLowerCase();
  const filtered = learners.filter((learner) =>
    (!classFilter || learner.class === classFilter) &&
    (!streamFilter || learner.stream === streamFilter) &&
    (!needle || `${learner.name} ${learner.admission_no}`.toLowerCase().includes(needle)),
  );
  return filtered.slice(0, INITIAL_LEARNER_LIMIT);
}

/** The full roster owns high-volume learner management; the cashier stays compact. */
export function paymentLearnerWorkspaceHref() { return "/app/people/learners"; }

/**
 * PayForm — docs/SIMPLICITY.md made real: a 3-step wizard with a
 * check-answers screen. Who → How much → How paid → Check → Receipt.
 * The user never wonders what happens next; the receipt number is the proof.
 */
export function PayForm({
  learners,
  balances = {},
  balanceUnavailable = false,
  initialLearnerId = "",
  action,
}: {
  learners: LearnerRow[];
  balances?: Record<string, string>;
  balanceUnavailable?: boolean;
  initialLearnerId?: string;
  action: (input: {
    learnerId: string; amountCents: number; method: string; reference?: string;
    details?: PaymentDetails; paidAt?: string; state?: "pending" | "confirmed"; idempotencyKey: string;
  }) => Promise<{ ok: boolean; error?: string; data?: unknown }>;
}) {
  const [method, setMethod] = useState<PaymentMethod>("mpesa");
  const [pendingVerification, setPendingVerification] = useState(false);
  const [savedReceiptNo, setSavedReceiptNo] = useState<string | null>(null);
  const [reference, setReference] = useState("");
  // Method-specific details — what the method demands, captured here so the
  // receipt and ledger can answer "show me the proof" for every shilling.
  const [mpesaCode, setMpesaCode] = useState("");
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [mpesaTime, setMpesaTime] = useState("");
  const [slipNo, setSlipNo] = useState("");
  const [bankName, setBankName] = useState("");
  const [chequeNo, setChequeNo] = useState("");
  const [chequeDate, setChequeDate] = useState("");
  const [learnerId, setLearnerId] = useState(
    initialLearnerId && learners.some((l) => l.id === initialLearnerId) ? initialLearnerId : "",
  );
  const [learnerQuery, setLearnerQuery] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [streamFilter, setStreamFilter] = useState("");
  const [amount, setAmount] = useState("");
  const [resetKey, setResetKey] = useState(0);

  const details = (): PaymentDetails | undefined => {
    if (method === "mpesa") return { mpesa_code: mpesaCode, mpesa_phone: mpesaPhone, mpesa_time: mpesaTime };
    if (method === "bank") return { slip_no: slipNo, bank_name: bankName };
    if (method === "cheque") return { cheque_no: chequeNo, cheque_date: chequeDate, bank_name: bankName };
    return undefined;
  };

  const learner = learners.find((l) => l.id === learnerId);
  const learnerBalanceCents = learner ? balances[learner.id] : undefined;
  const classNames = [...new Set(learners.map((l) => l.class).filter((value): value is string => Boolean(value)))].sort();
  const streamNames = [...new Set(learners
    .filter((l) => !classFilter || l.class === classFilter)
    .map((l) => l.stream)
    .filter((value): value is string => Boolean(value)))].sort();
  const baseChoices = paymentLearnerChoices(learners, learnerQuery, classFilter, streamFilter);
  const learnerChoices = learner && !baseChoices.some((c) => c.id === learner.id)
    ? [learner, ...baseChoices.slice(0, INITIAL_LEARNER_LIMIT - 1)]
    : baseChoices;
  const filteredLearnerCount = learners.filter((candidate) =>
    (!classFilter || candidate.class === classFilter) &&
    (!streamFilter || candidate.stream === streamFilter) &&
    (!learnerQuery.trim() || `${candidate.name} ${candidate.admission_no}`.toLowerCase().includes(learnerQuery.trim().toLowerCase())),
  ).length;
  const amountNum = Number((amount || "").replace(/,/g, ""));
  const amountValid = Number.isFinite(amountNum) && amountNum > 0 && amountNum <= 10_000_000;
  const sh = (ksh: number) => `Ksh ${ksh.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
  const formatAmountInput = (raw: string) => {
    const cleaned = raw.replace(/[^\d.]/g, "");
    const [whole = "", ...rest] = cleaned.split(".");
    const formattedWhole = whole ? Number(whole).toLocaleString("en-KE") : "";
    return rest.length > 0 ? `${formattedWhole}.${rest.join("").slice(0, 2)}` : formattedWhole;
  };

  if (learners.length === 0) {
    return (
      <EmptyState
        title="No learners to select"
        body="Add or import the learner before recording a payment. No payment can be recorded without selecting a learner."
        action={
          <Link
            href={paymentLearnerWorkspaceHref()}
            className="inline-flex min-h-12 items-center rounded-sm border border-border bg-surface px-4 text-sm font-semibold text-primary hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Open learners
          </Link>
        }
      />
    );
  }

  return (
    <Wizard
      key={resetKey}
      steps={[
        {
          title: "Who",
          hint: "Pick the learner this payment is for.",
          content: (
            <div className="grid gap-2.5">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px_160px]">
                <label className="grid gap-1 text-[12px] font-medium text-muted">
                  Search learner
                  <input
                    value={learnerQuery}
                    onChange={(event) => { setLearnerQuery(event.target.value); setLearnerId(""); }}
                    type="search"
                    placeholder="Name or admission number"
                    className="h-10 rounded-pill border border-border bg-paper-50 px-3.5 text-[13px] font-normal text-ink-950 outline-none focus:border-ink-950 focus:bg-surface"
                  />
                </label>
                <label className="grid gap-1 text-[12px] font-medium text-muted">
                  Class
                  <select
                    value={classFilter}
                    onChange={(event) => { setClassFilter(event.target.value); setStreamFilter(""); setLearnerId(""); }}
                    className="h-10 rounded-[10px] border border-border bg-surface px-3 text-[13px] font-normal text-ink-950 outline-none focus:border-ink-950"
                  >
                    <option value="">All classes</option>
                    {classNames.map((className) => <option key={className} value={className}>{className}</option>)}
                  </select>
                </label>
                <label className="grid gap-1 text-[12px] font-medium text-muted">
                  Stream
                  <select
                    value={streamFilter}
                    onChange={(event) => { setStreamFilter(event.target.value); setLearnerId(""); }}
                    disabled={streamNames.length === 0}
                    className="h-10 rounded-[10px] border border-border bg-surface px-3 text-[13px] font-normal text-ink-950 outline-none focus:border-ink-950 disabled:opacity-60"
                  >
                    <option value="">{streamNames.length ? "All streams" : "No streams"}</option>
                    {streamNames.map((stream) => <option key={stream} value={stream}>{stream}</option>)}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {learnerChoices.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={learnerId === l.id}
                    onClick={() => setLearnerId(l.id)}
                    className={`flex min-h-[46px] items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2 text-left text-[13px] font-semibold transition-colors ${
                      learnerId === l.id
                        ? "border-ink-950 bg-ink-950 text-bg"
                        : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      {l.name}{" "}
                      <span className={learnerId === l.id ? "font-normal text-white/75" : "font-normal text-muted"}>
                        · {l.class ?? l.admission_no}
                      </span>
                    </span>
                    {learnerId === l.id ? <Check aria-hidden size={15} className="shrink-0 text-accent" /> : null}
                  </button>
                ))}
              </div>
              {filteredLearnerCount === 0 ? <p className="py-1 text-[13px] text-muted">No learners match these filters.</p> : null}
              {filteredLearnerCount > INITIAL_LEARNER_LIMIT ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <p className="text-[12px] text-muted">
                    Showing {INITIAL_LEARNER_LIMIT} of {filteredLearnerCount.toLocaleString("en-KE")} matching learners — type name or admission no to narrow.
                  </p>
                  <Link
                    href={paymentLearnerWorkspaceHref()}
                    className="inline-flex h-8 w-fit items-center rounded-pill border border-border bg-paper-50 px-3 text-[12px] font-semibold text-ink-950 hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
                  >
                    {`View all ${filteredLearnerCount.toLocaleString("en-KE")} learners`}
                  </Link>
                </div>
              ) : null}
            </div>
          ),
          validate: () => (learnerId ? null : "Pick a learner to continue"),
          answers: [{ label: "Learner", value: learner ? `${learner.name} · ${learner.class ?? learner.admission_no}` : "—" }],
        },
        {
          title: "How much",
          hint: "Shillings only — e.g. 8500. The receipt records cents automatically.",
          content: (
            <div>
              {learner ? (
                <div className="mb-s3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border bg-paper-50 px-3 py-2.5">
                  <span>
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted">Current learner balance</span>
                    <span className="text-xs text-ink-600">{learner.name} · {learner.class ?? learner.admission_no}</span>
                  </span>
                  <span className="font-semibold text-ink-950">
                    {balanceUnavailable ? "Unavailable" : learnerBalanceCents === undefined ? "No current balance" : <Money cents={learnerBalanceCents} />}
                  </span>
                </div>
              ) : null}
              <label htmlFor="payform-amount" className="block text-[13px] font-semibold">
                Amount (Ksh)
              </label>
              <input
                id="payform-amount"
                value={amount}
                onChange={(e) => setAmount(formatAmountInput(e.target.value))}
                inputMode="decimal"
                autoComplete="off"
                placeholder="8,500"
                className="mt-1.5 h-14 w-full rounded-sm border border-border bg-surface px-3.5 text-lg font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          ),
          validate: () =>
            amountValid ? null : "Type an amount greater than zero — for example 8500",
          answers: [{ label: "Amount", value: amountValid ? sh(amountNum) : "—" }],
        },
        {
          title: "How paid",
          hint: "Tap the method, then prove it — the receipt shows what you captured.",
          content: (
            <div className="grid gap-s3h">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Payment method">
                {METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => { setMethod(m); setPendingVerification(m === "bank" || m === "cheque"); }}
                    aria-pressed={method === m}
                    className={`min-h-12 rounded-pill px-4 text-[13px] font-semibold ${
                      method === m ? "bg-primary text-on-primary" : "border border-border bg-surface text-ink-950 hover:bg-paper-100"
                    }`}
                  >
                    {METHOD_LABELS[m]}
                  </button>
                ))}
              </div>

              {method === "mpesa" ? (
                <div className="grid gap-2 rounded-sm border border-border bg-paper-50 p-3">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-500">M-Pesa details</p>
                  <label htmlFor="payform-mpesa-code" className="block text-[13px] font-semibold">
                    M-Pesa code <span className="font-normal text-danger">*</span>
                  </label>
                  <input
                    id="payform-mpesa-code"
                    value={mpesaCode}
                    onChange={(e) => setMpesaCode(e.target.value)}
                    autoComplete="off"
                    placeholder="QGH7KL2M9P"
                    className="h-12 w-full rounded-sm border border-border bg-surface px-3.5 font-mono text-sm uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <label htmlFor="payform-mpesa-phone" className="block text-[13px] font-semibold">
                    Phone used
                  </label>
                  <input
                    id="payform-mpesa-phone"
                    value={mpesaPhone}
                    onChange={(e) => setMpesaPhone(e.target.value)}
                    inputMode="tel"
                    autoComplete="off"
                    placeholder="07XX XXX XXX"
                    className="h-12 w-full rounded-sm border border-border bg-surface px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <label htmlFor="payform-mpesa-time" className="block text-[13px] font-semibold">
                    Time received (Nairobi)
                  </label>
                  <input
                    id="payform-mpesa-time"
                    type="datetime-local"
                    value={mpesaTime}
                    onChange={(e) => setMpesaTime(e.target.value)}
                    className="h-12 w-full rounded-sm border border-border bg-surface px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <p className="text-[11.5px] text-muted">The receipt uses Nairobi time for the moment the SMS says the money landed.</p>
                </div>
              ) : null}

              {method === "bank" ? (
                <div className="grid gap-2 rounded-sm border border-border bg-paper-50 p-3">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-500">Bank slip details</p>
                  <label htmlFor="payform-slip" className="block text-[13px] font-semibold">
                    Slip number <span className="font-normal text-danger">*</span>
                  </label>
                  <input
                    id="payform-slip"
                    value={slipNo}
                    onChange={(e) => setSlipNo(e.target.value)}
                    autoComplete="off"
                    className="h-12 w-full rounded-sm border border-border bg-surface px-3.5 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <label htmlFor="payform-bank" className="block text-[13px] font-semibold">
                    Bank
                  </label>
                  <input
                    id="payform-bank"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    autoComplete="off"
                    placeholder="Equity · KCB · Co-op"
                    className="h-12 w-full rounded-sm border border-border bg-surface px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              ) : null}

              {method === "cheque" ? (
                <div className="grid gap-2 rounded-sm border border-border bg-paper-50 p-3">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-ink-500">Cheque details</p>
                  <label htmlFor="payform-cheque" className="block text-[13px] font-semibold">
                    Cheque number <span className="font-normal text-danger">*</span>
                  </label>
                  <input
                    id="payform-cheque"
                    value={chequeNo}
                    onChange={(e) => setChequeNo(e.target.value)}
                    autoComplete="off"
                    className="h-12 w-full rounded-sm border border-border bg-surface px-3.5 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <label htmlFor="payform-cheque-date" className="block text-[13px] font-semibold">
                    Cheque date
                  </label>
                  <input
                    id="payform-cheque-date"
                    type="date"
                    value={chequeDate}
                    onChange={(e) => setChequeDate(e.target.value)}
                    className="h-12 w-full rounded-sm border border-border bg-surface px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <label htmlFor="payform-cheque-bank" className="block text-[13px] font-semibold">
                    Bank
                  </label>
                  <input
                    id="payform-cheque-bank"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    autoComplete="off"
                    className="h-12 w-full rounded-sm border border-border bg-surface px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>
              ) : null}

              <label htmlFor="payform-reference" className="block text-[13px] font-semibold">
                Reference <span className="font-normal text-muted">(optional note for the ledger)</span>
              </label>
              <input
                id="payform-reference"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                autoComplete="off"
                className="mt-1.5 h-12 w-full rounded-sm border border-border bg-surface px-3.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {method === "bank" || method === "cheque" ? (
                <label className="flex min-h-12 items-center gap-3 rounded-sm border border-border bg-surface px-3 text-sm font-medium text-ink-800">
                  <input
                    type="checkbox"
                    checked={pendingVerification}
                    onChange={(event) => setPendingVerification(event.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Hold as pending until the bank payment is verified
                </label>
              ) : null}
            </div>
          ),
          validate: () => {
            if (method === "mpesa" && !mpesaCode.trim()) return "Enter the M-Pesa code from the confirmation SMS";
            if (method === "mpesa" && mpesaTime && !nairobiDateTimeInputToIso(mpesaTime)) return "Enter a valid Nairobi receipt time";
            if (method === "bank" && !slipNo.trim()) return "Enter the bank slip number";
            if (method === "cheque" && !chequeNo.trim()) return "Enter the cheque number";
            return null;
          },
          answers: [
            { label: "Method", value: method },
            ...(method === "mpesa"
              ? [
                  { label: "M-Pesa code", value: mpesaCode || "—" },
                  { label: "Phone used", value: mpesaPhone || "—" },
                  { label: "Time received (Nairobi)", value: mpesaTime || "—" },
                ]
              : []),
            ...(method === "bank"
              ? [
                  { label: "Slip number", value: slipNo || "—" },
                  { label: "Bank", value: bankName || "—" },
                ]
              : []),
            ...(method === "cheque"
              ? [
                  { label: "Cheque number", value: chequeNo || "—" },
                  { label: "Cheque date", value: chequeDate || "—" },
                  { label: "Bank", value: bankName || "—" },
                ]
              : []),
            ...(method === "bank" || method === "cheque"
              ? [{ label: "Status", value: pendingVerification ? "Pending confirmation" : "Confirmed now" }]
              : []),
            { label: "Reference", value: reference || "—" },
          ],
        },
      ]}
      onConfirm={() =>
        (async () => {
          let res: { ok: boolean; error?: string; data?: unknown };
          const request = {
            learnerId,
            amountCents: Math.round(amountNum * 100),
            method,
            reference: reference || undefined,
            details: details(),
            paidAt: method === "mpesa" && mpesaTime ? nairobiDateTimeInputToIso(mpesaTime) ?? undefined : undefined,
            state: pendingVerification && (method === "bank" || method === "cheque") ? "pending" as const : "confirmed" as const,
          };
          let idempotencyKey: string;
          try {
            idempotencyKey = await getPaymentIdempotencyKey(request, getSessionRetryStorage());
          } catch (error) {
            const msg = error instanceof Error ? error.message : "A safe retry key could not be created.";
            notifyToast({ tone: "danger", title: "Payment not sent", body: msg });
            return { error: msg };
          }
          try {
            res = await action({ ...request, idempotencyKey });
          } catch {
            notifyToast({ tone: "danger", title: "Payment status uncertain", body: "Retry these same details to recover the original receipt. Do not start a second payment." });
            return { error: "We couldn’t confirm whether this payment was saved. Retry these same details to recover its receipt, or check Recent payments." };
          }
          if (!res.ok) {
            const msg = res.error || "Payment could not be saved. Check the details and try again.";
            notifyToast({ tone: "danger", title: "Payment not saved", body: msg });
            return { error: msg };
          }
          const receipt = (res.data as { receipt_no?: string } | undefined)?.receipt_no;
          clearPaymentIdempotencyKey(getSessionRetryStorage(), idempotencyKey);
          notifyToast({
            tone: "ok",
            title: "Payment recorded",
            body: receipt ? `Receipt ${receipt}${pendingVerification ? " (pending confirmation)" : " (confirmed)"}` : undefined,
          });
          setSavedReceiptNo(receipt ?? null);
          setAmount("");
          setReference("");
          setMpesaCode("");
          setMpesaPhone("");
          setMpesaTime("");
          setSlipNo("");
          setBankName("");
          setChequeNo("");
          setChequeDate("");
          setLearnerId("");
          setLearnerQuery("");
          return receipt
            ? `${receipt}${pendingVerification ? " · awaiting confirmation" : " · confirmed"}`
            : "Payment recorded — check Recent payments for the receipt number.";
        })()
      }
      doneTitle="Payment recorded"
      doneHint="Use the receipt number with the payer. If no number appears, check Recent payments before recording again."
      renderDoneActions={() => (
        <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-center">
          {savedReceiptNo ? (
            <a
              href={`/print/receipt?receiptNo=${encodeURIComponent(savedReceiptNo)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 w-full items-center justify-center rounded-[12px] border border-border bg-surface px-4 text-[13px] font-semibold text-ink-950 hover:bg-paper-100 sm:w-auto"
            >
              Open / print receipt
            </a>
          ) : null}
          <Button
            variant="primary"
            size="sm"
            className="h-11 w-full rounded-[12px] px-4 text-[13px] font-semibold sm:w-auto"
            onClick={() => {
              setResetKey((key) => key + 1);
              setMethod("mpesa");
              setPendingVerification(false);
              setSavedReceiptNo(null);
            }}
          >
            Record another payment
          </Button>
        </div>
      )}
    />
  );
}
