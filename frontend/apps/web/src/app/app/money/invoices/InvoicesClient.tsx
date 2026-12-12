"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button, Card, CardHead, DataTable, Meter, Money, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import {
  adjustInvoiceItemAction,
  bulkCreateInvoiceItemAction,
  createInvoiceItemAction,
  getLearnerStatement,
  sendBulkFeeRemindersAction,
  sendFeeReminderAction,
  type InvoiceListRow,
  type InvoiceTermOption,
  type LearnerTermStatement,
  type StatementItemLine,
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

const FEE_PRESETS = ["Exam fee", "Uniform", "Activity / Trip", "Transport", "Boarding", "Lost book"] as const;

type BalanceFilter = "" | "owing" | "cleared" | "credit" | "unbilled";
type SortOrder = "balance_desc" | "name_asc" | "billed_desc";

export interface UnbilledLearnerRow {
  id: string;
  name: string;
  className: string;
}

export function TermSelector({
  terms,
  currentTermId,
  basePath = "/app/money/invoices",
}: {
  terms: InvoiceTermOption[];
  currentTermId: number;
  basePath?: string;
}) {
  const router = useRouter();
  return (
    <select
      aria-label="Select term"
      value={String(currentTermId)}
      onChange={(e) => {
        const nextId = e.target.value;
        router.push(`${basePath}?termId=${encodeURIComponent(nextId)}`);
      }}
      className="h-9 rounded-pill border border-border bg-surface px-3 text-[12.5px] font-semibold text-ink-950 focus:border-ink-950 focus:outline-none"
    >
      {terms.map((t) => (
        <option key={t.id} value={String(t.id)}>
          {t.label} ({t.year}){t.active ? " · Active" : ""}
        </option>
      ))}
    </select>
  );
}

