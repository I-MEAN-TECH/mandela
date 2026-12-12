"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardHead, DataTable, Money, StatusPill } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";
import { adjustInvoiceItemAction, createInvoiceItemAction, getLearnerStatement, type InvoiceListRow, type LearnerTermStatement, type StatementItemLine } from "@/lib/api";

const inputCx =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";
const labelCx = "mb-1 block text-[12px] font-medium text-muted";

function formatMoneyField(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  const formattedWhole = whole ? Number(whole).toLocaleString("en-KE") : "";
  return rest.length > 0 ? `${formattedWhole}.${rest.join("").slice(0, 2)}` : formattedWhole;
}

const INVOICE_PAGE_SIZE = 50;

export function InvoicesTable({ rows, canEditItems }: { rows: InvoiceListRow[]; canEditItems: boolean }) {
  const [className, setClassName] = useState("");
  const [balanceState, setBalanceState] = useState("");
  const [page, setPage] = useState(0);
  const classes = useMemo(() => [...new Set(rows.map((row) => row.class_name).filter((value): value is string => Boolean(value)))].sort(), [rows]);
  const filtered = useMemo(() => rows.filter((row) => {
    const balance = Number(row.balance_cents);
    if (className && row.class_name !== className) return false;
    if (balanceState === "owing" && balance <= 0) return false;
    if (balanceState === "cleared" && (balance !== 0 || Number(row.credit_cents) > 0)) return false;
    if (balanceState === "credit" && Number(row.credit_cents) <= 0) return false;
    return true;
  }), [rows, className, balanceState]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / INVOICE_PAGE_SIZE));
  const visible = filtered.slice(page * INVOICE_PAGE_SIZE, (page + 1) * INVOICE_PAGE_SIZE);

  function exportCsv() {
    const cell = (value: string) => {
      const safe = /^[=+@-]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const header = ["Learner", "Class", "Bills", "Billed (Ksh)", "Paid (Ksh)", "Balance (Ksh)", "Credit (Ksh)", "Account status"];
    const body = filtered.map((row) => {
      const balance = Number(row.balance_cents);
      const credit = Number(row.credit_cents);
      const status = balance > 0 ? "Owing" : credit > 0 ? "Credit" : "Cleared";
      return [row.learner, row.class_name ?? "", String(row.items), (Number(row.billed_cents) / 100).toFixed(2), (Number(row.paid_cents) / 100).toFixed(2), (balance / 100).toFixed(2), (credit / 100).toFixed(2), status];
    });
    const blob = new Blob([`\uFEFF${[header, ...body].map((line) => line.map(cell).join(",")).join("\r\n")}`], { type: "text/csv;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = href;
    link.download = `learner-balances-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(href);
    notifyToast({ tone: "ok", title: "Statement CSV exported", body: `${filtered.length} learner accounts exported.` });
  }

  return (
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-[12px] font-medium text-muted">Class
          <select value={className} onChange={(event) => { setClassName(event.target.value); setPage(0); }} className={`mt-1 ${inputCx}`}>
            <option value="">All classes</option>{classes.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="text-[12px] font-medium text-muted">Account balance
          <select value={balanceState} onChange={(event) => { setBalanceState(event.target.value); setPage(0); }} className={`mt-1 ${inputCx}`}>
            <option value="">All accounts</option><option value="owing">Owing</option><option value="cleared">Cleared</option><option value="credit">Credit</option>
          </select>
        </label>
        <Button variant="secondary" size="sm" className="h-10 rounded-[10px]" onClick={exportCsv} disabled={filtered.length === 0}>Export {filtered.length} rows</Button>
      </div>
      <p className="text-[12px] text-muted" role="status">{filtered.length} accounts · outstanding balances first.</p>
      {filtered.length === 0 ? <p className="py-4 text-[13px] text-muted">No accounts match these filters.</p> : (
        <DataTable
          columns={[
            { key: "learner", title: "Learner" },
            { key: "billed", title: "Billed", align: "right" },
            { key: "paid", title: "Paid", align: "right" },
            { key: "balance", title: "Status" },
            { key: "open", title: "", align: "right" },
          ]}
          rows={visible.map((row) => {
            const bal = Number(row.balance_cents);
            const cred = Number(row.credit_cents);
            return {
              learner: (
                <div>
                  <span className="font-semibold text-ink-950">{row.learner}</span>
                  <span className="block text-[11.5px] text-muted">{row.class_name ?? "—"} · {row.items} {row.items === 1 ? "bill" : "bills"}</span>
                </div>
              ),
              billed: <Money cents={row.billed_cents} />,
              paid: <Money cents={row.paid_cents} />,
              balance: bal > 0
                ? <StatusPill tone="warn"><Money cents={row.balance_cents} /></StatusPill>
                : cred > 0
                  ? <StatusPill tone="ok">Credit <Money cents={row.credit_cents} /></StatusPill>
                  : <StatusPill tone="ok">Cleared</StatusPill>,
              open: <ViewStatementButton learnerId={row.learner_id} learner={row.learner} canEditItems={canEditItems} />,
            };
          })}
        />
      )}
      {filtered.length > INVOICE_PAGE_SIZE ? <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>{page * INVOICE_PAGE_SIZE + 1}–{Math.min((page + 1) * INVOICE_PAGE_SIZE, filtered.length)} of {filtered.length}</span>
        <span className="flex gap-2"><Button size="sm" variant="ghost" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</Button><Button size="sm" variant="ghost" disabled={page >= pageCount - 1} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}>Next</Button></span>
      </div> : null}
    </div>
  );
}

export function AddItemForm({ learners }: { learners: { id: string; name: string; sub: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [learnerSearch, setLearnerSearch] = useState("");
  const filteredLearners = useMemo(() => {
    const term = learnerSearch.trim().toLowerCase();
    return (term ? learners.filter((learner) => `${learner.name} ${learner.sub}`.toLowerCase().includes(term)) : learners).slice(0, 60);
  }, [learners, learnerSearch]);

  function submit(fd: FormData) {
    const learnerId = String(fd.get("learnerId") ?? "");
    const name = String(fd.get("name") ?? "").trim();
    const amount = Number(String(fd.get("amount") ?? "").replace(/,/g, ""));
    if (!learnerId) return setErr("Choose the learner this bill is for.");
    if (name.length < 2) return setErr("Give the invoice line a name (min 2 letters).");
    if (!Number.isFinite(amount) || amount <= 0) return setErr("Enter the amount in Ksh (numbers only).");
    setErr(null);
    start(async () => {
      const r = await createInvoiceItemAction({ learnerId, name, amountCents: Math.round(amount * 100) });
      if (r && "error" in r) {
        const msg = r.error ?? "Could not save.";
        notifyToast({ tone: "danger", title: "Could not bill learner", body: msg });
        return setErr(msg);
      }
      const okMsg = (r as { ok?: boolean; error?: string });
      if (okMsg && okMsg.ok === false) {
        const msg = okMsg.error ?? "Could not save.";
        notifyToast({ tone: "danger", title: "Could not bill learner", body: msg });
        return setErr(msg);
      }
      setOk(`“${name}” billed — the statement updates below.`);
      notifyToast({ tone: "ok", title: "Learner billed", body: `“${name}” added to ledger.` });
      setTimeout(() => setOk(null), 3000);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHead title="Bill a learner" sub="You key the line — one audit row, no auto-generation" />
      <form action={submit} className="grid gap-s2">
        <div>
          <label className={labelCx} htmlFor="inv-learner">Learner</label>
          <input aria-label="Search learners" value={learnerSearch} onChange={(event) => setLearnerSearch(event.target.value)} className={`${inputCx} mb-2`} placeholder="Search by learner or class…" />
          <select id="inv-learner" name="learnerId" className={inputCx} defaultValue="">
            <option value="">Choose learner…</option>
            {filteredLearners.map((l) => (
              <option key={l.id} value={l.id}>{l.name} — {l.sub}</option>
            ))}
          </select>
          {filteredLearners.length === 60 ? <p className="mt-1 text-xs text-muted">Showing first 60 matches. Type more to narrow the list.</p> : null}
        </div>
        <div className="grid gap-s2 sm:grid-cols-2">
          <div>
            <label className={labelCx} htmlFor="inv-name">Item name</label>
            <input id="inv-name" name="name" className={inputCx} placeholder="Exam fee" required />
          </div>
          <div>
            <label className={labelCx} htmlFor="inv-amount">Amount (Ksh)</label>
            <input
              id="inv-amount"
              name="amount"
              inputMode="decimal"
              onInput={(e) => { e.currentTarget.value = formatMoneyField(e.currentTarget.value); }}
              className={inputCx}
              placeholder="2,500"
              required
            />
          </div>
        </div>
        {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
        {ok ? <p className="text-[12.5px] font-semibold text-ok">{ok}</p> : null}
        <Button type="submit" variant="primary" size="sm" className="h-11 rounded-[12px]" disabled={pending}>{pending ? "Billing…" : "Bill learner"}</Button>
      </form>
    </Card>
  );
}

const methodLabel: Record<string, string> = {
  mpesa: "M-Pesa",
  cash: "Cash",
  bank: "Bank",
  cheque: "Cheque",
};

function StatementSheet({ learnerId, onClose, canEditItems }: { learnerId: string; onClose: () => void; canEditItems: boolean }) {
  const [data, setData] = useState<LearnerTermStatement | { error: string } | null>(null);
  const [editingItem, setEditingItem] = useState<StatementItemLine | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`/api/statement?learnerId=${encodeURIComponent(learnerId)}`)
      .then((r) => r.json())
      .then((j: LearnerTermStatement | { error: string }) => {
        if (alive) setData(j);
      })
      .catch(() => {
        if (alive) setData({ error: "statement unavailable" });
      });
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      document.removeEventListener("keydown", onKey);
    };
  }, [learnerId, onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4" role="dialog" aria-modal="true" aria-label="Learner statement">
      <div data-statement className="w-full max-w-[720px] rounded-[var(--radius)] border border-border bg-surface p-6 sm:p-8">
        {data === null ? (
          <p className="py-16 text-center text-sm text-ink-500">Loading statement…</p>
        ) : "error" in data ? (
          <p className="py-16 text-center text-sm font-semibold text-danger">{data.error}</p>
        ) : (
          <div className="grid gap-s3">
            {/* Letterhead — everything from school_settings (no hardcoding) */}
            <div className="border-b border-paper-200 pb-4">
              <p className="font-display text-lg font-bold leading-snug text-ink-950">{data.school.name}</p>
              <p className="text-xs leading-relaxed text-ink-500">
                {[data.school.contact_address, data.school.contact_phone, data.school.contact_email]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">Statement of account</p>
                <p className="font-display text-xl font-bold text-ink-950">{data.learner}</p>
                <p className="text-xs text-ink-500">{data.class_name ?? "—"} · {data.term}</p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-ink-500">Invoice no</p>
                <p className="font-mono text-sm font-semibold text-ink-950">{data.invoice_no}</p>
                <p className="text-[11px] text-ink-500">Issued {data.issued_on}</p>
              </div>
            </div>

            {/* min-w + nowrap: on narrow screens the sheet scrolls the table
                instead of letting right-aligned money columns collide. */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[430px] text-sm">
                <thead>
                  <tr className="border-b border-paper-200 text-left text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                    <th className="whitespace-nowrap py-2">Item</th>
                    <th className="whitespace-nowrap py-2 pl-4 text-right">Billed</th>
                    <th className="whitespace-nowrap py-2 pl-4 text-right">Paid</th>
                    <th className="whitespace-nowrap py-2 pl-4 text-right">Balance</th>
                    {canEditItems ? <th className="whitespace-nowrap py-2 pl-4 text-right">Action</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((it) => (
                    <tr key={it.id} className="border-b border-paper-100">
                      <td className="py-2 pr-2 text-ink-900">
                        <span className="block">{it.name}</span>
                        {it.last_changed_at ? (
                          <span className="block text-[10.5px] text-muted" title={it.last_changed_at}>
                            Changed by {it.last_changed_by ?? "staff"} · {new Date(it.last_changed_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap py-2 pl-4 text-right tabular-nums">{it.billed_cents === 0 ? <span className="text-ink-500">Not billed</span> : <Money cents={it.billed_cents} />}</td>
                      <td className="whitespace-nowrap py-2 pl-4 text-right tabular-nums text-ok"><Money cents={it.paid_cents} /></td>
                      <td className="whitespace-nowrap py-2 pl-4 text-right tabular-nums text-ink-900">
                        {it.balance_cents > 0 ? <Money cents={it.balance_cents} /> : <span className="text-ok">cleared</span>}
                      </td>
                      {canEditItems ? <td className="whitespace-nowrap py-2 pl-4 text-right"><Button size="sm" variant="ghost" onClick={() => { setNotice(null); setEditingItem(it); }}>Adjust</Button></td> : null}
                    </tr>
                  ))}
                </tbody>
              <tfoot>
                <tr>
                  <td className="py-2 font-semibold text-ink-950">Total</td>
                  <td className="whitespace-nowrap py-2 pl-4 text-right font-semibold tabular-nums"><Money cents={data.billed_cents} /></td>
                  <td className="whitespace-nowrap py-2 pl-4 text-right font-semibold tabular-nums text-ok"><Money cents={data.paid_cents} /></td>
                  <td className="whitespace-nowrap py-2 pl-4 text-right font-semibold tabular-nums text-ink-950"><Money cents={data.balance_cents} /></td>
                  {canEditItems ? <td /> : null}
                </tr>
              </tfoot>
              </table>
            </div>

            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-500">Payments this term</p>
              {data.payments.length === 0 ? (
                <p className="text-sm text-ink-500">No payment recorded yet.</p>
              ) : (
                <ul className="grid gap-1">
                  {data.payments.map((p) => (
                    <li key={p.receipt_no} className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                      <span className="font-mono text-xs text-ink-500">{p.receipt_no}</span>
                      <span className="text-ink-700">{methodLabel[p.method] ?? p.method}{p.reference ? ` · ${p.reference}` : ""}</span>
                      <span className="tabular-nums font-semibold text-ink-950"><Money cents={p.amount_cents} /></span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-[14px] bg-paper-50 px-4 py-3">
              <p className="text-xs text-ink-500">Current term balance</p>
              <p className="font-display text-2xl font-bold tabular-nums text-ink-950">
                <Money cents={data.balance_cents} />
              </p>
              {data.credit_cents > 0 ? (
                <p className="mt-1 text-xs font-semibold text-ok">
                  Overpayment of <Money cents={data.credit_cents} /> — shown honestly, carried for next term.
                </p>
              ) : null}
            </div>

            {/* Footer: caption wraps in its own block on narrow widths instead
                of being crushed to a column by the three buttons. */}
            <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-[36ch] text-xs leading-relaxed text-ink-500">This is the same figure the parent sees — one ledger, no arguments.</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" onClick={onClose}>Close</Button>
                <Button
                  variant="secondary"
                  onClick={() => window.open(`/print/statement?learnerId=${encodeURIComponent(learnerId)}`, "_blank", "noopener")}
                >
                  A4 print page
                </Button>
                {/* C13 — server-rendered PDF bytes: same ledger, emailed/archivable. */}
                <Button
                  variant="secondary"
                  onClick={() => window.open(`/api/pdf?kind=statement&learnerId=${encodeURIComponent(learnerId)}`, "_blank", "noopener")}
                >
                  Download PDF
                </Button>
                <Button onClick={() => window.print()}>Print / PDF</Button>
              </div>
            </div>
          </div>
        )}
        {notice ? <p className="mt-3 text-sm font-semibold text-ok" role="status">{notice}</p> : null}
      </div>
      {editingItem ? (
        <AdjustInvoiceItemDialog
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSaved={async (message) => {
            setEditingItem(null);
            setNotice(message);
            notifyToast({ tone: "ok", title: "Invoice item updated", body: message });
            const refreshed = await getLearnerStatement(learnerId);
            setData(refreshed);
          }}
        />
      ) : null}
    </div>
  );
}

export function ViewStatementButton({ learnerId, learner, canEditItems = false }: { learnerId: string; learner: string; canEditItems?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 transition-colors hover:bg-paper-100"
      >
        {`Statement · ${learner.split(" ")[0]}`}
      </button>
      {open ? <StatementSheet learnerId={learnerId} canEditItems={canEditItems} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function AdjustInvoiceItemDialog({ item, onClose, onSaved }: {
  item: StatementItemLine;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(item.name);
  const [amount, setAmount] = useState(formatMoneyField(String(item.billed_cents / 100)));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountNumber = Number(amount.replace(/,/g, ""));
    if (!Number.isFinite(amountNumber) || amountNumber < 0) return setError("Enter a Ksh amount of zero or more.");
    setSaving(true);
    setError("");
    const result = await adjustInvoiceItemAction({
      feeItemId: item.id,
      name,
      amountCents: Math.round(amountNumber * 100),
      reason,
    });
    setSaving(false);
    if (!result.ok) {
      const msg = result.error ?? "This fee item could not be adjusted.";
      notifyToast({ tone: "danger", title: "Could not adjust item", body: msg });
      setError(msg);
      return;
    }
    onSaved(amountNumber === 0 ? `${name} was waived. The change and reason are in the audit trail.` : `${name} was updated. The change and reason are in the audit trail.`);
  }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="adjust-fee-title">
      <form className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5" onSubmit={submit}>
        <h3 id="adjust-fee-title" className="font-display text-lg font-bold text-ink-950">Adjust billed item</h3>
        <p className="mt-1 text-[12.5px] text-muted">Only unpaid items in the current term can change. Set the amount to zero to waive it.</p>
        <label htmlFor="adjust-fee-name" className={`mt-3 ${labelCx}`}>Item name</label>
        <input id="adjust-fee-name" required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className={inputCx} />
        <label htmlFor="adjust-fee-amount" className={`mt-3 ${labelCx}`}>Amount (Ksh)</label>
        <input id="adjust-fee-amount" required inputMode="decimal" value={amount} onChange={(event) => setAmount(formatMoneyField(event.target.value))} className={inputCx} />
        <label htmlFor="adjust-fee-reason" className={`mt-3 ${labelCx}`}>Reason for change</label>
        <textarea id="adjust-fee-reason" required minLength={8} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} className="w-full min-h-24 rounded-[10px] border border-border bg-surface p-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none" placeholder="Why is the amount or item being changed?" />
        {error ? <p className="mt-2 text-[12.5px] font-semibold text-danger" role="alert">{error}</p> : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" type="button" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button variant="primary" size="sm" className="h-10 rounded-[12px]" type="submit" disabled={saving || reason.trim().length < 8}>{saving ? "Saving…" : "Save audited change"}</Button>
        </div>
      </form>
    </div>
  );
}
