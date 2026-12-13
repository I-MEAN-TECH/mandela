"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Card, CardHead, DataTable, EmptyState, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import type { ClassRow } from "@/lib/api";

export function PeopleClassesCard({ classes, error }: { classes: ClassRow[]; error?: boolean }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? classes.filter((c) => `${c.name} ${c.code}`.toLowerCase().includes(q)) : classes;
  }, [classes, search]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <Card className="min-w-0">
      <CardHead title="Classes" sub="Live learner count per class" />
      {error ? (
        <EmptyState title="Classes unavailable" body="We could not load class records. Try again shortly." />
      ) : classes.length === 0 ? (
        <EmptyState title="No classes yet" body="Add classes in Academics to start enrolling learners." />
      ) : (
        <div className="grid gap-3">
          {classes.length > 5 ? (
            <input
              type="search"
              aria-label="Search classes"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search class or code…"
              className="h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-[12.5px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none sm:w-64"
            />
          ) : null}

          <DataTable
            columns={[
              { key: "name", title: "Class" },
              { key: "code", title: "Code" },
              { key: "status", title: "Status" },
              { key: "learners", title: "Learners", align: "right" },
              { key: "open", title: "", align: "right" },
            ]}
            rows={visible.map((c) => {
              const count = Number(c.learners);
              return {
                name: <span className="font-semibold text-ink-950">{c.name}</span>,
                code: <span className="font-mono text-xs text-muted">{c.code}</span>,
                status: <StatusPill tone={count > 0 ? "ok" : "neutral"}>{count > 0 ? "Active" : "Empty"}</StatusPill>,
                learners: <span className="numeral font-semibold text-ink-950">{count}</span>,
                open: (
                  <Link
                    href="/app/people/learners"
                    className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100 sm:min-h-[32px]"
                  >
                    Roster
                  </Link>
                ),
              };
            })}
          />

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
