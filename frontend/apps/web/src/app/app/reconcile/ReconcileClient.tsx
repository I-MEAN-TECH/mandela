"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, DataTable, EmptyState, Money, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import {
  confirmBulkPaymentsAction,
  confirmPaymentAction,
  reversePaymentAction,
  type PendingPaymentRow,
} from "@/lib/api";

const inputCx =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";

const METHOD_LABELS: Record<string, string> = {
  bank: "Bank",
  cheque: "Cheque",
  mpesa: "M-Pesa",
  cash: "Cash",
};

type SortKey = "oldest" | "newest" | "amount_desc";

function proofSummary(p: PendingPaymentRow): string {
  const d = p.details ?? {};
  const parts: string[] = [];
  if (d.slip_no) parts.push(`Slip ${d.slip_no}`);
  if (d.cheque_no) parts.push(`Cheque ${d.cheque_no}`);
  if (d.mpesa_code) parts.push(d.mpesa_code);
  if (d.bank_name) parts.push(d.bank_name);
  if (p.reference) parts.push(p.reference);
  return parts.join(" · ") || "No reference";
}

export function ReconcileClient({ initialPending }: { initialPending: PendingPaymentRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initialPending);
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState("");
  const [className, setClassName] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("oldest");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [viewing, setViewing] = useState<PendingPaymentRow | null>(null);
  const [reversing, setReversing] = useState<PendingPaymentRow | null>(null);
  const [busyReceipt, setBusyReceipt] = useState<string | null>(null);
  const [bulkPending, startBulk] = useTransition();

  const classes = useMemo(
    () => [...new Set(rows.map((r) => r.class_name).filter((v): v is string => Boolean(v)))].sort(),
    [rows],
  );

  const methodCounts = useMemo(() => {
    const counts: Record<string, number> = { all: rows.length, bank: 0, cheque: 0, mpesa: 0, cash: 0 };
    for (const r of rows) {
      counts[r.method] = (counts[r.method] ?? 0) + 1;
    }
    return counts;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (method && r.method !== method) return false;
      if (className && r.class_name !== className) return false;
      if (q) {
        const hay = `${r.receipt_no} ${r.learner} ${r.class_name ?? ""} ${proofSummary(r)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "newest") return new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime();
      if (sortBy === "amount_desc") return Number(b.amount_cents) - Number(a.amount_cents);
      return new Date(a.paid_at).getTime() - new Date(b.paid_at).getTime();
    });
  }, [rows, search, method, className, sortBy]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const selectedReceipts = useMemo(
    () => visible.map((r) => r.receipt_no).filter((no) => selected[no]),
    [visible, selected],
  );
  const allVisibleSelected = visible.length > 0 && selectedReceipts.length === visible.length;
  const hasFilters = Boolean(search || method || className);

  function toggleAllVisible() {
    if (allVisibleSelected) {
      const next = { ...selected };
      for (const r of visible) delete next[r.receipt_no];
      setSelected(next);
    } else {
      const next = { ...selected };
      for (const r of visible) next[r.receipt_no] = true;
      setSelected(next);
    }
  }

  async function handleConfirmOne(row: PendingPaymentRow) {
    setBusyReceipt(row.receipt_no);
    const res = await confirmPaymentAction({ receiptNo: row.receipt_no });
    setBusyReceipt(null);
    if (!res.ok) {
      notifyToast({ tone: "danger", title: "Could not confirm payment", body: res.error ?? "Try again." });
      return;
    }
    setRows((prev) => prev.filter((item) => item.receipt_no !== row.receipt_no));
    setSelected((prev) => {
      const next = { ...prev };
      delete next[row.receipt_no];
      return next;
    });
    notifyToast({
      tone: "ok",
      title: `Confirmed · ${row.receipt_no}`,
      body: `${row.learner} · Ksh ${(Number(row.amount_cents) / 100).toLocaleString("en-KE")} added to collections & receipt queued.`,
    });
    router.refresh();
  }

  function handleConfirmSelected() {
    if (selectedReceipts.length === 0) return;
    startBulk(async () => {
      const res = await confirmBulkPaymentsAction({ receiptNos: selectedReceipts });
      const confirmed = res.data?.confirmed ?? [];
      const failed = res.data?.failed ?? [];
      if (confirmed.length > 0) {
        const doneSet = new Set(confirmed);
        setRows((prev) => prev.filter((item) => !doneSet.has(item.receipt_no)));
        setSelected({});
        notifyToast({
          tone: "ok",
          title: `Confirmed ${confirmed.length} ${confirmed.length === 1 ? "payment" : "payments"}`,
          body: failed.length > 0 ? `${failed.length} failed — check remaining rows.` : "Collections and parent receipts updated.",
        });
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Bulk confirm failed", body: res.error ?? "No payments could be confirmed." });
      }
    });
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title="Queue is clear"
        body="No bank slips, cheques, or flagged entries are waiting for confirmation right now."
      />
    );
  }

  const chips = [
    { key: "", label: "All", count: methodCounts.all ?? 0 },
    { key: "bank", label: "Bank", count: methodCounts.bank ?? 0 },
    { key: "cheque", label: "Cheque", count: methodCounts.cheque ?? 0 },
    { key: "mpesa", label: "M-Pesa", count: methodCounts.mpesa ?? 0 },
    { key: "cash", label: "Cash", count: methodCounts.cash ?? 0 },
  ].filter((c) => c.key === "" || c.count > 0);

  return (
    <div className="grid gap-3">
      {/* Method chips + Bulk confirm bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by payment method">
          {chips.map((chip) => {
            const active = method === chip.key;
            return (
              <button
                key={chip.key || "all"}
                type="button"
                onClick={() => {
                  setMethod(chip.key);
                  setPage(0);
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-pill border px-3 text-[12px] font-semibold transition-colors ${
                  active
                    ? "border-ink-950 bg-ink-950 text-bg"
                    : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                }`}
              >
                <span>{chip.label}</span>
                <span className={active ? "text-bg/75" : "text-muted"}>{chip.count}</span>
              </button>
            );
          })}
        </div>

        {selectedReceipts.length > 0 ? (
          <Button variant="primary" size="sm" className="h-9 rounded-[10px]" disabled={bulkPending} onClick={handleConfirmSelected}>
            {bulkPending ? "Confirming…" : `Confirm selected (${selectedReceipts.length})`}
          </Button>
        ) : null}
      </div>

      {/* Search, Class & Sort */}
      <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr]">
        <input
          type="search"
          aria-label="Search pending payments"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder="Search receipt, learner, slip or cheque…"
          className={inputCx}
        />
        <select
          aria-label="Filter by class"
          value={className}
          onChange={(e) => {
            setClassName(e.target.value);
            setPage(0);
          }}
          className={inputCx}
        >
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort pending payments"
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value as SortKey);
            setPage(0);
          }}
          className={inputCx}
        >
          <option value="oldest">Oldest waiting first</option>
          <option value="newest">Newest first</option>
          <option value="amount_desc">Highest amount first</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
        <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink-950">
          <input
            type="checkbox"
            checked={allVisibleSelected}
            onChange={toggleAllVisible}
            className="h-4 w-4 rounded border-border accent-ink-950"
          />
          <span>Select page ({visible.length})</span>
        </label>
        <div className="flex items-center gap-2">
          <span>
            Showing {filtered.length.toLocaleString("en-KE")} of {rows.length.toLocaleString("en-KE")} pending
          </span>
          {hasFilters ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearch("");
                setMethod("");
                setClassName("");
                setPage(0);
              }}
            >
              Clear filters
            </Button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-4 text-[13px] text-muted">No pending payments match these filters.</p>
      ) : (
        <DataTable
          columns={[
            { key: "pick", title: "" },
            { key: "learner", title: "Learner & receipt" },
            { key: "proof", title: "Method & proof" },
            { key: "amount", title: "Amount", align: "right" },
            { key: "status", title: "Status" },
            { key: "actions", title: "", align: "right" },
          ]}
          rows={visible.map((p) => ({
            pick: (
              <input
                type="checkbox"
                aria-label={`Select ${p.receipt_no}`}
                checked={Boolean(selected[p.receipt_no])}
                onChange={(e) => setSelected((prev) => ({ ...prev, [p.receipt_no]: e.target.checked }))}
                className="h-4 w-4 rounded border-border accent-ink-950"
              />
            ),
            learner: (
              <div>
                <span className="font-semibold text-ink-950">{p.learner}</span>
                <span className="block text-[11.5px] text-muted">
                  {p.class_name ?? "—"} · <span className="font-mono">{p.receipt_no}</span> ·{" "}
                  {new Date(p.paid_at).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}
                </span>
              </div>
            ),
            proof: (
              <div>
                <span className="font-medium text-ink-950">{METHOD_LABELS[p.method] ?? p.method}</span>
                <span className="block max-w-[220px] truncate text-[11.5px] text-muted">{proofSummary(p)}</span>
              </div>
            ),
            amount: <Money cents={p.amount_cents} />,
            status: <StatusPill tone="warn">Pending</StatusPill>,
            actions: (
              <div className="inline-flex flex-wrap items-center justify-end gap-1.5 whitespace-nowrap">
                <button
                  type="button"
                  disabled={busyReceipt === p.receipt_no || bulkPending}
                  onClick={() => handleConfirmOne(p)}
                  className="inline-flex h-8 items-center rounded-[8px] bg-ink-950 px-3 text-[11.5px] font-semibold text-bg transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {busyReceipt === p.receipt_no ? "Confirming…" : "Confirm"}
                </button>
                <button
                  type="button"
                  onClick={() => setViewing(p)}
                  className="inline-flex h-8 items-center rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100"
                >
                  Proof
                </button>
                {p.id ? (
                  <button
                    type="button"
                    onClick={() => setReversing(p)}
                    className="inline-flex h-8 items-center rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-danger hover:bg-danger-bg"
                  >
                    Reject
                  </button>
                ) : null}
              </div>
            ),
          }))}
        />
      )}

      <TablePaginationBar
        total={filtered.length}
        page={safePage}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        noun="pending payments"
      />

      {viewing ? <ProofDialog payment={viewing} onClose={() => setViewing(null)} /> : null}
      {reversing ? (
        <RejectPendingDialog
          payment={reversing}
          onClose={() => setReversing(null)}
          onRejected={(receiptNo) => {
            setReversing(null);
            setRows((prev) => prev.filter((item) => item.receipt_no !== receiptNo));
            notifyToast({
              tone: "warn",
              title: `Rejected · ${receiptNo}`,
              body: "Pending entry marked reversed and recorded in audit trail.",
            });
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function ProofDialog({ payment: p, onClose }: { payment: PendingPaymentRow; onClose: () => void }) {
  const d = p.details ?? {};
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/45 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Payment proof</p>
            <h3 className="font-display text-lg font-bold text-ink-950">{p.receipt_no}</h3>
          </div>
          <StatusPill tone="warn">Pending</StatusPill>
        </div>
        <dl className="mt-3 grid gap-2 text-[13px]">
          <DetailRow k="Learner" v={`${p.learner}${p.class_name ? ` · ${p.class_name}` : ""}`} />
          <DetailRow k="Amount" v={`Ksh ${(Number(p.amount_cents) / 100).toLocaleString("en-KE", { minimumFractionDigits: 2 })}`} />
          <DetailRow k="Method" v={METHOD_LABELS[p.method] ?? p.method} />
          {d.slip_no ? <DetailRow k="Bank slip no" v={d.slip_no} mono /> : null}
          {d.cheque_no ? <DetailRow k="Cheque no" v={d.cheque_no} mono /> : null}
          {d.cheque_date ? <DetailRow k="Cheque date" v={d.cheque_date} /> : null}
          {d.bank_name ? <DetailRow k="Bank" v={d.bank_name} /> : null}
          {d.mpesa_code ? <DetailRow k="M-Pesa code" v={d.mpesa_code} mono /> : null}
          {d.mpesa_phone ? <DetailRow k="M-Pesa phone" v={d.mpesa_phone} /> : null}
          {p.reference ? <DetailRow k="Reference" v={p.reference} /> : null}
          <DetailRow k="Recorded" v={new Date(p.paid_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })} />
        </dl>
        <div className="mt-4 flex justify-end gap-2">
          <a
            href={`/print/receipt?receiptNo=${encodeURIComponent(p.receipt_no)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center rounded-[10px] border border-border bg-paper-50 px-3 text-[12.5px] font-semibold text-ink-950 hover:bg-paper-100"
          >
            Open slip
          </a>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1.5 last:border-b-0">
      <dt className="text-muted">{k}</dt>
      <dd className={`text-right font-semibold text-ink-950 ${mono ? "font-mono text-xs" : ""}`}>{v}</dd>
    </div>
  );
}

function RejectPendingDialog({
  payment,
  onClose,
  onRejected,
}: {
  payment: PendingPaymentRow;
  onClose: () => void;
  onRejected: (receiptNo: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!payment.id) return setError("Missing payment id.");
    setSaving(true);
    setError("");
    const res = await reversePaymentAction({ paymentId: payment.id, reason });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Could not reject pending entry.");
      return;
    }
    onRejected(payment.receipt_no);
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/45 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <form
        className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
        <h3 className="font-display text-lg font-bold text-ink-950">Reject pending {payment.receipt_no}</h3>
        <p className="mt-1 text-[12.5px] text-muted">
          Marks this unconfirmed slip/cheque as reversed with an audited reason (e.g. bounced cheque or duplicate slip).
        </p>
        <label htmlFor="reject-reason" className="mt-3 block text-[12px] font-medium text-muted">
          Reason (min 8 characters)
        </label>
        <textarea
          id="reject-reason"
          required
          minLength={8}
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="mt-1 min-h-24 w-full rounded-[10px] border border-border bg-surface p-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none"
          placeholder="e.g. Cheque bounced or slip number not found on bank statement"
        />
        {error ? <p className="mt-2 text-[12.5px] font-semibold text-danger">{error}</p> : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" type="button" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" disabled={saving || reason.trim().length < 8}>
            {saving ? "Rejecting…" : "Reject & reverse"}
          </Button>
        </div>
      </form>
    </div>
  );
}
