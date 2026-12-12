"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardHead, KpiCard, StatusPill } from "@mandela/ui";

/**
 * PrincipalSections — academic health and daily operations rendered with
 * the shared Schoolhouse KpiCard grid so phone and desktop stay crisp.
 */
export function PrincipalSections({
  pulse,
}: {
  pulse: {
    attendance_today: { present: number; marked: number; expected: number };
    approvals: { pending: number; oldest_days: number | null };
    sections: { events_week: number; kit_low: number; sections_enabled: number };
  };
}) {
  const att = pulse.attendance_today.expected > 0
    ? Math.round((pulse.attendance_today.marked / pulse.attendance_today.expected) * 100)
    : null;

  return (
    <Card className="min-w-0">
      <CardHead
        title="Principal view"
        sub="Academic health and daily operations"
      />
      <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Attendance marked"
          value={att !== null ? `${att}%` : "—"}
          note={`${pulse.attendance_today.marked} marked · ${pulse.attendance_today.present} present`}
        >
          <StatusPill tone={att === null ? "neutral" : att < 85 ? "warn" : "ok"}>
            {att === null ? "No rosters" : att < 85 ? "Needs review" : "On track"}
          </StatusPill>
        </KpiCard>

        <KpiCard
          label="Approvals pending"
          value={String(pulse.approvals.pending)}
          note={pulse.approvals.oldest_days !== null ? `Oldest ${pulse.approvals.oldest_days}d` : "All caught up"}
        >
          <StatusPill tone={pulse.approvals.pending > 0 ? "warn" : "ok"}>
            {pulse.approvals.pending > 0 ? "Needs review" : "On track"}
          </StatusPill>
        </KpiCard>

        <KpiCard
          label="Section events (7d)"
          value={String(pulse.sections.events_week)}
          note="Logged this week"
        >
          <StatusPill tone="neutral">This week</StatusPill>
        </KpiCard>

        <KpiCard
          label="Kit low"
          value={String(pulse.sections.kit_low)}
          note={pulse.sections.kit_low > 0 ? "Needs restock" : "All stocked"}
        >
          <StatusPill tone={pulse.sections.kit_low > 0 ? "warn" : "ok"}>
            {pulse.sections.kit_low > 0 ? "Needs review" : "On track"}
          </StatusPill>
        </KpiCard>
      </div>

      <div className="mt-3.5 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        <Link
          href="/app/approve"
          className="inline-flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border border-border bg-paper-50 px-3.5 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
        >
          Review approvals
          <ArrowRight size={14} aria-hidden className="text-muted" />
        </Link>
        <Link
          href="/app/operations/rosters"
          className="inline-flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border border-border bg-paper-50 px-3.5 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
        >
          Duty roster today
          <ArrowRight size={14} aria-hidden className="text-muted" />
        </Link>
        <Link
          href="/app/people/conduct"
          className="inline-flex min-h-[44px] items-center justify-between gap-2 rounded-[12px] border border-border bg-paper-50 px-3.5 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
        >
          Discipline (7d)
          <ArrowRight size={14} aria-hidden className="text-muted" />
        </Link>
      </div>
    </Card>
  );
}
