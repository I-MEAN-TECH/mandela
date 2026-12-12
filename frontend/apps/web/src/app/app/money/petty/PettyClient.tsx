"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button, Card, CardHead, DataTable, EmptyState, Meter, Money, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { decidePettyAction, recordPettyAction, upsertBudgetAction, type PettyData } from "@/lib/api";

const inputCx =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";
const labelCx = "mb-1 block text-[12px] font-medium text-muted";

function formatMoneyField(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  const formattedWhole = whole ? Number(whole).toLocaleString("en-KE") : "";
  return rest.length > 0 ? `${formattedWhole}.${rest.join("").slice(0, 2)}` : formattedWhole;
}

export function PettyClient({
  data,
  canDecide,
  canRecord,
}: {
  data: PettyData;
  canDecide: boolean;
  canRecord: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [dirFilter, setDirFilter] = useState<"" | "spend" | "topup">("");
  const [centerFilter, setCenterFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const counts = useMemo(() => {
    let spend = 0;
    let topup = 0;
    for (const r of data.recent) {
      if (r.direction === "topup") topup++;
      else spend++;
    }
    return { all: data.recent.length, spend, topup };
  }, [data.recent]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.recent.filter((t) => {
      const day = t.spent_on.slice(0, 10);
      if (dirFilter && t.direction !== dirFilter) return false;
      if (centerFilter && t.cost_center !== centerFilter) return false;
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      if (q) {
        const hay = `${t.description ?? ""} ${t.cost_center} ${t.raised_by ?? ""} ${t.spent_on}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.recent, search, dirFilter, centerFilter, dateFrom, dateTo]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const hasFilters = Boolean(search || dirFilter || centerFilter || dateFrom || dateTo);

  function exportLedgerCsv() {
    const cell = (value: string) => {
      const safe = /^[=+@-]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const header = ["Date", "Direction", "Cost Center", "Description", "Raised By", "Amount (Ksh)", "Status"];
    const body = filtered.map((t) => [
      t.spent_on,
      t.direction,
      t.cost_center,
      t.description ?? "",
      t.raised_by ?? "",
      ((t.direction === "topup" ? 1 : -1) * (Number(t.amount_cents) / 100)).toFixed(2),
      t.state,
    ]);
    const blob = new Blob([`\uFEFF${[header, ...body].map((line) => line.map(cell).join(",")).join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `petty-cash-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(href);
    notifyToast({ tone: "ok", title: "Petty cash CSV exported", body: `${filtered.length} entries exported.` });
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)]">
      {/* Left: Approvals queue + Settled ledger */}
      <div className="flex min-w-0 flex-col gap-3.5">
        {data.pending.length > 0 ? (
          <Card className="min-w-0">
            <CardHead
              title={`Awaiting decision (${data.pending.length})`}
              sub={canDecide ? "Spends above threshold — approve or reject with a reason" : "Leaders decide these"}
            />
            <div className="grid gap-2.5">
              {data.pending.map((t) => (
                <PendingRow
                  key={t.id}
                  row={t}
                  canDecide={canDecide}
                  onDone={() => {
                    router.refresh();
                  }}
                />
              ))}
            </div>
          </Card>
        ) : null}

        <Card className="min-w-0">
          <CardHead
            title="Till ledger"
            sub="Settled and rejected till movements with cost center and staff attribution"
            action={
              <Button
                variant="secondary"
                size="sm"
                className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
                onClick={exportLedgerCsv}
                disabled={filtered.length === 0}
              >
                Export {filtered.length} rows
              </Button>
            }
          />

          {data.recent.length === 0 ? (
            <EmptyState
              title="No till entries yet"
              body="Record a float top-up or spend on the right to start the petty cash ledger."
            />
          ) : (
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by direction">
                  {(
                    [
                      { key: "", label: "All", count: counts.all },
                      { key: "spend", label: "Spends", count: counts.spend },
                      { key: "topup", label: "Top-ups", count: counts.topup },
                    ] as const
                  ).map((chip) => {
                    const active = dirFilter === chip.key;
                    return (
                      <button
                        key={chip.key || "all"}
                        type="button"
                        onClick={() => {
                          setDirFilter(chip.key);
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
                      setDirFilter("");
                      setCenterFilter("");
                      setDateFrom("");
                      setDateTo("");
                      setPage(0);
                    }}
                  >
                    Clear filters
                  </Button>
                ) : null}
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_auto_auto]">
                <input
                  type="search"
                  aria-label="Search petty cash ledger"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search description, staff, or date…"
                  className={inputCx}
                />
                <select
                  aria-label="Filter by cost center"
                  value={centerFilter}
                  onChange={(e) => {
                    setCenterFilter(e.target.value);
                    setPage(0);
                  }}
                  className={inputCx}
                >
                  <option value="">All cost centers</option>
                  {data.centers.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  aria-label="From date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(0);
                  }}
                  className={inputCx}
                />
                <input
                  type="date"
                  aria-label="To date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(0);
                  }}
                  className={inputCx}
                />
              </div>

              {filtered.length === 0 ? (
                <p className="py-4 text-[13px] text-muted">No till entries match these filters.</p>
              ) : (
                <DataTable
                  columns={[
                    { key: "desc", title: "Description" },
                    { key: "center", title: "Cost center" },
                    { key: "amount", title: "Amount", align: "right" },
                    { key: "status", title: "Status" },
                  ]}
                  rows={visible.map((t) => ({
                    desc: (
                      <div>
                        <span className="font-semibold text-ink-950">{t.description || "(no description)"}</span>
                        <span className="block text-[11.5px] text-muted">
                          {t.spent_on}
                          {t.raised_by ? ` · ${t.raised_by}` : ""}
                        </span>
                      </div>
                    ),
                    center: (
                      <span className="rounded-pill border border-border bg-paper-50 px-2.5 py-0.5 text-[11.5px] font-medium text-ink-950">
                        {t.cost_center}
                      </span>
                    ),
                    amount: (
                      <span className={`font-semibold tabular-nums ${t.direction === "topup" ? "text-ok" : "text-ink-950"}`}>
                        {t.direction === "topup" ? "+" : "−"}
                        <Money cents={Number(t.amount_cents)} />
                      </span>
                    ),
                    status: (
                      <StatusPill tone={t.state === "rejected" ? "danger" : "ok"}>
                        {t.state === "rejected" ? "Rejected" : "Settled"}
                      </StatusPill>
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
                noun="entries"
              />
            </div>
          )}
        </Card>
      </div>

      {/* Right: Record movement + Term budgets */}
      <div className="flex min-w-0 flex-col gap-3.5 self-start">
        {canRecord ? (
          <div id="petty-record-form" className="scroll-mt-6">
            <RecordForm
              centers={data.centers}
              onDone={() => {
                router.refresh();
              }}
            />
          </div>
        ) : null}

        <BudgetCard
          budgets={data.budgets}
          centers={data.centers}
          canEdit={canDecide}
          onDone={() => {
            router.refresh();
          }}
        />
      </div>
    </div>
  );
}

function RecordForm({ centers, onDone }: { centers: string[]; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [direction, setDirection] = useState<"topup" | "spend">("spend");
  const [shillings, setShillings] = useState("");
  const [costCenter, setCostCenter] = useState(centers[0] ?? "general");
  const [customCenter, setCustomCenter] = useState("");
  const [description, setDescription] = useState("");
  const [spentOn, setSpentOn] = useState(() => new Date().toISOString().slice(0, 10));

  const submit = () => {
    setErr(null);
    const n = Number(shillings.replace(/,/g, ""));
    const finalCenter = costCenter === "__custom__" ? customCenter.trim().toLowerCase() : costCenter;
    if (!Number.isFinite(n) || n <= 0) return setErr("Enter an amount in shillings.");
    if (!finalCenter) return setErr("Enter a cost center name.");
    if (description.trim().length < 3) return setErr("What was the money for? (3+ letters)");
    start(async () => {
      const r = await recordPettyAction({
        direction,
        amountCents: Math.round(n * 100),
        costCenter: finalCenter,
        description: description.trim(),
        spentOn: spentOn || undefined,
      });
      if (r && "error" in r && r.error) {
        setErr(r.error);
        notifyToast({ tone: "danger", title: "Could not record entry", body: r.error });
        return;
      }
      setShillings("");
      setDescription("");
      setCustomCenter("");
      const needs = r && "needsApproval" in r && r.needsApproval;
      notifyToast({
        tone: needs ? "warn" : "ok",
        title: needs ? "Queued for leader approval" : direction === "topup" ? "Float topped up" : "Spend recorded",
        body: needs
          ? `Ksh ${n.toLocaleString("en-KE")} exceeds threshold and awaits approval.`
          : `Ksh ${n.toLocaleString("en-KE")} added to ${finalCenter}.`,
      });
      onDone();
    });
  };

  return (
    <Card>
      <CardHead
        title={direction === "spend" ? "Record a spend" : "Top up the float"}
        sub={
          direction === "spend"
            ? "Above Ksh 200 waits for a leader — below lands straight on the ledger"
            : "Cash into petty till — lands straight on the ledger"
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-1 rounded-[10px] border border-border bg-paper-50 p-1">
        {(
          [
            ["spend", "Spend (out)"],
            ["topup", "Top-up (in)"],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            onClick={() => {
              setDirection(v);
              setErr(null);
            }}
            className={`min-h-[40px] whitespace-nowrap rounded-[8px] px-2.5 py-1.5 text-[12px] font-semibold transition-colors sm:min-h-[34px] ${
              direction === v ? "bg-surface text-ink-950 shadow-sm" : "text-muted hover:text-ink-950"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <form
        className="grid gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCx} htmlFor="pc-amt">
              Amount (Ksh) *
            </label>
            <input
              id="pc-amt"
              inputMode="decimal"
              value={shillings}
              onChange={(e) => setShillings(formatMoneyField(e.target.value))}
              placeholder="1,500"
              className={inputCx}
            />
          </div>
          <div>
            <label className={labelCx} htmlFor="pc-date">
              Date
            </label>
            <input
              id="pc-date"
              type="date"
              value={spentOn}
              onChange={(e) => setSpentOn(e.target.value)}
              className={inputCx}
            />
          </div>
        </div>
        <div>
          <label className={labelCx} htmlFor="pc-cc">
            Cost center
          </label>
          <select id="pc-cc" value={costCenter} onChange={(e) => setCostCenter(e.target.value)} className={inputCx}>
            {centers.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__custom__">+ New cost center…</option>
          </select>
          {costCenter === "__custom__" ? (
            <input
              aria-label="New cost center name"
              value={customCenter}
              onChange={(e) => setCustomCenter(e.target.value)}
              placeholder="e.g. science-lab"
              className={`mt-2 ${inputCx}`}
            />
          ) : null}
        </div>
        <div>
          <label className={labelCx} htmlFor="pc-why">
            What for *
          </label>
          <input
            id="pc-why"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Fresh milk, 10 litres"
            className={inputCx}
          />
        </div>
        {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
        <Button type="submit" variant="primary" size="sm" className="h-10 rounded-[12px]" disabled={pending}>
          {pending ? "Recording…" : direction === "spend" ? "Record spend" : "Record top-up"}
        </Button>
      </form>
    </Card>
  );
}

function PendingRow({
  row,
  canDecide,
  onDone,
}: {
  row: PettyData["pending"][number];
  canDecide: boolean;
  onDone: () => void;
}) {
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const [askReason, setAskReason] = useState<null | "approve" | "reject">(null);
  const [err, setErr] = useState<string | null>(null);

  const decide = (approve: boolean) => {
    setErr(null);
    if (reason.trim().length < 4) return setErr("A reason is mandatory (min 4 characters).");
    start(async () => {
      const r = await decidePettyAction({ id: row.id, approve, reason: reason.trim() });
      if (r && "error" in r && r.error) {
        setErr(r.error);
        notifyToast({ tone: "danger", title: "Decision failed", body: r.error });
        return;
      }
      notifyToast({
        tone: approve ? "ok" : "warn",
        title: approve ? "Spend approved" : "Spend rejected",
        body: `${row.description ?? row.cost_center} — recorded in audit trail.`,
      });
      onDone();
    });
  };

  return (
    <div className="rounded-[12px] border border-border bg-paper-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-ink-950">{row.description || "(no description)"}</p>
          <p className="text-[12px] text-muted">
            {row.spent_on} · {row.cost_center}
            {row.raised_by ? ` · ${row.raised_by}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold tabular-nums text-ink-950">
            <Money cents={Number(row.amount_cents)} />
          </span>
          {canDecide ? (
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={pending}
                onClick={() => setAskReason("approve")}
                className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] bg-ink-950 px-3 text-[11.5px] font-semibold text-bg hover:opacity-90 disabled:opacity-50 sm:min-h-[32px]"
              >
                Approve
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => setAskReason("reject")}
                className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-surface px-2.5 text-[11.5px] font-semibold text-danger hover:bg-danger-bg disabled:opacity-50 sm:min-h-[32px]"
              >
                Reject
              </button>
            </div>
          ) : (
            <StatusPill tone="warn">Pending</StatusPill>
          )}
        </div>
      </div>

      {askReason ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-border pt-2.5">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={askReason === "approve" ? "e.g. Receipt on file, within budget" : "e.g. Missing receipt"}
            aria-label="Decision reason"
            className={`${inputCx} min-w-[200px] flex-1`}
          />
          <Button
            size="sm"
            variant={askReason === "approve" ? "primary" : "secondary"}
            disabled={pending}
            onClick={() => decide(askReason === "approve")}
          >
            {pending ? "Saving…" : askReason === "approve" ? "Confirm approve" : "Confirm reject"}
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setAskReason(null)}>
            Cancel
          </Button>
        </div>
      ) : null}
      {err ? <p className="mt-1.5 text-[12px] font-semibold text-danger">{err}</p> : null}
    </div>
  );
}

function BudgetCard({
  budgets,
  centers,
  canEdit,
  onDone,
}: {
  budgets: PettyData["budgets"];
  centers: string[];
  canEdit: boolean;
  onDone: () => void;
}) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [costCenter, setCostCenter] = useState(centers[0] ?? "general");
  const [customCenter, setCustomCenter] = useState("");
  const [shillings, setShillings] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  const submit = () => {
    setErr(null);
    const n = Number(shillings.replace(/,/g, ""));
    const finalCenter = costCenter === "__custom__" ? customCenter.trim().toLowerCase() : costCenter;
    if (!finalCenter) return setErr("Enter a cost center name.");
    if (!Number.isFinite(n) || n < 0) return setErr("Enter the budget in shillings.");
    start(async () => {
      const r = await upsertBudgetAction({ costCenter: finalCenter, budgetCents: Math.round(n * 100) });
      if (r && "error" in r && r.error) {
        setErr(r.error);
        notifyToast({ tone: "danger", title: "Could not save budget", body: r.error });
        return;
      }
      setEditing(false);
      setShillings("");
      setCustomCenter("");
      notifyToast({
        tone: "ok",
        title: `Budget saved · ${finalCenter}`,
        body: `Term limit set to Ksh ${n.toLocaleString("en-KE")}.`,
      });
      onDone();
    });
  };

  return (
    <Card>
      <CardHead
        title="Term budgets"
        sub="Plan vs actual per cost center"
        action={
          canEdit ? (
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
              onClick={() => setEditing((v) => !v)}
            >
              {editing ? "Close" : "Set budget"}
            </Button>
          ) : undefined
        }
      />

      {editing ? (
        <form
          className="mb-3 grid gap-2 rounded-[12px] border border-border bg-paper-50 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          noValidate
        >
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCx} htmlFor="pb-cc">
                Cost center
              </label>
              <select id="pb-cc" value={costCenter} onChange={(e) => setCostCenter(e.target.value)} className={inputCx}>
                {centers.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__custom__">+ New cost center…</option>
              </select>
              {costCenter === "__custom__" ? (
                <input
                  aria-label="New budget cost center"
                  value={customCenter}
                  onChange={(e) => setCustomCenter(e.target.value)}
                  placeholder="e.g. sports"
                  className={`mt-2 ${inputCx}`}
                />
              ) : null}
            </div>
            <div>
              <label className={labelCx} htmlFor="pb-amt">
                Budget (Ksh)
              </label>
              <input
                ref={amountRef}
                id="pb-amt"
                inputMode="decimal"
                value={shillings}
                onChange={(e) => setShillings(formatMoneyField(e.target.value))}
                placeholder="20,000"
                className={inputCx}
              />
            </div>
          </div>
          {err ? <p className="text-[12px] font-semibold text-danger">{err}</p> : null}
          <Button type="submit" variant="primary" size="sm" className="h-9 rounded-[10px]" disabled={pending}>
            {pending ? "Saving…" : "Save budget"}
          </Button>
        </form>
      ) : null}

      {budgets.length === 0 ? (
        <p className="text-[13px] text-muted">No budgets set yet — click Set budget to add one.</p>
      ) : (
        <div className="grid gap-2.5">
          {budgets.map((b) => {
            const budgetCents = Number(b.budget_cents);
            const spentCents = Number(b.spent_cents);
            const pct = budgetCents > 0 ? Math.round((spentCents / budgetCents) * 100) : 0;
            const remainingCents = budgetCents - spentCents;
            return (
              <div key={b.id} className="rounded-[12px] border border-border bg-paper-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold capitalize text-ink-950">{b.cost_center}</span>
                  <div className="flex items-center gap-2">
                    <StatusPill tone={pct >= 100 ? "danger" : pct >= 80 ? "warn" : "ok"}>{pct}%</StatusPill>
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCostCenter(b.cost_center);
                          setShillings(formatMoneyField(String(budgetCents / 100)));
                          setEditing(true);
                          requestAnimationFrame(() => amountRef.current?.focus());
                        }}
                        aria-label={`Edit ${b.cost_center} budget`}
                        className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-border bg-surface px-2 text-[11px] font-semibold text-ink-950 hover:bg-paper-100"
                      >
                        <Pencil size={10} aria-hidden /> Edit
                      </button>
                    ) : null}
                  </div>
                </div>
                <Meter value={Math.min(100, pct)} ok={pct < 80} className="mt-2" />
                <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-muted">
                  <span className="tabular-nums">
                    <Money cents={spentCents} /> of <Money cents={budgetCents} />
                  </span>
                  <span className={remainingCents < 0 ? "font-semibold text-danger" : ""}>
                    {remainingCents < 0
                      ? `Over by Ksh ${(Math.abs(remainingCents) / 100).toLocaleString("en-KE")}`
                      : `Ksh ${(remainingCents / 100).toLocaleString("en-KE")} left`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
