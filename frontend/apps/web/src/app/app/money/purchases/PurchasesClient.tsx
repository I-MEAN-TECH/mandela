"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, X } from "lucide-react";
import { Button, Card, CardHead, DataTable, EmptyState, Money, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import {
  movePurchaseAction,
  raisePurchaseAction,
  toggleSupplierAction,
  upsertSupplierAction,
  type PurchasesData,
  type PurchaseRow,
} from "@/lib/api";

const inputCx =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";
const labelCx = "mb-1 block text-[12px] font-medium text-muted";

function formatMoneyField(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  const formattedWhole = whole ? Number(whole).toLocaleString("en-KE") : "";
  return rest.length > 0 ? `${formattedWhole}.${rest.join("").slice(0, 2)}` : formattedWhole;
}

function newIdempotencyKey(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const STATE_TONE: Record<string, "neutral" | "ok" | "warn" | "danger"> = {
  draft: "neutral",
  submitted: "warn",
  approved: "ok",
  ordered: "ok",
  received: "ok",
  partially_paid: "warn",
  paid: "ok",
  cancelled: "danger",
};

const NEXT_ACTION: Record<
  string,
  { action: "submit" | "approve" | "order" | "receive" | "pay"; label: string }
> = {
  draft: { action: "submit", label: "Submit" },
  submitted: { action: "approve", label: "Approve" },
  approved: { action: "order", label: "Mark ordered" },
  ordered: { action: "receive", label: "Mark received" },
  received: { action: "pay", label: "Record payment" },
  partially_paid: { action: "pay", label: "Record another payment" },
};

const COST_CENTER_PRESETS = ["general", "academics", "kitchen", "maintenance", "transport", "boarding"] as const;

function purchaseStateLabel(state: string): string {
  return state === "partially_paid" ? "Partially paid" : state.charAt(0).toUpperCase() + state.slice(1);
}

export function PurchasesClient({ data, canDecide, canPay }: { data: PurchasesData; canDecide: boolean; canPay: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [viewingReq, setViewingReq] = useState<PurchaseRow | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<PurchaseRow | null>(null);

  const supplierTotals = useMemo(() => {
    const totals: Record<string, { count: number; cents: number }> = {};
    for (const r of data.requests) {
      if (!r.supplier_id || r.state === "cancelled") continue;
      const cur = (totals[r.supplier_id] ??= { count: 0, cents: 0 });
      cur.count += 1;
      cur.cents += Number(r.est_cents);
    }
    return totals;
  }, [data.requests]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = { all: data.requests.length };
    for (const r of data.requests) {
      counts[r.state] = (counts[r.state] ?? 0) + 1;
    }
    return counts;
  }, [data.requests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.requests.filter((r) => {
      if (stateFilter && r.state !== stateFilter) return false;
      if (supplierFilter && r.supplier_id !== supplierFilter) return false;
      if (q) {
        const hay = `${r.ref} ${r.title} ${r.cost_center} ${r.supplier_name ?? ""} ${r.requested_by ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.requests, search, stateFilter, supplierFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const hasFilters = Boolean(search || stateFilter || supplierFilter);

  const move = (row: PurchaseRow, action: "submit" | "approve" | "order" | "receive" | "pay" | "cancel", reason?: string) => {
    if (action === "pay") {
      setViewingReq(null);
      setPaymentTarget(row);
      return;
    }
    start(async () => {
      const r = await movePurchaseAction({ id: row.id, action, reason });
      if (r && "error" in r && r.error) {
        notifyToast({ tone: "danger", title: `Could not update ${row.ref}`, body: r.error });
        return;
      }
      const nextState = (r as { state?: string })?.state ?? action;
      notifyToast({
        tone: action === "cancel" ? "warn" : "ok",
        title: `${row.ref} → ${nextState}`,
        body: `${row.title} updated in audit trail.`,
      });
      router.refresh();
    });
  };

  const recordSupplierPayment = async (row: PurchaseRow, payment: NonNullable<Parameters<typeof movePurchaseAction>[0]["payment"]>) => {
    const r = await movePurchaseAction({ id: row.id, action: "pay", payment });
    if (r && "error" in r && r.error) return r.error;
    const result = r as { state?: string; replayed?: boolean };
    notifyToast({
      tone: "ok",
      title: result.replayed ? `${row.ref} payment already recorded` : `${row.ref} payment recorded`,
      body: `Purchase is ${result.state ?? "updated"}. Payment and payer are in the audit trail.`,
    });
    setPaymentTarget(null);
    router.refresh();
    return null;
  };

  const reverseSupplierPayment = async (row: PurchaseRow, paymentId: string, reason: string) => {
    const r = await movePurchaseAction({ id: row.id, action: "reverse-payment", paymentId, reason });
    if (r && "error" in r && r.error) return r.error;
    const result = r as { state?: string };
    notifyToast({ tone: "warn", title: `${row.ref} payment reversed`, body: `Purchase is ${result.state ?? "updated"}; the original entry remains in its history.` });
    setViewingReq(null);
    router.refresh();
    return null;
  };

  function exportRequestsCsv() {
    const cell = (value: string) => {
      const safe = /^[=+@-]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const header = ["Ref", "Title", "Cost Center", "Supplier", "Estimate (Ksh)", "Paid (Ksh)", "Remaining estimate (Ksh)", "State", "Requested By"];
    const body = filtered.map((r) => [
      r.ref,
      r.title,
      r.cost_center,
      r.supplier_name ?? "",
      (Number(r.est_cents) / 100).toFixed(2),
      (Number(r.paid_cents ?? 0) / 100).toFixed(2),
      (Math.max(0, Number(r.est_cents) - Number(r.paid_cents ?? 0)) / 100).toFixed(2),
      r.state,
      r.requested_by ?? "",
    ]);
    const blob = new Blob([`\uFEFF${[header, ...body].map((line) => line.map(cell).join(",")).join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `purchase-requests-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(href);
    notifyToast({ tone: "ok", title: "Purchases CSV exported", body: `${filtered.length} requests exported.` });
  }

  const stageChips = [
    { key: "", label: "All", count: stageCounts.all ?? 0 },
    { key: "draft", label: "Draft", count: stageCounts.draft ?? 0 },
    { key: "submitted", label: "Submitted", count: stageCounts.submitted ?? 0 },
    { key: "approved", label: "Approved", count: stageCounts.approved ?? 0 },
    { key: "ordered", label: "Ordered", count: stageCounts.ordered ?? 0 },
    { key: "received", label: "Received", count: stageCounts.received ?? 0 },
    { key: "partially_paid", label: "Part paid", count: stageCounts.partially_paid ?? 0 },
    { key: "paid", label: "Paid", count: stageCounts.paid ?? 0 },
    { key: "cancelled", label: "Cancelled", count: stageCounts.cancelled ?? 0 },
  ].filter((c) => c.key === "" || c.count > 0);

  return (
    <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.8fr)]">
      {/* Left: Purchase pipeline + Supplier register */}
      <div className="flex min-w-0 flex-col gap-3.5">
        <Card className="min-w-0">
          <CardHead
            title="Purchase pipeline"
            sub="Draft → submitted → approved → ordered → received → part paid → paid"
            action={
              <Button
                variant="secondary"
                size="sm"
                className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
                onClick={exportRequestsCsv}
                disabled={filtered.length === 0}
              >
                Export {filtered.length} rows
              </Button>
            }
          />

          {data.requests.length === 0 ? (
            <EmptyState title="No purchase requests yet" body="Raise your first purchase request on the right." />
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by stage">
                  {stageChips.map((chip) => {
                    const active = stateFilter === chip.key;
                    return (
                      <button
                        key={chip.key || "all"}
                        type="button"
                        onClick={() => {
                          setStateFilter(chip.key);
                          setPage(0);
                        }}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1 text-[12px] font-semibold transition-colors sm:min-h-[32px] ${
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
                {hasFilters ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setSearch("");
                      setStateFilter("");
                      setSupplierFilter("");
                      setPage(0);
                    }}
                  >
                    Clear filters
                  </Button>
                ) : null}
              </div>

              <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr]">
                <input
                  type="search"
                  aria-label="Search purchase requests"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search ref, item, cost center, or supplier…"
                  className={inputCx}
                />
                <select
                  aria-label="Filter by supplier"
                  value={supplierFilter}
                  onChange={(e) => {
                    setSupplierFilter(e.target.value);
                    setPage(0);
                  }}
                  className={inputCx}
                >
                  <option value="">All suppliers</option>
                  {data.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {filtered.length === 0 ? (
                <p className="py-4 text-[13px] text-muted">No purchase requests match these filters.</p>
              ) : (
                <DataTable
                  columns={[
                    { key: "what", title: "Request" },
                    { key: "supplier", title: "Supplier" },
                    { key: "est", title: "Estimate", align: "right" },
                    { key: "state", title: "Stage" },
                    { key: "actions", title: "", align: "right" },
                  ]}
                  rows={visible.map((r) => {
                    const next = NEXT_ACTION[r.state];
                    return {
                      what: (
                        <div>
                          <span className="font-semibold text-ink-950">{r.title}</span>
                          <span className="block text-[11.5px] text-muted">
                            <span className="font-mono">{r.ref}</span> · {r.cost_center}
                            {r.requested_by ? ` · ${r.requested_by}` : ""}
                          </span>
                        </div>
                      ),
                      supplier: <span className="text-[12.5px] text-muted">{r.supplier_name ?? "—"}</span>,
                      est: <Money cents={Number(r.est_cents)} />,
                      state: <StatusPill tone={STATE_TONE[r.state] ?? "neutral"}>{purchaseStateLabel(r.state)}</StatusPill>,
                      actions: (
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setViewingReq(r)}
                            className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100 sm:min-h-[32px]"
                          >
                            LPO
                          </button>
                          {next && (next.action === "approve" ? canDecide : next.action === "pay" || next.action === "order" || next.action === "receive" ? canPay : true) ? (
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => move(r, next.action)}
                              className={`inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] px-3 text-[11.5px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 sm:min-h-[32px] ${
                                next.action === "approve"
                                  ? "bg-ink-950 text-bg"
                                  : "border border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                              }`}
                            >
                              {next.label}
                            </button>
                          ) : null}
                          {["draft", "submitted"].includes(r.state) ? (
                            <CancelButton pending={pending} onCancel={(reason) => move(r, "cancel", reason)} />
                          ) : null}
                        </div>
                      ),
                    };
                  })}
                />
              )}

              <TablePaginationBar
                total={filtered.length}
                page={safePage}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                noun="requests"
              />
            </div>
          )}
        </Card>

        <SupplierCard
          suppliers={data.suppliers}
          supplierTotals={supplierTotals}
          onDone={() => {
            router.refresh();
          }}
        />
      </div>

      {/* Right: Raise purchase request */}
      <div id="raise-purchase-form" className="scroll-mt-6 self-start">
        <RaiseForm
          suppliers={data.suppliers.filter((s) => s.active)}
          onDone={() => {
            router.refresh();
          }}
        />
      </div>

      {viewingReq ? (
        <PurchaseDetailDialog
          req={viewingReq}
          supplier={data.suppliers.find((s) => s.id === viewingReq.supplier_id) ?? null}
          canDecide={canDecide}
          canPay={canPay}
          pending={pending}
          onReverse={(paymentId, reason) => reverseSupplierPayment(viewingReq, paymentId, reason)}
          onMove={(action, reason) => {
            move(viewingReq, action, reason);
            setViewingReq(null);
          }}
          onClose={() => setViewingReq(null)}
        />
      ) : null}
      {paymentTarget ? (
        <PurchasePaymentDialog
          req={paymentTarget}
          onRecord={(payment) => recordSupplierPayment(paymentTarget, payment)}
          onClose={() => setPaymentTarget(null)}
        />
      ) : null}
    </div>
  );
}

