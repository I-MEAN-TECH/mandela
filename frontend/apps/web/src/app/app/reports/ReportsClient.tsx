"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Button, Card, CardHead, DataTable, EmptyState, Meter, Money, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { sendFeeReminderAction, type InvoiceListRow } from "@/lib/api";
import { ViewStatementButton } from "../money/invoices/InvoicesClient";
import { FeeReportPdfButton } from "./FeeReportPdfButton";

export function PrintReportButton() {
  return (
    <Button
      variant="secondary"
      size="sm"
      className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
      onClick={() => window.print()}
    >
      Print report
    </Button>
  );
}

const inputCx =
  "h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-[12.5px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";

export interface ReportClassRow {
  class: string;
  billed_cents: string;
  paid_cents: string;
}

type ClassSort = "gap_desc" | "rate_asc" | "name_asc";

export function ClassReportCard({ rows }: { rows: ReportClassRow[] }) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<ClassSort>("gap_desc");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? rows.filter((r) => r.class.toLowerCase().includes(q)) : rows;
    return [...list].sort((a, b) => {
      const aBilled = Number(a.billed_cents);
      const bBilled = Number(b.billed_cents);
      const aPaid = Number(a.paid_cents);
      const bPaid = Number(b.paid_cents);
      if (sortBy === "name_asc") return a.class.localeCompare(b.class);
      if (sortBy === "rate_asc") {
        const aRate = aBilled > 0 ? aPaid / aBilled : 1;
        const bRate = bBilled > 0 ? bPaid / bBilled : 1;
        return aRate - bRate || a.class.localeCompare(b.class);
      }
      return Math.max(0, bBilled - bPaid) - Math.max(0, aBilled - aPaid) || a.class.localeCompare(b.class);
    });
  }, [rows, search, sortBy]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function exportCsv() {
    const cell = (value: string) => {
      const safe = /^[=+@-]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const header = ["Class", "Billed (Ksh)", "Paid (Ksh)", "Gap (Ksh)", "Collection Rate (%)"];
    const body = filtered.map((c) => {
      const b = Number(c.billed_cents);
      const p = Number(c.paid_cents);
      const rate = b > 0 ? Math.round((p / b) * 100) : 0;
      return [c.class, (b / 100).toFixed(2), (p / 100).toFixed(2), (Math.max(b - p, 0) / 100).toFixed(2), String(rate)];
    });
    const blob = new Blob([`\uFEFF${[header, ...body].map((line) => line.map(cell).join(",")).join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `fee-report-by-class-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(href);
    notifyToast({ tone: "ok", title: "Class report exported", body: `${filtered.length} classes exported to CSV.` });
  }

  return (
    <Card className="min-w-0">
      <CardHead
        title="Collections by class"
        sub="Full term, all classes — download as PDF or CSV for the board"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
              onClick={exportCsv}
              disabled={filtered.length === 0}
            >
              Export CSV
            </Button>
            <FeeReportPdfButton />
          </div>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No fee items yet" body="Reports fill in once fee items are billed." />
      ) : (
        <div className="grid gap-3">
          <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr]">
            <input
              type="search"
              aria-label="Search classes"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search class / stream…"
              className={inputCx}
            />
            <select
              aria-label="Sort classes"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as ClassSort);
                setPage(0);
              }}
              className={inputCx}
            >
              <option value="gap_desc">Highest gap first</option>
              <option value="rate_asc">Lowest % collected first</option>
              <option value="name_asc">Class name (A–Z)</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="py-3 text-[13px] text-muted">No classes match “{search}”.</p>
          ) : (
            <DataTable
              columns={[
                { key: "class", title: "Class" },
                { key: "billed", title: "Billed", align: "right" },
                { key: "paid", title: "Paid", align: "right" },
                { key: "gap", title: "Gap", align: "right" },
                { key: "rate", title: "Collected" },
              ]}
              rows={visible.map((c) => {
                const b = Number(c.billed_cents);
                const p = Number(c.paid_cents);
                const pct = b > 0 ? Math.round((p / b) * 100) : 0;
                return {
                  class: <span className="font-semibold text-ink-950">{c.class}</span>,
                  billed: <Money cents={b} />,
                  paid: <Money cents={p} />,
                  gap: <Money cents={Math.max(b - p, 0)} />,
                  rate: (
                    <div className="flex min-w-[110px] items-center gap-2">
                      <Meter value={pct} ok={pct >= 85} className="flex-1" />
                      <StatusPill tone={pct >= 85 ? "ok" : pct >= 50 ? "warn" : "danger"}>{pct}%</StatusPill>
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
            noun="classes"
          />
        </div>
      )}
    </Card>
  );
}

export function DefaultersReportCard({ rows, termId }: { rows: InvoiceListRow[]; termId?: number }) {
  const [search, setSearch] = useState("");
  const [className, setClassName] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [remindingId, setRemindingId] = useState<string | null>(null);
  const [, startReminder] = useTransition();

  const owing = useMemo(() => rows.filter((r) => Number(r.balance_cents) > 0), [rows]);
  const classes = useMemo(
    () => [...new Set(owing.map((r) => r.class_name).filter((v): v is string => Boolean(v)))].sort(),
    [owing],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return owing
      .filter((r) => {
        if (className && r.class_name !== className) return false;
        if (q && !`${r.learner} ${r.class_name ?? ""}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => Number(b.balance_cents) - Number(a.balance_cents));
  }, [owing, search, className]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function exportCsv() {
    const cell = (value: string) => {
      const safe = /^[=+@-]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const header = ["Learner", "Class", "Billed (Ksh)", "Paid (Ksh)", "Balance (Ksh)"];
    const body = filtered.map((r) => [
      r.learner,
      r.class_name ?? "",
      (Number(r.billed_cents) / 100).toFixed(2),
      (Number(r.paid_cents) / 100).toFixed(2),
      (Number(r.balance_cents) / 100).toFixed(2),
    ]);
    const blob = new Blob([`\uFEFF${[header, ...body].map((line) => line.map(cell).join(",")).join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `outstanding-balances-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(href);
    notifyToast({ tone: "ok", title: "Balances CSV exported", body: `${filtered.length} owing accounts exported.` });
  }

  return (
    <Card className="min-w-0">
      <CardHead
        title="Outstanding balances"
        sub={`${owing.length} ${owing.length === 1 ? "learner" : "learners"} with a term balance — highest first`}
        action={
          <Button
            variant="secondary"
            size="sm"
            className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
            onClick={exportCsv}
            disabled={filtered.length === 0}
          >
            Export {filtered.length} rows
          </Button>
        }
      />

      {owing.length === 0 ? (
        <EmptyState title="No outstanding balances" body="Every billed learner account is at zero or in credit." />
      ) : (
        <div className="grid gap-3">
          <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr]">
            <input
              type="search"
              aria-label="Search owing learners"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search learner or class…"
              className={inputCx}
            />
            <select
              aria-label="Filter owing by class"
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
          </div>

          {filtered.length === 0 ? (
            <p className="py-3 text-[13px] text-muted">No owing learners match these filters.</p>
          ) : (
            <DataTable
              columns={[
                { key: "learner", title: "Learner" },
                { key: "billed", title: "Billed", align: "right" },
                { key: "paid", title: "Paid", align: "right" },
                { key: "balance", title: "Balance", align: "right" },
                { key: "action", title: "", align: "right" },
              ]}
              rows={visible.map((r) => ({
                learner: (
                  <div>
                    <span className="font-semibold text-ink-950">{r.learner}</span>
                    <span className="block text-[11.5px] text-muted">{r.class_name ?? "—"}</span>
                  </div>
                ),
                billed: <Money cents={r.billed_cents} />,
                paid: <Money cents={r.paid_cents} />,
                balance: (
                  <StatusPill tone="warn">
                    <Money cents={r.balance_cents} />
                  </StatusPill>
                ),
                action: (
                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5 whitespace-nowrap">
                    <ViewStatementButton
                      learnerId={r.learner_id}
                      learner={r.learner}
                      termId={termId}
                      preview={{
                        learner: r.learner,
                        className: r.class_name,
                        billedCents: Number(r.billed_cents),
                        paidCents: Number(r.paid_cents),
                        balanceCents: Number(r.balance_cents),
                        creditCents: Number(r.credit_cents),
                      }}
                    />
                    <button
                      type="button"
                      disabled={remindingId === r.learner_id}
                      onClick={() => {
                        setRemindingId(r.learner_id);
                        startReminder(async () => {
                          const res = await sendFeeReminderAction({ learnerId: r.learner_id });
                          setRemindingId(null);
                          if (!res.ok) {
                            notifyToast({ tone: "danger", title: "Reminder failed", body: res.error ?? "Could not send." });
                            return;
                          }
                          notifyToast({
                            tone: "ok",
                            title: `Reminder sent · ${r.learner}`,
                            body: "Delivered to parent dashboard & WhatsApp outbox.",
                          });
                        });
                      }}
                      className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100 disabled:opacity-50 sm:min-h-[32px]"
                    >
                      {remindingId === r.learner_id ? "Sending…" : "Remind"}
                    </button>
                    <Link
                      href={`/app/money/collect?learnerId=${encodeURIComponent(r.learner_id)}`}
                      className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] bg-ink-950 px-2.5 text-[11.5px] font-semibold text-bg hover:opacity-90 sm:min-h-[32px]"
                    >
                      Collect
                    </Link>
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
            noun="owing accounts"
          />
        </div>
      )}
    </Card>
  );
}
