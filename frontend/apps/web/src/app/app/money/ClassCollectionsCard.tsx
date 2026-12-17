"use client";

import { useMemo, useState } from "react";
import { Card, CardHead, DataTable, EmptyState, Meter, Money, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";

export interface ClassCollectionRow {
  class: string;
  billed_cents: string;
  paid_cents: string;
}

type SortKey = "pct_asc" | "outstanding_desc" | "name_asc";

export function ClassCollectionsCard({
  termLabel,
  rows,
  error,
}: {
  termLabel: string;
  rows: ClassCollectionRow[];
  error?: string;
}) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("outstanding_desc");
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
      if (sortBy === "pct_asc") {
        const aPct = aBilled > 0 ? aPaid / aBilled : 1;
        const bPct = bBilled > 0 ? bPaid / bBilled : 1;
        return aPct - bPct || a.class.localeCompare(b.class);
      }
      return Math.max(0, bBilled - bPaid) - Math.max(0, aBilled - aPaid) || a.class.localeCompare(b.class);
    });
  }, [rows, search, sortBy]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <Card className="min-w-0">
      <CardHead title="Collections by class" sub={`${termLabel} · progress against billed fees`} />
      {error ? (
        <EmptyState title="Class totals are unavailable" body={error} />
      ) : termLabel === "No active term" ? (
        <EmptyState title="No active term" body="The school date does not fall within a configured term. Add or update term dates to see term collections." />
      ) : rows.length === 0 ? (
        <EmptyState title="No fees billed for this term" body="Create class-specific fee structures, then apply them to learners." />
      ) : (
        <>
          <div className="mb-3 grid gap-2 sm:grid-cols-[1.4fr_1fr]">
            <input
              type="search"
              aria-label="Search class or stream"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search class / stream…"
              className="h-9 w-full rounded-pill border border-border bg-paper-50 px-3.5 text-[12.5px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:bg-surface focus:outline-none"
            />
            <select
              aria-label="Sort classes"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortKey);
                setPage(0);
              }}
              className="h-9 w-full rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950 focus:border-ink-950 focus:outline-none"
            >
              <option value="outstanding_desc">Highest outstanding first</option>
              <option value="pct_asc">Lowest % collected first</option>
              <option value="name_asc">Class name (A–Z)</option>
            </select>
          </div>
          {filtered.length === 0 ? (
            <p className="py-4 text-[13px] text-muted">No classes match “{search}”.</p>
          ) : (
            <DataTable
              columns={[
                { key: "class", title: "Class / stream" },
                { key: "billed", title: "Billed", align: "right" },
                { key: "confirmed", title: "Confirmed", align: "right" },
                { key: "balance", title: "Outstanding", align: "right" },
                { key: "progress", title: "Collected" },
              ]}
              rows={visible.map((row) => {
                const classBilled = Number(row.billed_cents);
                const classPaid = Number(row.paid_cents);
                const pct = classBilled > 0 ? Math.round((classPaid / classBilled) * 100) : 0;
                return {
                  class: <span className="font-semibold text-ink-950">{row.class}</span>,
                  billed: <Money cents={classBilled} />,
                  confirmed: <Money cents={classPaid} />,
                  balance: <Money cents={Math.max(0, classBilled - classPaid)} />,
                  progress: (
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
        </>
      )}
    </Card>
  );
}