export function InvoicesTable({
  rows,
  unbilledLearners = [],
  termId,
  canEditItems,
}: {
  rows: InvoiceListRow[];
  unbilledLearners?: UnbilledLearnerRow[];
  termId?: number;
  canEditItems: boolean;
}) {
  const [search, setSearch] = useState("");
  const [className, setClassName] = useState("");
  const [balanceState, setBalanceState] = useState<BalanceFilter>("");
  const [sortBy, setSortBy] = useState<SortOrder>("balance_desc");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [confirmRemind, setConfirmRemind] = useState(false);
  const [remindingBulk, startBulkReminder] = useTransition();

  const classes = useMemo(
    () =>
      [
        ...new Set([
          ...rows.map((row) => row.class_name).filter((value): value is string => Boolean(value)),
          ...unbilledLearners.map((u) => u.className).filter((value) => value && value !== "—"),
        ]),
      ].sort(),
    [rows, unbilledLearners],
  );

  const counts = useMemo(() => {
    let owing = 0;
    let cleared = 0;
    let credit = 0;
    for (const row of rows) {
      const bal = Number(row.balance_cents);
      const cred = Number(row.credit_cents);
      if (bal > 0) owing++;
      else if (cred > 0) credit++;
      else cleared++;
    }
    return { all: rows.length, owing, cleared, credit, unbilled: unbilledLearners.length };
  }, [rows, unbilledLearners.length]);

  const owingInClassCount = useMemo(
    () => rows.filter((r) => Number(r.balance_cents) > 0 && (!className || r.class_name === className)).length,
    [rows, className],
  );

  const filteredUnbilled = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unbilledLearners.filter((u) => {
      if (className && u.className !== className) return false;
      if (q && !`${u.name} ${u.className}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [unbilledLearners, search, className]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((row) => {
      const balance = Number(row.balance_cents);
      const credit = Number(row.credit_cents);
      if (className && row.class_name !== className) return false;
      if (q && !`${row.learner} ${row.class_name ?? ""}`.toLowerCase().includes(q)) return false;
      if (balanceState === "owing" && balance <= 0) return false;
      if (balanceState === "cleared" && (balance !== 0 || credit > 0)) return false;
      if (balanceState === "credit" && credit <= 0) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name_asc") return a.learner.localeCompare(b.learner);
      if (sortBy === "billed_desc") return Number(b.billed_cents) - Number(a.billed_cents);
      return Number(b.balance_cents) - Number(a.balance_cents) || a.learner.localeCompare(b.learner);
    });
  }, [rows, search, className, balanceState, sortBy]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const hasFilters = Boolean(search || className || balanceState);
  function clearFilters() {
    setSearch("");
    setClassName("");
    setBalanceState("");
    setPage(0);
  }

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
      return [
        row.learner,
        row.class_name ?? "",
        String(row.items),
        (Number(row.billed_cents) / 100).toFixed(2),
        (Number(row.paid_cents) / 100).toFixed(2),
        (balance / 100).toFixed(2),
        (credit / 100).toFixed(2),
        status,
      ];
    });
    const blob = new Blob([`\uFEFF${[header, ...body].map((line) => line.map(cell).join(",")).join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = href;
    link.download = `learner-balances-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(href);
    notifyToast({ tone: "ok", title: "Statement CSV exported", body: `${filtered.length} learner accounts exported.` });
  }

  const chips: { key: BalanceFilter; label: string; count: number }[] = [
    { key: "", label: "All", count: counts.all },
    { key: "owing", label: "Owing", count: counts.owing },
    { key: "cleared", label: "Cleared", count: counts.cleared },
    { key: "credit", label: "Credit", count: counts.credit },
    ...(counts.unbilled > 0 ? [{ key: "unbilled" as const, label: "Unbilled", count: counts.unbilled }] : []),
  ];

  const isUnbilledView = balanceState === "unbilled";
  const activeListCount = isUnbilledView ? filteredUnbilled.length : filtered.length;
  const activeSafePage = Math.min(page, Math.max(0, Math.ceil(activeListCount / pageSize) - 1));
  const visibleUnbilled = filteredUnbilled.slice(activeSafePage * pageSize, (activeSafePage + 1) * pageSize);

  function handleBulkRemind() {
    startBulkReminder(async () => {
      const res = await sendBulkFeeRemindersAction({ className: className || undefined });
      setConfirmRemind(false);
      if (!res.ok) {
        notifyToast({ tone: "danger", title: "Reminders failed", body: res.error ?? "Could not queue reminders." });
        return;
      }
      const count = res.data?.sent ?? 0;
      const scope = res.data?.className ? ` in ${res.data.className}` : "";
      notifyToast({
        tone: "ok",
        title: `Sent ${count} fee ${count === 1 ? "reminder" : "reminders"}`,
        body: `Delivered to parent dashboards & WhatsApp outbox${scope}.`,
      });
    });
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by balance status">
          {chips.map((chip) => {
            const active = balanceState === chip.key;
            return (
              <button
                key={chip.key || "all"}
                type="button"
                onClick={() => {
                  setBalanceState(chip.key);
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
        <div className="flex flex-wrap items-center gap-1.5">
          {owingInClassCount > 0 ? (
            confirmRemind ? (
              <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-paper-50 px-2.5 py-1 text-[12px]">
                <span className="font-medium text-ink-950">
                  Remind {owingInClassCount} owing{className ? ` (${className})` : ""}?
                </span>
                <Button size="sm" variant="primary" disabled={remindingBulk} onClick={handleBulkRemind}>
                  {remindingBulk ? "Sending…" : "Send"}
                </Button>
                <Button size="sm" variant="ghost" disabled={remindingBulk} onClick={() => setConfirmRemind(false)}>
                  Cancel
                </Button>
              </span>
            ) : (
              <Button variant="secondary" size="sm" className="h-8 rounded-[10px]" onClick={() => setConfirmRemind(true)}>
                Remind owing ({owingInClassCount})
              </Button>
            )
          ) : null}
          <Button variant="secondary" size="sm" className="h-8 rounded-[10px]" onClick={exportCsv} disabled={filtered.length === 0}>
            Export {filtered.length} rows
          </Button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-[1.2fr_1fr_1fr] sm:items-end">
        <label className="text-[12px] font-medium text-muted">
          Search learner
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            placeholder="Name or class…"
            className={`mt-1 ${inputCx}`}
          />
        </label>
        <label className="text-[12px] font-medium text-muted">
          Class
          <select
            value={className}
            onChange={(event) => {
              setClassName(event.target.value);
              setPage(0);
            }}
            className={`mt-1 ${inputCx}`}
          >
            <option value="">All classes</option>
            {classes.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12px] font-medium text-muted">
          Sort order
          <select
            value={sortBy}
            onChange={(event) => {
              setSortBy(event.target.value as SortOrder);
              setPage(0);
            }}
            className={`mt-1 ${inputCx}`}
          >
            <option value="balance_desc">Highest balance first</option>
            <option value="name_asc">Name (A–Z)</option>
            <option value="billed_desc">Highest billed first</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
        <p role="status">
          {isUnbilledView
            ? `Showing ${filteredUnbilled.length.toLocaleString("en-KE")} unbilled active ${filteredUnbilled.length === 1 ? "learner" : "learners"}.`
            : `Showing ${filtered.length.toLocaleString("en-KE")} of ${rows.length.toLocaleString("en-KE")} billed accounts.`}
        </p>
        {hasFilters ? (
          <Button size="sm" variant="ghost" onClick={clearFilters}>
            Clear filters
          </Button>
        ) : null}
      </div>

      {isUnbilledView ? (
        filteredUnbilled.length === 0 ? (
          <p className="py-4 text-[13px] text-muted">All active learners in this view have been billed.</p>
        ) : (
          <DataTable
            columns={[
              { key: "learner", title: "Learner" },
              { key: "status", title: "Status" },
              { key: "action", title: "", align: "right" },
            ]}
            rows={visibleUnbilled.map((u) => ({
              learner: (
                <div>
                  <span className="font-semibold text-ink-950">{u.name}</span>
                  <span className="block text-[11.5px] text-muted">{u.className} · 0 bills this term</span>
                </div>
              ),
              status: <StatusPill tone="neutral">Unbilled</StatusPill>,
              action: (
                <a
                  href="#bill-learner-form"
                  className="inline-flex h-8 items-center rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100"
                >
                  Bill {u.name.split(" ")[0]}
                </a>
              ),
            }))}
          />
        )
      ) : filtered.length === 0 ? (
        <p className="py-4 text-[13px] text-muted">No accounts match these filters.</p>
      ) : (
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
                  <span className="block text-[11.5px] text-muted">
                    {row.class_name ?? "—"} · {row.items} {row.items === 1 ? "bill" : "bills"}
                  </span>
                </div>
              ),
              billed: <Money cents={row.billed_cents} />,
              paid: <Money cents={row.paid_cents} />,
              balance:
                bal > 0 ? (
                  <StatusPill tone="warn">
                    <Money cents={row.balance_cents} />
                  </StatusPill>
                ) : cred > 0 ? (
                  <StatusPill tone="ok">
                    Credit <Money cents={row.credit_cents} />
                  </StatusPill>
                ) : (
                  <StatusPill tone="ok">Cleared</StatusPill>
                ),
              open: (
                <ViewStatementButton
                  learnerId={row.learner_id}
                  learner={row.learner}
                  termId={termId}
                  canEditItems={canEditItems}
                  preview={{
                    learner: row.learner,
                    className: row.class_name,
                    billedCents: Number(row.billed_cents),
                    paidCents: Number(row.paid_cents),
                    balanceCents: bal,
                    creditCents: cred,
                  }}
                />
              ),
            };
          })}
        />
      )}
      <TablePaginationBar
        total={activeListCount}
        page={activeSafePage}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        noun={isUnbilledView ? "unbilled learners" : "accounts"}
      />
    </div>
  );
}

export function AddItemForm({
  learners,
  classes,
}: {
  learners: { id: string; name: string; sub: string; billed?: boolean }[];
  classes: { id: number; name: string; learners: number }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mode, setMode] = useState<"learner" | "class">("learner");
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [learnerSearch, setLearnerSearch] = useState("");
  const [itemName, setItemName] = useState("");
  const [amountText, setAmountText] = useState("");

  const filteredLearners = useMemo(() => {
    const term = learnerSearch.trim().toLowerCase();
    return (term ? learners.filter((learner) => `${learner.name} ${learner.sub}`.toLowerCase().includes(term)) : learners).slice(0, 60);
  }, [learners, learnerSearch]);

  function submit(fd: FormData) {
    const name = itemName.trim();
    const amount = Number(amountText.replace(/,/g, ""));
    if (name.length < 2) return setErr("Give the invoice line a name (min 2 letters).");
    if (!Number.isFinite(amount) || amount <= 0) return setErr("Enter the amount in Ksh (numbers only).");

    if (mode === "class") {
      const classId = Number(fd.get("classId") ?? 0);
      if (!classId) return setErr("Choose the class to bill.");
      setErr(null);
      start(async () => {
        const r = await bulkCreateInvoiceItemAction({ classId, name, amountCents: Math.round(amount * 100) });
        if (!r.ok) {
          const msg = r.error ?? "Could not bill class.";
          notifyToast({ tone: "danger", title: "Could not bill class", body: msg });
          return setErr(msg);
        }
        const created = r.data?.created ?? 0;
        const skipped = r.data?.skipped ?? 0;
        const clsName = r.data?.className ?? "class";
        const summary = `Billed ${created} ${created === 1 ? "learner" : "learners"} in ${clsName}${skipped > 0 ? ` (${skipped} already billed)` : ""}.`;
        setOk(summary);
        setItemName("");
        setAmountText("");
        notifyToast({ tone: "ok", title: `Class billed · ${name}`, body: summary });
        setTimeout(() => setOk(null), 4000);
        router.refresh();
      });
      return;
    }

    const learnerId = String(fd.get("learnerId") ?? "");
    if (!learnerId) return setErr("Choose the learner this bill is for.");
    setErr(null);
    start(async () => {
      const r = await createInvoiceItemAction({ learnerId, name, amountCents: Math.round(amount * 100) });
      if (r && "error" in r) {
        const msg = r.error ?? "Could not save.";
        notifyToast({ tone: "danger", title: "Could not bill learner", body: msg });
        return setErr(msg);
      }
      const okMsg = r as { ok?: boolean; error?: string };
      if (okMsg && okMsg.ok === false) {
        const msg = okMsg.error ?? "Could not save.";
        notifyToast({ tone: "danger", title: "Could not bill learner", body: msg });
        return setErr(msg);
      }
      setOk(`“${name}” billed — the statement updates on the left.`);
      setItemName("");
      setAmountText("");
      notifyToast({ tone: "ok", title: "Learner billed", body: `“${name}” added to ledger.` });
      setTimeout(() => setOk(null), 3000);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHead title="Bill a learner or class" sub="Manual audited billing — skips duplicates automatically" />

      <div className="mb-3 grid grid-cols-2 gap-1 rounded-[10px] border border-border bg-paper-50 p-1">
        <button
          type="button"
          onClick={() => {
            setMode("learner");
            setErr(null);
          }}
          className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[12px] font-semibold transition-colors sm:min-h-[34px] ${
            mode === "learner" ? "bg-surface text-ink-950 shadow-sm" : "text-muted hover:text-ink-950"
          }`}
        >
          Single learner
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("class");
            setErr(null);
          }}
          className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[12px] font-semibold transition-colors sm:min-h-[34px] ${
            mode === "class" ? "bg-surface text-ink-950 shadow-sm" : "text-muted hover:text-ink-950"
          }`}
        >
          Whole class
        </button>
      </div>

      <form action={submit} className="grid gap-s2">
        {mode === "learner" ? (
          <div>
            <label className={labelCx} htmlFor="inv-learner">
              Learner
            </label>
            <input
              aria-label="Search learners"
              value={learnerSearch}
              onChange={(event) => setLearnerSearch(event.target.value)}
              className={`${inputCx} mb-2`}
              placeholder="Search by learner or class…"
            />
            <select id="inv-learner" name="learnerId" className={inputCx} defaultValue="">
              <option value="">Choose learner…</option>
              {filteredLearners.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} — {l.sub}
                  {l.billed === false ? " (unbilled)" : ""}
                </option>
              ))}
            </select>
            {filteredLearners.length === 60 ? (
              <p className="mt-1 text-xs text-muted">Showing first 60 matches. Type more to narrow the list.</p>
            ) : null}
          </div>
        ) : (
          <div>
            <label className={labelCx} htmlFor="inv-class">
              Class
            </label>
            <select id="inv-class" name="classId" className={inputCx} defaultValue="">
              <option value="">Choose class…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.learners} {c.learners === 1 ? "learner" : "learners"})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <span className={labelCx}>Quick item presets</span>
          <div className="flex flex-wrap gap-1.5">
            {FEE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setItemName(preset)}
                className={`rounded-pill border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  itemName === preset
                    ? "border-ink-950 bg-ink-950 text-bg"
                    : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-s2 sm:grid-cols-2">
          <div>
            <label className={labelCx} htmlFor="inv-name">
              Item name
            </label>
            <input
              id="inv-name"
              name="name"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              className={inputCx}
              placeholder="Exam fee"
              required
            />
          </div>
          <div>
            <label className={labelCx} htmlFor="inv-amount">
              Amount (Ksh)
            </label>
            <input
              id="inv-amount"
              name="amount"
              inputMode="decimal"
              value={amountText}
              onChange={(e) => setAmountText(formatMoneyField(e.target.value))}
              className={inputCx}
              placeholder="2,500"
              required
            />
          </div>
        </div>
        {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
        {ok ? <p className="text-[12.5px] font-semibold text-ok">{ok}</p> : null}
        <Button type="submit" variant="primary" size="sm" className="h-11 rounded-[12px]" disabled={pending}>
          {pending ? "Billing…" : mode === "class" ? "Bill entire class" : "Bill learner"}
        </Button>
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

type StatementPreview = {
  learner: string;
  className?: string | null;
  billedCents?: number;
  paidCents?: number;
  balanceCents?: number;
  creditCents?: number;
};

const statementCache = new Map<string, LearnerTermStatement>();
const statementInflight = new Map<string, Promise<LearnerTermStatement | { error: string }>>();

function statementCacheKey(learnerId: string, termId?: number) {
  return `${learnerId}:${termId ?? "active"}`;
}

function fetchStatementCached(
  learnerId: string,
  termId?: number,
  force = false,
): Promise<LearnerTermStatement | { error: string }> {
  const key = statementCacheKey(learnerId, termId);
  if (!force) {
    const cached = statementCache.get(key);
    if (cached) return Promise.resolve(cached);
    const inflight = statementInflight.get(key);
    if (inflight) return inflight;
  }
  const qs = new URLSearchParams({ learnerId });
  if (termId) qs.set("termId", String(termId));
  const req = fetch(`/api/statement?${qs.toString()}`)
    .then((r) => r.json())
    .then((j: LearnerTermStatement | { error: string }) => {
      if (j && !("error" in j)) statementCache.set(key, j);
      return j;
    })
    .catch(() => ({ error: "statement unavailable" }))
    .finally(() => {
      statementInflight.delete(key);
    });
  statementInflight.set(key, req);
  return req;
}

function StatementSheet({
  learnerId,
  termId,
  preview,
  onClose,
  canEditItems,
}: {
  learnerId: string;
  termId?: number;
  preview?: StatementPreview;
  onClose: () => void;
  canEditItems: boolean;
}) {
  const [data, setData] = useState<LearnerTermStatement | { error: string } | null>(
    () => statementCache.get(statementCacheKey(learnerId, termId)) ?? null,
  );
  const [editingItem, setEditingItem] = useState<StatementItemLine | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reminding, startReminder] = useTransition();

  useEffect(() => {
    let alive = true;
    fetchStatementCached(learnerId, termId).then((j) => {
      if (alive) setData(j);
    });
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      alive = false;
      document.removeEventListener("keydown", onKey);
    };
  }, [learnerId, termId, onClose]);

  function handleSendReminder() {
    startReminder(async () => {
      const res = await sendFeeReminderAction({ learnerId });
      if (!res.ok) {
        const msg = res.error ?? "Could not send reminder.";
        notifyToast({ tone: "danger", title: "Reminder failed", body: msg });
        return;
      }
      const msg = `Fee balance reminder queued for ${res.data?.learner ?? "guardian"} via WhatsApp.`;
      setNotice(msg);
      notifyToast({ tone: "ok", title: "Balance reminder queued", body: msg });
    });
  }

  const resolved = data && !("error" in data) ? data : null;
  const learnerName = resolved?.learner ?? preview?.learner ?? "Learner statement";
  const className = resolved?.class_name ?? preview?.className ?? "—";
  const billedCents = resolved?.billed_cents ?? preview?.billedCents ?? 0;
  const paidCents = resolved?.paid_cents ?? preview?.paidCents ?? 0;
  const balanceCents = resolved?.balance_cents ?? preview?.balanceCents ?? 0;
  const creditCents = resolved?.credit_cents ?? preview?.creditCents ?? 0;
  const paidPct = billedCents > 0 ? Math.min(100, Math.round((paidCents / billedCents) * 100)) : 100;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/45 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Learner statement"
      onClick={onClose}
    >
      <div
        data-statement
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] rounded-[var(--radius)] border border-border bg-surface p-5 sm:p-6"
      >
        {/* Top Schoolhouse Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
                Statement of account
              </span>
              {resolved ? (
                <span className="rounded-pill border border-border bg-paper-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-950">
                  {resolved.invoice_no}
                </span>
              ) : null}
            </div>
            <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.02em] text-ink-950 sm:text-2xl">
              {learnerName}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted">
              {className}
              {resolved ? ` · ${resolved.term} · Issued ${resolved.issued_on}` : ""}
            </p>
            {resolved ? (
              <p className="mt-1 text-[11.5px] text-muted">
                {resolved.school.name}
                {[resolved.school.contact_phone, resolved.school.contact_email].filter(Boolean).length > 0
                  ? ` · ${[resolved.school.contact_phone, resolved.school.contact_email].filter(Boolean).join(" · ")}`
                  : ""}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close statement"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-pill border border-border bg-paper-50 text-ink-950 transition-colors hover:bg-paper-100"
          >
            <X size={16} aria-hidden />
          </button>
        </div>

        {data && "error" in data ? (
          <p className="py-12 text-center text-sm font-semibold text-danger">{data.error}</p>
        ) : (
          <div className="mt-4 grid gap-4">
            {/* 3-Tile Schoolhouse KPI Strip */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div
                className={`rounded-[var(--radius-sm)] border p-3.5 ${
                  balanceCents > 0
                    ? "border-accent bg-accent text-ink-950"
                    : "border-border bg-paper-50 text-ink-950"
                }`}
              >
                <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] opacity-80">
                  Current balance
                </span>
                <span className="mt-1 block font-display text-xl font-extrabold tabular-nums">
                  <Money cents={balanceCents} />
                </span>
                <span className="mt-1 block text-[11.5px] opacity-85">
                  {creditCents > 0
                    ? `Credit of Ksh ${(creditCents / 100).toLocaleString("en-KE")} carried forward`
                    : balanceCents > 0
                      ? "Outstanding this term"
                      : "Account settled"}
                </span>
              </div>

              <div className="rounded-[var(--radius-sm)] border border-border bg-paper-50 p-3.5">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                  Total billed
                </span>
                <span className="mt-1 block font-display text-xl font-extrabold tabular-nums text-ink-950">
                  <Money cents={billedCents} />
                </span>
                <span className="mt-1 block text-[11.5px] text-muted">
                  {resolved ? `${resolved.items.length} fee ${resolved.items.length === 1 ? "line" : "lines"}` : "Loading fee lines…"}
                </span>
              </div>

              <div className="rounded-[var(--radius-sm)] border border-border bg-paper-50 p-3.5">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                  <span>Confirmed paid</span>
                  <span className="tabular-nums text-ink-950">{paidPct}%</span>
                </div>
                <span className="mt-1 block font-display text-xl font-extrabold tabular-nums text-ok">
                  <Money cents={paidCents} />
                </span>
                <Meter value={paidPct} ok={paidPct >= 80} className="mt-2" />
              </div>
            </div>

            {/* Fee Items Card */}
            <div className="rounded-[var(--radius-sm)] border border-border bg-surface p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-[12.5px] font-semibold text-ink-950">Fee items</h3>
                <span className="text-[11.5px] text-muted">Same ledger shown to parent</span>
              </div>
              {!resolved ? (
                <div className="grid gap-2 py-3">
                  <div className="h-8 animate-pulse rounded-[8px] bg-paper-100" />
                  <div className="h-8 animate-pulse rounded-[8px] bg-paper-100" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[440px] text-[13px]">
                    <thead>
                      <tr className="border-b border-border text-left text-[11px] font-semibold text-muted">
                        <th className="whitespace-nowrap py-2">Item</th>
                        <th className="whitespace-nowrap py-2 pl-3 text-right">Billed</th>
                        <th className="whitespace-nowrap py-2 pl-3 text-right">Paid</th>
                        <th className="whitespace-nowrap py-2 pl-3 text-right">Status / Balance</th>
                        {canEditItems ? <th className="whitespace-nowrap py-2 pl-3 text-right">Action</th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {resolved.items.map((it) => (
                        <tr key={it.id} className="border-b border-border/60 last:border-b-0">
                          <td className="py-2.5 pr-2 text-ink-950">
                            <span className="block font-medium">{it.name}</span>
                            {it.last_changed_at ? (
                              <span className="block text-[11px] text-muted" title={it.last_changed_at}>
                                Changed by {it.last_changed_by ?? "staff"} ·{" "}
                                {new Date(it.last_changed_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}
                              </span>
                            ) : null}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pl-3 text-right tabular-nums">
                            {it.billed_cents === 0 ? <span className="text-muted">Not billed</span> : <Money cents={it.billed_cents} />}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pl-3 text-right tabular-nums text-ok">
                            <Money cents={it.paid_cents} />
                          </td>
                          <td className="whitespace-nowrap py-2.5 pl-3 text-right tabular-nums">
                            {it.billed_cents === 0 ? (
                              <StatusPill tone="neutral">Optional</StatusPill>
                            ) : it.balance_cents > 0 ? (
                              <StatusPill tone="warn">
                                <Money cents={it.balance_cents} />
                              </StatusPill>
                            ) : (
                              <StatusPill tone="ok">Cleared</StatusPill>
                            )}
                          </td>
                          {canEditItems ? (
                            <td className="whitespace-nowrap py-2.5 pl-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setNotice(null);
                                  setEditingItem(it);
                                }}
                                className="inline-flex h-7 items-center rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100"
                              >
                                Adjust
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Payments History Card */}
            <div className="rounded-[var(--radius-sm)] border border-border bg-paper-50 p-3.5">
              <p className="mb-2 text-[12px] font-semibold text-ink-950">Payments this term</p>
              {!resolved ? (
                <div className="h-7 animate-pulse rounded-[8px] bg-paper-100" />
              ) : resolved.payments.length === 0 ? (
                <p className="text-[12.5px] text-muted">No confirmed payment recorded yet this term.</p>
              ) : (
                <ul className="grid gap-1.5">
                  {resolved.payments.map((p) => (
                    <li
                      key={p.receipt_no}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-surface px-3 py-2 text-[12.5px]"
                    >
                      <span className="flex items-center gap-2">
                        <a
                          href={`/print/receipt?receiptNo=${encodeURIComponent(p.receipt_no)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-xs font-semibold text-ink-950 underline decoration-border underline-offset-2 hover:decoration-ink-950"
                        >
                          {p.receipt_no}
                        </a>
                        <span className="text-[11.5px] text-muted">
                          {new Date(p.paid_at).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}
                        </span>
                      </span>
                      <span className="text-muted">
                        {methodLabel[p.method] ?? p.method}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </span>
                      <span className="tabular-nums font-semibold text-ink-950">
                        <Money cents={p.amount_cents} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border pt-3 print:hidden">
              <div className="flex flex-wrap gap-2">
                {balanceCents > 0 ? (
                  <>
                    <Link
                      href={`/app/money/collect?learnerId=${encodeURIComponent(learnerId)}`}
                      className="inline-flex h-9 items-center rounded-[10px] bg-ink-950 px-3.5 text-[12.5px] font-semibold text-bg transition-opacity hover:opacity-90"
                    >
                      Collect payment
                    </Link>
                    <Button variant="secondary" size="sm" disabled={reminding} onClick={handleSendReminder}>
                      {reminding ? "Queueing…" : "Send reminder"}
                    </Button>
                  </>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => window.open(`/print/statement?learnerId=${encodeURIComponent(learnerId)}`, "_blank", "noopener")}
                >
                  A4 print
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => window.open(`/api/pdf?kind=statement&learnerId=${encodeURIComponent(learnerId)}`, "_blank", "noopener")}
                >
                  Download PDF
                </Button>
                <Button size="sm" onClick={() => window.print()}>
                  Print
                </Button>
                <Button variant="ghost" size="sm" onClick={onClose}>
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
        {notice ? (
          <p className="mt-3 text-sm font-semibold text-ok" role="status">
            {notice}
          </p>
        ) : null}
      </div>
      {editingItem ? (
        <AdjustInvoiceItemDialog
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSaved={async (message) => {
            setEditingItem(null);
            setNotice(message);
            notifyToast({ tone: "ok", title: "Invoice item updated", body: message });
            const refreshed = await getLearnerStatement(learnerId, termId);
            if (!("error" in refreshed)) statementCache.set(statementCacheKey(learnerId, termId), refreshed);
            setData(refreshed);
          }}
        />
      ) : null}
    </div>
  );
}

export function ViewStatementButton({
  learnerId,
  learner,
  termId,
  canEditItems = false,
  preview,
}: {
  learnerId: string;
  learner: string;
  termId?: number;
  canEditItems?: boolean;
  preview?: StatementPreview;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onMouseEnter={() => {
          void fetchStatementCached(learnerId, termId);
        }}
        onFocus={() => {
          void fetchStatementCached(learnerId, termId);
        }}
        onClick={() => setOpen(true)}
        className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 transition-colors hover:bg-paper-100"
      >
        {`Statement · ${learner.split(" ")[0]}`}
      </button>
      {open ? (
        <StatementSheet
          learnerId={learnerId}
          termId={termId}
          preview={preview}
          canEditItems={canEditItems}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

function AdjustInvoiceItemDialog({
  item,
  onClose,
  onSaved,
}: {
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
    onSaved(
      amountNumber === 0
        ? `${name} was waived. The change and reason are in the audit trail.`
        : `${name} was updated. The change and reason are in the audit trail.`,
    );
  }

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-ink-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="adjust-fee-title"
    >
      <form className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5" onSubmit={submit}>
        <h3 id="adjust-fee-title" className="font-display text-lg font-bold text-ink-950">
          Adjust billed item
        </h3>
        <p className="mt-1 text-[12.5px] text-muted">Only unpaid items in the current term can change. Set the amount to zero to waive it.</p>
        <label htmlFor="adjust-fee-name" className={`mt-3 ${labelCx}`}>
          Item name
        </label>
        <input
          id="adjust-fee-name"
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={inputCx}
        />
        <label htmlFor="adjust-fee-amount" className={`mt-3 ${labelCx}`}>
          Amount (Ksh)
        </label>
        <input
          id="adjust-fee-amount"
          required
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(formatMoneyField(event.target.value))}
          className={inputCx}
        />
        <label htmlFor="adjust-fee-reason" className={`mt-3 ${labelCx}`}>
          Reason for change
        </label>
        <textarea
          id="adjust-fee-reason"
          required
          minLength={8}
          maxLength={300}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="w-full min-h-24 rounded-[10px] border border-border bg-surface p-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none"
          placeholder="Why is the amount or item being changed?"
        />
        {error ? (
          <p className="mt-2 text-[12.5px] font-semibold text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" type="button" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" className="h-10 rounded-[12px]" type="submit" disabled={saving || reason.trim().length < 8}>
            {saving ? "Saving…" : "Save audited change"}
          </Button>
        </div>
      </form>
    </div>
  );
}
