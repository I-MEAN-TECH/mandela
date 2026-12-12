import Link from "next/link";
import { ArrowRight, BookUser, BriefcaseBusiness, CheckCheck, Clock3 } from "lucide-react";
import {
  Card,
  CardHead,
  CountUp,
  DataTable,
  EmptyState,
  KpiCard,
  Meter,
  Money,
  RadialGauge,
  StatusPill,
  compactKes,
} from "@mandela/ui";
import type { AdminPulseData } from "@/lib/api";

export function AdminPulse({ pulse }: { pulse: AdminPulseData | { error: string } }) {
  if ("error" in pulse) {
    return (
      <EmptyState
        title="Dashboard data is unavailable"
        body="Try again shortly. Your school records have not been changed."
      />
    );
  }

  const expected = pulse.attendance_today.expected;
  const marked = pulse.attendance_today.marked;
  const present = pulse.attendance_today.present;
  const attendanceRate = expected > 0 ? Math.round((marked / expected) * 100) : null;
  const term = pulse.term;
  const billedCents = Number(pulse.money.billed_term_cents);
  const collectedCents = Number(pulse.money.collected_term_cents);
  const outstandingCents = Math.max(0, billedCents - collectedCents);
  const collectionPct = billedCents > 0 ? Math.min(100, Math.round((collectedCents / billedCents) * 100)) : 0;

  const staffPct = pulse.staff_total > 0 ? Math.round((pulse.staff_active / pulse.staff_total) * 100) : 0;
  const presentPct = expected > 0 ? Math.round((present / expected) * 100) : 0;
  const approvalsClearPct = pulse.approvals.pending === 0 ? 100 : Math.max(15, 100 - pulse.approvals.pending * 10);
  const snapshotRows = [
    {
      label: "Attendance present",
      meta: expected > 0 ? `${present} of ${expected}` : "No active rosters",
      value: `${presentPct}%`,
      pct: presentPct,
      tone: expected === 0 ? ("neutral" as const) : presentPct >= 85 ? ("ok" as const) : ("warn" as const),
    },
    {
      label: "Staff active",
      meta: `${pulse.staff_active} of ${pulse.staff_total}`,
      value: `${staffPct}%`,
      pct: staffPct,
      tone: staffPct >= 80 ? ("ok" as const) : ("warn" as const),
    },
    {
      label: "Fees collected",
      meta: `${compactKes(collectedCents)} of ${compactKes(billedCents)}`,
      value: `${collectionPct}%`,
      pct: collectionPct,
      tone: billedCents === 0 ? ("neutral" as const) : collectionPct >= 80 ? ("ok" as const) : ("warn" as const),
    },
    {
      label: "Approvals queue",
      meta: pulse.approvals.pending === 0 ? "All clear" : `${pulse.approvals.pending} waiting review`,
      value: pulse.approvals.pending === 0 ? "Clear" : `${pulse.approvals.pending}`,
      pct: approvalsClearPct,
      tone: pulse.approvals.pending === 0 ? ("ok" as const) : ("warn" as const),
    },
  ];

  return (
    <div data-admin-dashboard="" className="grid min-w-0 gap-3.5">
      {/* Row 1 — exact 3-column Schoolhouse overview grid */}
      <div className="grid min-w-0 grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1.1fr)]">
        {/* Col 1: Hero fee card + two action buttons + inner tinted panel */}
        <Card className="flex min-w-0 flex-col">
          <p className="text-[13px] font-medium text-muted">Fees collected this term</p>
          <p className="numeral mt-1 text-[28px] font-bold tracking-[-0.02em] text-ink-950 md:text-[30px]">
            {term ? <Money cents={collectedCents} /> : "—"}
          </p>
          <div className="mt-1.5">
            <span className="inline-flex items-center rounded-pill bg-ok-bg px-2 py-0.5 text-[11px] font-semibold text-ok">
              {term ? `${collectionPct}% of billed` : "No active term"}
            </span>
          </div>

          <div className="my-3.5 grid grid-cols-2 gap-2.5">
            <Link
              href="/app/money/collect"
              className="flex h-11 items-center justify-center rounded-[var(--radius-sm)] bg-ink-950 px-3 text-[13px] font-semibold text-bg transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
            >
              Record payment
            </Link>
            <Link
              href="/app/money/fees"
              className="flex h-11 items-center justify-center rounded-[var(--radius-sm)] bg-paper-100 px-3 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-paper-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
            >
              Fee structures
            </Link>
          </div>

          <div className="mt-auto rounded-[var(--radius-sm)] bg-paper-50 p-3">
            <p className="text-[12px] font-medium text-muted">
              {term ? `${term.label} · ends ${formatDate(term.ends_on)}` : "Term accounts"}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              <div className="rounded-[12px] bg-surface p-2.5">
                <span className="block text-[11px] text-muted">Billed</span>
                <b className="numeral mt-1 block truncate text-[13px] font-bold text-ink-950">
                  {compactKes(billedCents)}
                </b>
              </div>
              <div className="rounded-[12px] bg-surface p-2.5">
                <span className="block text-[11px] text-muted">Paid</span>
                <b className="numeral mt-1 block truncate text-[13px] font-bold text-ok">
                  {compactKes(collectedCents)}
                </b>
              </div>
              <div className="rounded-[12px] bg-surface p-2.5">
                <span className="block text-[11px] text-muted">Balance</span>
                <b className="numeral mt-1 block truncate text-[13px] font-bold text-ink-950">
                  {compactKes(outstandingCents)}
                </b>
              </div>
            </div>
          </div>
        </Card>

        {/* Col 2: 2x2 compact stat tiles (first tile = marigold hot accent) */}
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <KpiCard
            hot
            label="Active learners"
            value={<CountUp value={pulse.learners_active} />}
            note="On the school roll"
            icon={<BookUser size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Attendance"
            value={attendanceRate === null ? "—" : `${attendanceRate}%`}
            note={expected === 0 ? "No active rosters" : `${marked}/${expected} marked`}
            icon={<CheckCheck size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Active staff"
            value={<CountUp value={pulse.staff_active} />}
            note={`of ${pulse.staff_total} total`}
            icon={<BriefcaseBusiness size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Approvals"
            value={<CountUp value={pulse.approvals.pending} />}
            note={pulse.approvals.oldest_days !== null ? `Oldest ${pulse.approvals.oldest_days}d` : "All caught up"}
            tone={pulse.approvals.pending > 0 ? "warn" : "ok"}
            icon={<Clock3 size={18} strokeWidth={1.9} />}
          />
        </div>

        {/* Col 3: Compact 2x2 radial pie gauges */}
        <Card className="flex min-w-0 flex-col md:col-span-2 xl:col-span-1">
          <CardHead title="School snapshot" sub="Live health rings" />
          <div className="grid flex-1 grid-cols-2 gap-2.5">
            {snapshotRows.map((row) => (
              <RadialGauge
                key={row.label}
                label={row.label}
                value={row.value}
                sub={row.meta}
                pct={row.pct}
                tone={row.tone === "ok" ? "ok" : row.tone === "warn" ? "accent" : "ink"}
              />
            ))}
          </div>
        </Card>
      </div>

      {/* Row 2 — Col 1 target + shortcuts, Cols 2-3 recent activity table */}
      <div className="grid min-w-0 grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2.25fr)]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <p className="text-[15px] font-bold text-ink-950">Term fee target</p>
            <Meter value={collectionPct} className="my-3" />
            <div className="flex items-center justify-between gap-2 text-[12px] text-muted">
              <span>
                <b className="numeral text-ink-950">{compactKes(collectedCents)}</b> collected of
              </span>
              <span className="numeral">{compactKes(billedCents)}</span>
            </div>
          </Card>

          <Card>
            <p className="text-[14px] font-bold text-ink-950">Quick shortcuts</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <Link
                href="/app/people"
                className="flex min-h-[48px] items-center justify-between gap-2 rounded-[12px] bg-ink-950 px-3 py-2 text-bg transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
              >
                <span className="truncate text-[13px] font-semibold">People</span>
                <ArrowRight size={13} aria-hidden className="shrink-0" />
              </Link>
              <Link
                href="/app/money"
                className="schoolhouse-hot flex min-h-[48px] items-center justify-between gap-2 rounded-[12px] px-3 py-2 transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
              >
                <span className="truncate text-[13px] font-semibold">Finances</span>
                <ArrowRight size={13} aria-hidden className="shrink-0" />
              </Link>
              <Link
                href="/app/academics"
                className="flex min-h-[48px] items-center justify-between gap-2 rounded-[12px] border border-border bg-paper-50 px-3 py-2 text-ink-950 transition-colors hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
              >
                <span className="truncate text-[13px] font-semibold">Academics</span>
                <ArrowRight size={13} aria-hidden className="shrink-0 text-muted" />
              </Link>
              <Link
                href="/app/reports"
                className="flex min-h-[48px] items-center justify-between gap-2 rounded-[12px] border border-border bg-paper-50 px-3 py-2 text-ink-950 transition-colors hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
              >
                <span className="truncate text-[13px] font-semibold">Reports</span>
                <ArrowRight size={13} aria-hidden className="shrink-0 text-muted" />
              </Link>
            </div>
          </Card>
        </div>

        <Card className="min-w-0">
          <CardHead title="Recent activity" sub="Latest entries from the school audit trail" />
          <DataTable
            columns={[
              { key: "action", title: "Activity" },
              { key: "entity", title: "Area" },
              { key: "status", title: "Actor" },
              { key: "when", title: "Date", align: "right" },
            ]}
            rows={pulse.recent_audit.slice(0, 8).map((entry) => ({
              action: <span className="font-medium text-ink-950">{humanize(entry.action)}</span>,
              entity: <span className="capitalize text-muted">{entry.entity}</span>,
              status: <StatusPill tone="ok">{entry.actor_kind}</StatusPill>,
              when: <time className="tabular-nums text-muted" dateTime={entry.at}>{formatDateTime(entry.at)}</time>,
            }))}
            empty={<EmptyState title="No changes recorded yet" body="Important school updates will appear here." />}
          />
        </Card>
      </div>
    </div>
  );
}

function humanize(value: string) {
  const text = value.replace(/[._-]+/g, " ").trim();
  return text ? text[0]!.toUpperCase() + text.slice(1) : "School record updated";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" }).format(new Date(`${value.slice(0, 10)}T12:00:00+03:00`));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" }).format(new Date(value));
}
