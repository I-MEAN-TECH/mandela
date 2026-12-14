"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, Search } from "lucide-react";

import { Button, Card, CardHead, StatusPill } from "@mandela/ui";
import type { AttendanceOversightData } from "@/lib/api";

/**
 * Attendance Oversight ⑰ — admin sees the school-wide view; correction stays
 * with the teacher (read-only here). The chronic-absentee list carries a
 * contact action because absence is a fee-churn warning, so it also filters
 * by class and exports the filtered list for the welfare meeting.
 */

export function AttendanceTrend({ trend }: { trend: { day: string; pct: number }[] }) {
  const max = 100;
  return (
    <div className="flex items-end gap-2 pt-2" style={{ height: 120 }}>
      {trend.map((d) => (
        <div key={d.day} className="group relative flex flex-1 flex-col items-center justify-end gap-1">
          <span className="numeral text-[11px] font-semibold text-ink-700">{d.pct}%</span>
          <div
            className="w-full rounded-t-[6px] bg-accent transition-colors group-hover:bg-ink-950"
            style={{ height: `${Math.max((d.pct / max) * 78, 4)}px` }}
          />
          <span className="text-[10px] text-muted">{d.day.slice(5)}</span>
        </div>
      ))}
      {trend.length === 0 ? <p className="text-[13px] text-muted">No marks yet this week.</p> : null}
    </div>
  );
}

export function ChronicList({ chronic }: { chronic: AttendanceOversightData["chronic"] }) {
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("");

  const classes = useMemo(
    () => [...new Set(chronic.map((c) => c.class_name).filter((n): n is string => !!n))].sort(),
    [chronic],
  );
  const needle = q.trim().toLowerCase();
  const filtered = chronic.filter(
    (c) =>
      (!cls || c.class_name === cls) &&
      (!needle ||
        c.learner.toLowerCase().includes(needle) ||
        (c.class_name ?? "").toLowerCase().includes(needle)),
  );

  function exportCsv() {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const head = ["Learner", "Class", "Absences", "Days marked", "Absent %"];
    const body = filtered.map((c) => [c.learner, c.class_name ?? "", String(c.absences), String(c.days), `${c.pct}%`]);
    const csv = `\uFEFF${[head, ...body].map((row) => row.map(esc).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chronic-absentees-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="min-w-0">
      <CardHead
        title="Chronic absentees (30 days)"
        sub="3+ absences flagged — absence is a fee-churn warning; call before the learner drifts."
        action={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={filtered.length === 0}
            onClick={exportCsv}
            className="min-h-[32px] whitespace-nowrap"
          >
            <Download size={13} className="mr-1.5" />
            Export CSV
          </Button>
        }
      />
      {chronic.length === 0 ? (
        <p className="py-5 text-[13.5px] text-muted">No learner has 3+ absences in the last 30 days. Healthy.</p>
      ) : (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[160px] flex-1">
              <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search learner…"
                aria-label="Search chronic absentees"
                className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
              />
            </div>
            {classes.length > 0 ? (
              <select
                value={cls}
                onChange={(e) => setCls(e.target.value)}
                aria-label="Filter by class"
                className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950"
              >
                <option value="">All classes</option>
                {classes.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            ) : null}
            <span className="numeral text-[11.5px] text-muted">{filtered.length} of {chronic.length}</span>
          </div>
          {filtered.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-muted">No absentee matches that filter.</p>
          ) : (
            <div className="flex flex-col divide-y divide-paper-200">
              {filtered.map((c) => (
                <div key={c.learner_id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <div className="min-w-[160px] flex-1">
                    <p className="text-[13.5px] font-semibold text-ink-950">{c.learner}</p>
                    <p className="text-[12px] text-muted">{c.class_name ?? "—"}</p>
                  </div>
                  <StatusPill tone={c.pct >= 50 ? "danger" : c.pct >= 30 ? "warn" : "neutral"}>
                    {c.pct}% absent
                  </StatusPill>
                  <p className="text-[12px] text-ink-700">{c.absences} of {c.days} days</p>
                  <Link
                    href={`/app/people/learners/${c.learner_id}`}
                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-ink-950 underline decoration-border underline-offset-2 hover:decoration-ink-950"
                  >
                    Open record
                    <ArrowRight aria-hidden size={13} strokeWidth={2} />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

export function ClassCompare({ byClass }: { byClass: AttendanceOversightData["byClass"] }) {
  return (
    <Card>
      <CardHead title="Per-class compare (7 days)" sub="Present-rate by class — the gap is a conversation, not a score" />
      {byClass.length === 0 ? (
        <p className="py-4 text-[13px] text-muted">No class-level marks yet.</p>
      ) : (
        <div className="flex flex-col gap-2.5 py-1">
          {byClass.map((c) => (
            <div key={c.class_id}>
              <div className="flex items-baseline justify-between">
                <p className="text-[13px] font-semibold text-ink-950">{c.class_name}</p>
                <p className="numeral text-[12.5px] text-ink-700">{c.pct}%</p>
              </div>
              <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-paper-100">
                <div
                  className={c.pct >= 85 ? "h-full rounded-full bg-ok" : c.pct >= 70 ? "h-full rounded-full bg-warn" : "h-full rounded-full bg-danger"}
                  style={{ width: `${Math.max(c.pct, 3)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