function RaiseForm({
  suppliers,
  onDone,
}: {
  suppliers: PurchasesData["suppliers"];
  onDone: () => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [costCenter, setCostCenter] = useState("general");
  const [shillings, setShillings] = useState("");
  const [note, setNote] = useState("");
  const [submitNow, setSubmitNow] = useState(true);

  const submit = () => {
    setErr(null);
    const n = Number(shillings.replace(/,/g, ""));
    if (title.trim().length < 3) return setErr("What is being bought? (3+ letters)");
    if (!Number.isFinite(n) || n < 0) return setErr("Enter an estimate in shillings (0 if unknown).");
    start(async () => {
      const r = await raisePurchaseAction({
        title: title.trim(),
        supplierId: supplierId || null,
        costCenter: costCenter.trim() || "general",
        estCents: Math.round(n * 100),
        submit: submitNow,
        note: note.trim() || undefined,
      });
      if (r && "error" in r && r.error) {
        setErr(r.error);
        notifyToast({ tone: "danger", title: "Could not raise request", body: r.error });
        return;
      }
      setTitle("");
      setShillings("");
      setNote("");
      const ref = r && "ref" in r ? (r as { ref: string }).ref : "";
      notifyToast({
        tone: "ok",
        title: submitNow ? `${ref || "Request"} submitted` : `${ref || "Draft"} saved`,
        body: submitNow ? "Sent for leader approval." : "Saved as draft in pipeline.",
      });
      onDone();
    });
  };

  return (
    <Card>
      <CardHead
        title="Raise purchase request"
        sub="Draft keeps it editable; submit sends it to leader approval"
      />
      <form
        className="grid gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        <div>
          <label className={labelCx} htmlFor="pr-title">
            What *
          </label>
          <input
            id="pr-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Exercise books, 200 copies"
            className={inputCx}
          />
        </div>
        <div>
          <label className={labelCx} htmlFor="pr-sup">
            Supplier
          </label>
          <select id="pr-sup" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputCx}>
            <option value="">Not chosen yet</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.category})
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className={labelCx}>Cost center presets</span>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {COST_CENTER_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCostCenter(preset)}
                className={`rounded-pill border px-2.5 py-1 text-[11.5px] font-medium capitalize transition-colors ${
                  costCenter === preset
                    ? "border-ink-950 bg-ink-950 text-bg"
                    : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCx} htmlFor="pr-cc">
                Cost center
              </label>
              <input id="pr-cc" value={costCenter} onChange={(e) => setCostCenter(e.target.value)} className={inputCx} />
            </div>
            <div>
              <label className={labelCx} htmlFor="pr-est">
                Estimate (Ksh)
              </label>
              <input
                id="pr-est"
                inputMode="decimal"
                value={shillings}
                onChange={(e) => setShillings(formatMoneyField(e.target.value))}
                placeholder="14,000"
                className={inputCx}
              />
            </div>
          </div>
        </div>

        <div>
          <label className={labelCx} htmlFor="pr-note">
            Justification / delivery notes (optional)
          </label>
          <input
            id="pr-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Needed before mid-term exams"
            className={inputCx}
          />
        </div>
        <label className="flex items-center gap-2 text-[12.5px] text-ink-950">
          <input
            type="checkbox"
            checked={submitNow}
            onChange={(e) => setSubmitNow(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-ink-950"
          />
          Submit for approval now (untick to keep as draft)
        </label>
        {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
        <Button type="submit" variant="primary" size="sm" className="h-10 rounded-[12px]" disabled={pending}>
          {pending ? "Raising…" : submitNow ? "Raise & submit" : "Save draft"}
        </Button>
      </form>
    </Card>
  );
}

function CancelButton({ pending, onCancel }: { pending: boolean; onCancel: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        type="button"
        disabled={pending}
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-danger hover:bg-danger-bg disabled:opacity-50 sm:min-h-[32px]"
      >
        Cancel
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <input
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setErr(null);
        }}
        placeholder="Why cancel?"
        aria-label="Cancellation reason"
        className="h-8 w-[150px] rounded-[8px] border border-border bg-surface px-2.5 text-[12px] text-ink-950 focus:border-ink-950 focus:outline-none"
      />
      <Button
        size="sm"
        variant="secondary"
        disabled={pending}
        onClick={() => {
          if (reason.trim().length < 4) {
            setErr("Reason required");
            return;
          }
          onCancel(reason.trim());
        }}
      >
        Confirm
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(false)}>
        Close
      </Button>
      {err ? <span className="text-[11.5px] font-semibold text-danger">{err}</span> : null}
    </div>
  );
}

function SupplierCard({
  suppliers,
  supplierTotals,
  onDone,
}: {
  suppliers: PurchasesData["suppliers"];
  supplierTotals: Record<string, { count: number; cents: number }>;
  onDone: () => void;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PurchasesData["suppliers"][number] | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState("general");
  const [err, setErr] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (statusFilter === "active" && !s.active) return false;
      if (statusFilter === "inactive" && s.active) return false;
      if (q && !`${s.name} ${s.phone ?? ""} ${s.email ?? ""} ${s.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [suppliers, search, statusFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const openNew = () => {
    setEditing(null);
    setName("");
    setPhone("");
    setEmail("");
    setCategory("general");
    setErr(null);
    setOpen(true);
  };
  const openEdit = (s: PurchasesData["suppliers"][number]) => {
    setEditing(s);
    setName(s.name);
    setPhone(s.phone ?? "");
    setEmail(s.email ?? "");
    setCategory(s.category);
    setErr(null);
    setOpen(true);
  };

  const submit = () => {
    setErr(null);
    if (name.trim().length < 2) return setErr("Supplier name is required.");
    start(async () => {
      const r = await upsertSupplierAction({
        id: editing?.id,
        name: name.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        category,
      });
      if (r && "error" in r && r.error) {
        setErr(r.error);
        notifyToast({ tone: "danger", title: "Could not save supplier", body: r.error });
        return;
      }
      setOpen(false);
      notifyToast({
        tone: "ok",
        title: editing ? `Supplier updated · ${name.trim()}` : `Supplier added · ${name.trim()}`,
      });
      onDone();
    });
  };

  const toggle = (s: PurchasesData["suppliers"][number]) => {
    start(async () => {
      const r = await toggleSupplierAction({ id: s.id, active: !s.active });
      if (r && "error" in r && r.error) {
        notifyToast({ tone: "danger", title: "Could not update supplier", body: r.error });
        return;
      }
      notifyToast({
        tone: "ok",
        title: `${s.name} ${s.active ? "deactivated" : "reactivated"}`,
      });
      onDone();
    });
  };

  return (
    <Card className="min-w-0">
      <CardHead
        title="Supplier register"
        sub="Vendors every purchase order draws from"
        action={
          <Button
            variant="secondary"
            size="sm"
            className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
            onClick={openNew}
          >
            <Plus size={13} aria-hidden /> Add supplier
          </Button>
        }
      />

      {suppliers.length === 0 ? (
        <EmptyState title="No suppliers yet" body="Click Add supplier to register your first vendor." />
      ) : (
        <div className="grid gap-3">
          <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr]">
            <input
              type="search"
              aria-label="Search suppliers"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search supplier name, phone, or category…"
              className={inputCx}
            />
            <select
              aria-label="Filter suppliers by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | "active" | "inactive");
                setPage(0);
              }}
              className={inputCx}
            >
              <option value="">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="py-3 text-[13px] text-muted">No suppliers match these filters.</p>
          ) : (
            <DataTable
              columns={[
                { key: "name", title: "Supplier" },
                { key: "phone", title: "Phone" },
                { key: "category", title: "Category" },
                { key: "spend", title: "Orders", align: "right" },
                { key: "status", title: "Status" },
                { key: "actions", title: "", align: "right" },
              ]}
              rows={visible.map((s) => {
                const stat = supplierTotals[s.id];
                return {
                  name: (
                    <div>
                      <span className="font-semibold text-ink-950">{s.name}</span>
                      {s.email ? <span className="block text-[11.5px] text-muted">{s.email}</span> : null}
                    </div>
                  ),
                  phone: <span className="text-[12.5px] text-muted">{s.phone ?? "—"}</span>,
                  category: <span className="text-[12.5px] capitalize text-muted">{s.category}</span>,
                  spend: stat ? (
                    <div className="text-right">
                      <span className="block font-semibold tabular-nums text-ink-950">
                        <Money cents={stat.cents} />
                      </span>
                      <span className="block text-[11px] text-muted">
                        {stat.count} {stat.count === 1 ? "order" : "orders"}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[12px] text-muted">—</span>
                  ),
                  status: <StatusPill tone={s.active ? "ok" : "neutral"}>{s.active ? "Active" : "Off"}</StatusPill>,
                  actions: (
                    <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => openEdit(s)}
                        className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100 sm:min-h-[32px]"
                      >
                        <Pencil size={11} aria-hidden /> Edit
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => toggle(s)}
                        className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-muted hover:bg-paper-100 hover:text-ink-950 sm:min-h-[32px]"
                      >
                        {s.active ? "Deactivate" : "Reactivate"}
                      </button>
                    </div>
                  ),
                };
              })}
            />
          )}

          <TablePaginationBar
            total={filtered.length}
            page={safePage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            noun="suppliers"
          />
        </div>
      )}

      {open ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Supplier form"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-[480px] rounded-[var(--radius)] border border-border bg-surface p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <p className="text-[11.5px] font-semibold uppercase tracking-wide text-muted">
                  {editing ? "Edit supplier" : "Add supplier"}
                </p>
                <p className="font-display text-lg font-bold text-ink-950">{editing ? editing.name : "New on the book"}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close supplier modal"
                className="grid h-8 w-8 place-items-center rounded-pill border border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
              >
                <X size={15} aria-hidden />
              </button>
            </div>
            <form
              className="mt-3 grid gap-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              noValidate
            >
              <div>
                <label className={labelCx} htmlFor="sup-name">
                  Supplier name *
                </label>
                <input
                  id="sup-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Text Book Centre"
                  className={inputCx}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCx} htmlFor="sup-phone">
                    Phone
                  </label>
                  <input
                    id="sup-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="2547..."
                    className={inputCx}
                  />
                </div>
                <div>
                  <label className={labelCx} htmlFor="sup-cat">
                    Category
                  </label>
                  <select id="sup-cat" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCx}>
                    {["general", "stationery", "food", "utilities", "maintenance", "transport"].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className={labelCx} htmlFor="sup-email">
                  Email (optional)
                </label>
                <input
                  id="sup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="orders@vendor.co.ke"
                  className={inputCx}
                />
              </div>
              {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
              <div className="mt-2 flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={pending}>
                  {pending ? "Saving…" : editing ? "Save changes" : "Add supplier"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </Card>
  );
}


function PurchaseDetailDialog({
  req,
  supplier,
  canDecide,
  canPay,
  pending,
  onReverse,
  onMove,
  onClose,
}: {
  req: PurchaseRow;
  supplier: PurchasesData["suppliers"][number] | null;
  canDecide: boolean;
  canPay: boolean;
  pending: boolean;
  onReverse: (paymentId: string, reason: string) => Promise<string | null>;
  onMove: (action: "submit" | "approve" | "order" | "receive" | "pay" | "cancel", reason?: string) => void;
  onClose: () => void;
}) {
  const next = NEXT_ACTION[req.state];
  const [reversalId, setReversalId] = useState<string | null>(null);
  const [reversalReason, setReversalReason] = useState("");
  const [reversalError, setReversalError] = useState<string | null>(null);
  const [reversalPending, setReversalPending] = useState(false);

  async function submitReversal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reversalId || reversalReason.trim().length < 8) {
      setReversalError("Enter a reason with at least 8 characters.");
      return;
    }
    setReversalError(null);
    setReversalPending(true);
    try {
      const error = await onReverse(reversalId, reversalReason.trim());
      if (error) setReversalError(error);
    } catch (cause) {
      setReversalError(cause instanceof Error ? cause.message : "Could not reverse this payment.");
    } finally {
      setReversalPending(false);
    }
  }
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Purchase order ${req.ref}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[520px] rounded-[var(--radius)] border border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Local Purchase Order</span>
              <span className="rounded-pill border border-border bg-paper-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-950">
                {req.ref}
              </span>
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-ink-950">{req.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close purchase order"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-pill border border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
          >
            <X size={15} aria-hidden />
          </button>
        </div>

        <dl className="mt-3 grid gap-2 text-[13px]">
          <PoRow k="Stage" v={purchaseStateLabel(req.state)} />
          <PoRow k="Cost center" v={req.cost_center} />
          <PoRow k="Supplier" v={supplier ? `${supplier.name}${supplier.phone ? ` · ${supplier.phone}` : ""}` : req.supplier_name ?? "Not assigned"} />
          {supplier?.email ? <PoRow k="Supplier email" v={supplier.email} /> : null}
          {req.requested_by ? <PoRow k="Requested by" v={req.requested_by} /> : null}
          {req.note ? <PoRow k="Justification" v={req.note} /> : null}
          {req.decision_reason ? <PoRow k="Decision reason" v={req.decision_reason} /> : null}
        </dl>

        <div className="mt-3 grid grid-cols-2 gap-2 rounded-[12px] bg-paper-50 p-3">
          <div>
            <p className="text-[11px] font-medium text-muted">Estimated</p>
            <p className="numeral mt-1 text-[14px] font-bold text-ink-950"><Money cents={Number(req.est_cents)} /></p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-muted">Paid to date</p>
            <p className="numeral mt-1 text-[14px] font-bold text-ink-950"><Money cents={Number(req.paid_cents ?? 0)} /></p>
          </div>
          <div className="col-span-2 border-t border-border pt-2">
            <p className="text-[11px] font-medium text-muted">Estimate balance</p>
            <p className="numeral mt-1 text-[14px] font-bold text-ink-950">
              <Money cents={Math.max(0, Number(req.est_cents) - Number(req.paid_cents ?? 0))} />
              {Number(req.paid_cents ?? 0) > Number(req.est_cents) ? <span className="ml-2 text-[11px] font-medium text-warn">Above estimate</span> : null}
            </p>
          </div>
        </div>

        {req.payments?.length ? (
          <div className="mt-4">
            <p className="text-[12px] font-semibold text-ink-950">Payment history</p>
            <div className="mt-2 divide-y divide-border rounded-[12px] border border-border px-3">
              {req.payments.map((payment) => (
                <div key={payment.id} className={`flex items-start justify-between gap-3 py-2 text-[12px] ${payment.reversed_at ? "opacity-70" : ""}`}>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-950"><Money cents={Number(payment.amount_cents)} /> · {payment.method}{payment.reversed_at ? " · reversed" : ""}</p>
                    <p className="truncate text-muted">{payment.reference || "No reference"}{payment.recorded_by ? ` · ${payment.recorded_by}` : ""}{payment.note ? ` · ${payment.note}` : ""}</p>
                    {payment.variance_reason ? <p className="mt-1 text-warn">Above-estimate reason: {payment.variance_reason}</p> : null}
                    {payment.reversal_reason ? <p className="mt-1 text-danger">Reversal: {payment.reversal_reason}{payment.reversed_by ? ` · ${payment.reversed_by}` : ""}</p> : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <time className="text-right text-[11px] text-muted" dateTime={payment.created_at}>
                      {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" }).format(new Date(payment.created_at))}
                    </time>
                    {canPay && !payment.reversed_at ? (
                      <button type="button" className="text-[11px] font-semibold text-danger underline underline-offset-2" onClick={() => { setReversalId(payment.id); setReversalReason(""); setReversalError(null); }}>
                        Reverse
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {reversalId ? (
          <form onSubmit={submitReversal} className="mt-3 grid gap-2 rounded-[12px] border border-danger/30 bg-danger-bg p-3">
            <label className={labelCx}>
              Why is this payment being reversed?
              <textarea value={reversalReason} onChange={(event) => setReversalReason(event.target.value)} minLength={8} maxLength={500} rows={2} required className={`${inputCx} mt-1 h-auto py-2`} />
            </label>
            {reversalError ? <p role="alert" className="text-[12px] text-danger">{reversalError}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" disabled={reversalPending} onClick={() => setReversalId(null)}>Keep payment</Button>
              <Button type="submit" variant="secondary" disabled={reversalPending}>{reversalPending ? "Reversing…" : "Confirm reversal"}</Button>
            </div>
          </form>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex flex-wrap gap-2">
            {next && (next.action === "approve" ? canDecide : next.action === "pay" || next.action === "order" || next.action === "receive" ? canPay : true) ? (
              <Button variant="primary" size="sm" disabled={pending} onClick={() => onMove(next.action)}>
                {next.label}
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              Print LPO
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function PurchasePaymentDialog({
  req,
  onRecord,
  onClose,
}: {
  req: PurchaseRow;
  onRecord: (payment: NonNullable<Parameters<typeof movePurchaseAction>[0]["payment"]>) => Promise<string | null>;
  onClose: () => void;
}) {
  const paidToDate = Number(req.paid_cents ?? 0);
  const estimate = Number(req.est_cents);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"cash" | "bank" | "mpesa" | "cheque">("mpesa");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [varianceReason, setVarianceReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [retryKey, setRetryKey] = useState(() => newIdempotencyKey());
  const lastPayload = useRef<string | null>(null);
  const amountCents = Math.round(Number(amount.replace(/,/g, "")) * 100);
  const aboveEstimate = Number.isFinite(amountCents) && paidToDate + amountCents > estimate;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      setError("Enter a payment amount greater than zero.");
      return;
    }
    if (method !== "cash" && !reference.trim()) {
      setError("Add the bank, M-Pesa or cheque reference before recording this payment.");
      return;
    }
    if (aboveEstimate && varianceReason.trim().length < 8) {
      setError("Explain why the supplier payment exceeds the estimate (at least 8 characters).");
      return;
    }

    const requestShape = JSON.stringify({ amountCents, method, reference: reference.trim(), note: note.trim(), varianceReason: varianceReason.trim() });
    const idempotencyKey = lastPayload.current === requestShape ? retryKey : newIdempotencyKey();
    lastPayload.current = requestShape;
    setRetryKey(idempotencyKey);
    setPending(true);
    try {
      const result = await onRecord({
        amountCents,
        method,
        reference: reference.trim() || undefined,
        note: note.trim() || undefined,
        varianceReason: varianceReason.trim() || undefined,
        idempotencyKey,
      });
      if (result) setError(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not record the supplier payment.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="purchase-payment-title"
      onClick={onClose}
    >
      <form
        className="grid w-full max-w-lg gap-3 rounded-[var(--radius)] border border-border bg-surface p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
        onSubmit={submit}
      >
        <div className="border-b border-border pb-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Supplier settlement · {req.ref}</p>
          <h3 id="purchase-payment-title" className="mt-1 font-display text-lg font-bold text-ink-950">Record a payment</h3>
          <p className="mt-1 text-[12px] text-muted">{req.title} · paid so far <Money cents={paidToDate} /> · estimate <Money cents={estimate} /></p>
        </div>

        <label className={labelCx}>
          Amount paid (Ksh)
          <input
            autoFocus
            inputMode="decimal"
            required
            value={amount}
            onChange={(event) => setAmount(formatMoneyField(event.target.value))}
            placeholder="e.g. 12,500.00"
            className={`${inputCx} mt-1`}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className={labelCx}>
            Payment method
            <select value={method} onChange={(event) => setMethod(event.target.value as typeof method)} className={`${inputCx} mt-1`}>
              <option value="mpesa">M-Pesa</option>
              <option value="bank">Bank transfer</option>
              <option value="cheque">Cheque</option>
              <option value="cash">Cash</option>
            </select>
          </label>
          <label className={labelCx}>
            {method === "mpesa" ? "M-Pesa reference" : method === "bank" ? "Bank reference" : method === "cheque" ? "Cheque number" : "Reference (optional)"}
            <input
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              required={method !== "cash"}
              maxLength={120}
              className={`${inputCx} mt-1`}
            />
          </label>
        </div>

        {aboveEstimate ? (
          <label className={labelCx}>
            Why does total paid exceed the estimate?
            <textarea
              value={varianceReason}
              onChange={(event) => setVarianceReason(event.target.value)}
              required
              minLength={8}
              maxLength={500}
              rows={2}
              className={`${inputCx} mt-1 h-auto py-2`}
            />
          </label>
        ) : null}

        <label className={labelCx}>
          Note (optional)
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
            rows={2}
            className={`${inputCx} mt-1 h-auto py-2`}
          />
        </label>

        <div className="rounded-[12px] bg-paper-50 p-3 text-[12px] text-muted">
          After this payment, total paid will be <strong className="text-ink-950"><Money cents={paidToDate + (Number.isSafeInteger(amountCents) ? amountCents : 0)} /></strong>.
          {Number.isFinite(amountCents) && amountCents > 0 && paidToDate + amountCents < estimate
            ? ` Remaining estimate: Ksh ${((estimate - paidToDate - amountCents) / 100).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`
            : ""}
        </div>

        {error ? <p role="alert" className="text-[12.5px] font-medium text-danger">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="ghost" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Recording…" : "Record supplier payment"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function PoRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1.5 last:border-b-0">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right font-semibold text-ink-950">{v}</dd>
    </div>
  );
}
