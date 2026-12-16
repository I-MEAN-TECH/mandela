"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardHead, DataTable, EmptyState, Money, StatusPill, Wizard } from "@mandela/ui";
import { CsvFilePicker } from "@/components/CsvFilePicker";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { FilteredLearnerSelect, type LearnerOption } from "@/components/FilteredLearnerSelect";
import { notifyToast } from "@/components/ToastHost";
import {
  confirmRailsAction,
  dismissRailsAction,
  importBankCsvAction,
  type RailsSuggestionRow,
} from "@/lib/api";

const inputCx =
  "h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-[12.5px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";

type MatchFilter = "" | "exact" | "guess" | "unmatched";

export function RailsQueue({
  rows,
  learners,
}: {
  rows: RailsSuggestionRow[];
  learners: LearnerOption[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [matchFilter, setMatchFilter] = useState<MatchFilter>("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const counts = useMemo(() => {
    let exact = 0;
    let guess = 0;
    let unmatched = 0;
    for (const r of rows) {
      if (r.match_score == null) unmatched++;
      else if (Number(r.match_score) >= 1) exact++;
      else guess++;
    }
    return { all: rows.length, exact, guess, unmatched };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const isExact = r.match_score != null && Number(r.match_score) >= 1;
      const isGuess = r.match_score != null && Number(r.match_score) < 1;
      if (matchFilter === "exact" && !isExact) return false;
      if (matchFilter === "guess" && !isGuess) return false;
      if (matchFilter === "unmatched" && r.match_score != null) return false;
      if (sourceFilter && r.source !== sourceFilter) return false;
      if (q) {
        const hay = `${r.payer_name ?? ""} ${r.payer_ref ?? ""} ${r.match_reason ?? ""} ${r.paid_on}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, matchFilter, sourceFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const hasFilters = Boolean(search || matchFilter || sourceFilter);

  const chips: { key: MatchFilter; label: string; count: number }[] = [
    { key: "", label: "All", count: counts.all },
    { key: "exact", label: "Exact", count: counts.exact },
    { key: "guess", label: "Guess", count: counts.guess },
    { key: "unmatched", label: "Unmatched", count: counts.unmatched },
  ];

  return (
    <Card className="min-w-0">
      <CardHead
        title="Suggestions queue"
        sub="Bank rows and M-Pesa callbacks wait here — nothing enters the ledger until you confirm."
      />

      {rows.length === 0 ? (
        <EmptyState
          title="Suggestions queue is clear"
          body="Import a bank statement on the right, or keep keying by hand in Collect Cashier."
        />
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by match confidence">
              {chips.map((chip) => {
                const active = matchFilter === chip.key;
                return (
                  <button
                    key={chip.key || "all"}
                    type="button"
                    onClick={() => {
                      setMatchFilter(chip.key);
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
                  setMatchFilter("");
                  setSourceFilter("");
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
              aria-label="Search suggestions"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search payer, reference, or match…"
              className={inputCx}
            />
            <select
              aria-label="Filter by source"
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(0);
              }}
              className={inputCx}
            >
              <option value="">All sources</option>
              <option value="bank-csv">Bank CSV</option>
              <option value="daraja-c2b">M-Pesa C2B</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="py-4 text-[13px] text-muted">No suggestions match these filters.</p>
          ) : (
            <DataTable
              columns={[
                { key: "payer", title: "Payer & reference" },
                { key: "amount", title: "Amount", align: "right" },
                { key: "learner", title: "Matched learner" },
                { key: "actions", title: "", align: "right" },
              ]}
              rows={visible.map((r) => {
                const exact = r.match_score != null && Number(r.match_score) >= 1;
                const pickedId = picked[r.id] ?? r.suggested_learner_id ?? "";
                return {
                  payer: (
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-ink-950">{r.payer_name ?? "Unknown payer"}</span>
                        {r.match_score != null ? (
                          <StatusPill tone={exact ? "ok" : "warn"}>{exact ? "Exact" : "Guess"}</StatusPill>
                        ) : (
                          <StatusPill tone="neutral">Unmatched</StatusPill>
                        )}
                      </div>
                      <span className="block text-[11.5px] text-muted">
                        {r.source === "daraja-c2b" ? "M-Pesa" : "Bank CSV"} · {r.paid_on} · {r.payer_ref ?? "no ref"}
                        {r.match_reason ? ` · ${r.match_reason}` : ""}
                      </span>
                    </div>
                  ),
                  amount: <Money cents={r.amount_cents} />,
                  learner: (
                    <div className="w-[230px]">
                      <FilteredLearnerSelect
                        learners={learners}
                        value={pickedId}
                        onChange={(v) => setPicked((p) => ({ ...p, [r.id]: v }))}
                        placeholder="Choose learner…"
                      />
                    </div>
                  ),
                  actions: (
                    <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={pending || !pickedId}
                        onClick={() =>
                          start(async () => {
                            const res = await confirmRailsAction({
                              id: r.id,
                              learnerId: pickedId,
                              method: r.source === "daraja-c2b" ? "mpesa" : "bank",
                            });
                            if (!res.ok) {
                              notifyToast({ tone: "danger", title: "Could not confirm suggestion", body: res.error ?? "Failed" });
                              return;
                            }
                            notifyToast({
                              tone: "ok",
                              title: "Suggestion receipted",
                              body: `${r.payer_name ?? "Payment"} confirmed into school ledger.`,
                            });
                            router.refresh();
                          })
                        }
                        className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] bg-ink-950 px-3 text-[11.5px] font-semibold text-bg transition-opacity hover:opacity-90 disabled:opacity-50 sm:min-h-[32px]"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          start(async () => {
                            const res = await dismissRailsAction({ id: r.id });
                            if (!res.ok) {
                              notifyToast({ tone: "danger", title: "Could not dismiss", body: res.error ?? "Failed" });
                              return;
                            }
                            notifyToast({ tone: "warn", title: "Suggestion dismissed" });
                            router.refresh();
                          })
                        }
                        className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-muted hover:bg-paper-100 hover:text-ink-950 disabled:opacity-50 sm:min-h-[32px]"
                      >
                        Dismiss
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
            noun="suggestions"
          />
        </div>
      )}
    </Card>
  );
}

/** Shared row-shape for the bank statement: date, payer, reference, amount. */
function parseBankRows(text: string) {
  return text
    .split("\n")
    .map((line) => line.split(",").map((c) => c.trim()))
    .filter((c) => c.length >= 4)
    .map((c) => ({
      paidOn: c[0]!,
      payerName: c[1] || undefined,
      payerRef: c[2] || undefined,
      amountCents: Math.round(parseFloat(c[3]!.replace(/[^\d.]/g, "")) * 100),
    }))
    .filter((r) => r.amountCents > 0 && /^\d{4}-\d{2}-\d{2}$/.test(r.paidOn));
}

const BANK_TEMPLATE =
  "date,payer,reference,amount\n" +
  "2026-09-10,Jane Wanjiku,PAYSLIP-8812 2005001,4500\n" +
  "2026-09-10,M-PESA BANK,254733000001,3000\n";

export function CsvImportCard() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [text, setText] = useState("");

  const importRows = (rows: { paidOn: string; payerName?: string; payerRef?: string; amountCents: number }[], fileName: string) => {
    if (!rows.length) {
      const msg = "No valid rows — need: date (YYYY-MM-DD), payer, reference, amount";
      setErr(msg);
      notifyToast({ tone: "danger", title: "Invalid CSV", body: msg });
      return;
    }
    setErr(null);
    start(async () => {
      const res = await importBankCsvAction({ fileName, rows });
      if (!res.ok) {
        const msg = res.error ?? "Import failed.";
        setErr(msg);
        notifyToast({ tone: "danger", title: "Bank CSV import failed", body: msg });
        return;
      }
      setText("");
      notifyToast({
        tone: "ok",
        title: `Imported ${rows.length} ${rows.length === 1 ? "suggestion" : "suggestions"}`,
        body: "Review matches on the left and confirm each receipt.",
      });
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHead
        title="Import bank statement (CSV)"
        sub="Upload the bank export file, or paste rows as: date, payer, reference, amount."
      />
      <div className="flex flex-col gap-3">
        <CsvFilePicker
          onFile={(fileText, filename) => {
            const rows = parseBankRows(fileText);
            if (!rows.length) {
              const msg = `No valid rows in ${filename} — each line needs: date, payer, reference, amount`;
              setErr(msg);
              notifyToast({ tone: "danger", title: "Could not parse CSV", body: msg });
              return;
            }
            importRows(rows, filename);
          }}
          loading={pending}
          templateText={BANK_TEMPLATE}
          templateName="bank-statement-template.csv"
          label="Upload the bank statement file"
          sub="Click to browse, or drop the bank's CSV export here"
        />

        <details className="rounded-[12px] border border-border bg-paper-50 px-3 py-2.5">
          <summary className="cursor-pointer text-[12.5px] font-semibold text-ink-950">Or paste rows instead</summary>
          <Wizard
            doneTitle="Rows imported"
            doneHint="Review matches on the left."
            steps={[
              {
                title: "Paste rows",
                hint: "One row per line: date, payer, reference, amount.",
                content: (
                  <div className="mt-2.5 flex flex-col gap-2.5">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              placeholder={"2026-09-10, Jane Wanjiku, PAYSLIP-8812 2005001, 4500\n2026-09-10, M-PESA BANK, 254733000001, 3000"}
              className="w-full rounded-[10px] border border-border bg-surface p-3 font-mono text-[12px] text-ink-950 focus:border-ink-950 focus:outline-none"
            />
                  </div>
                ),
                validate: () => (text.trim() ? null : "Paste at least one row."),
                answers: [{ label: "Rows", value: `${parseBankRows(text).length} valid` }],
              },
            ]}
            onConfirm={async () => {
              const rows = parseBankRows(text);
              if (!rows.length) {
                const msg = "No valid rows — need: date (YYYY-MM-DD), payer, reference, amount";
                setErr(msg);
                notifyToast({ tone: "danger", title: "Invalid CSV", body: msg });
                return { error: msg };
              }
              return new Promise<string | null | { error: string }>((resolve) => {
                start(async () => {
                  const res = await importBankCsvAction({ fileName: `paste-${new Date().toISOString().slice(0, 10)}`, rows });
                  if (!res.ok) {
                    const msg = res.error ?? "Import failed.";
                    setErr(msg);
                    notifyToast({ tone: "danger", title: "Bank CSV import failed", body: msg });
                    return resolve({ error: msg });
                  }
                  setText("");
                  notifyToast({ tone: "ok", title: `Imported ${rows.length} ${rows.length === 1 ? "suggestion" : "suggestions"}`, body: "Review matches on the left and confirm each receipt." });
                  router.refresh();
                  resolve(`Imported ${rows.length} rows`);
                });
              });
            }}
          />
        </details>

        {err ? (
          <p className="text-[12.5px] font-semibold text-danger" role="status">
            {err}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
