import { ArrowRight, BookUser, BriefcaseBusiness, CheckCheck, WalletCards } from "lucide-react";
import { Card, CardHead, CountUp, EmptyState, KpiCard, Money } from "@mandela/ui";
import { ButtonLink } from "@/components/ButtonLink";
import type { AdminPulseData } from "@/lib/api";

export function AdminPulse({ pulse }: { pulse: AdminPulseData | { error: string } }) {
  if ("error" in pulse) {
    return <EmptyState title="Dashboard data is unavailable" body="Try again shortly. Your school records have not been changed." />;
  }

  const expected = pulse.attendance_today.expected;
  const marked = pulse.attendance_today.marked;
  const attendanceRate = expected > 0 ? Math.round((marked / expected) * 100) : null;
  const term = pulse.term;

  return (
    <div data-admin-dashboard="" className="grid min-w-0 gap-s5">
      <section aria-label="School overview" className="grid grid-cols-1 gap-s3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active learners"
          value={<CountUp value={pulse.learners_active} />}
          note="Currently on the school roll"
          icon={<BookUser size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Active staff"
          value={<CountUp value={pulse.staff_active} />}
          note={`${pulse.staff_total} staff records in total`}
          icon={<BriefcaseBusiness size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Attendance marked"
          value={attendanceRate === null ? "—" : <>{attendanceRate}<span className="text-xl font-medium text-muted">%</span></>}
          note={expected === 0 ? "No active class rosters" : `${marked} of ${expected} marked · ${pulse.attendance_today.present} present`}
          icon={<CheckCheck size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Collected this term"
          value={term ? <Money cents={pulse.money.collected_term_cents} /> : "—"}
          note={term ? `Confirmed receipts · ${term.label}` : "No active term"}
          icon={<WalletCards size={20} strokeWidth={1.8} />}
        />
      </section>

      <section aria-label="Common tasks" className="grid gap-s3 sm:grid-cols-2 xl:grid-cols-4">
        <ButtonLink href="/app/people" variant="primary" className="justify-between">
          Manage learners <ArrowRight size={16} aria-hidden />
        </ButtonLink>
        <ButtonLink href="/app/directory" variant="secondary" className="justify-between">
          Manage staff <ArrowRight size={16} aria-hidden />
        </ButtonLink>
        <ButtonLink href="/app/inbox" variant="secondary" className="justify-between">
          Review requests <ArrowRight size={16} aria-hidden />
        </ButtonLink>
        <ButtonLink href="/app/money" variant="secondary" className="justify-between">
          Open finance <ArrowRight size={16} aria-hidden />
        </ButtonLink>
      </section>

      <div className="grid min-w-0 gap-s5 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
        <Card className="min-w-0">
          <CardHead title="Recent changes" sub="Latest entries from the school audit trail" />
          {pulse.recent_audit.length === 0 ? (
            <EmptyState title="No changes recorded yet" body="Important school updates will appear here." />
          ) : (
            <ol className="divide-y divide-border">
              {pulse.recent_audit.map((entry, index) => (
                <li key={`${entry.at}-${entry.action}-${index}`} className="flex min-w-0 flex-wrap items-center justify-between gap-x-s4 gap-y-1 py-s3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-950">{humanize(entry.action)}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">{entry.entity} · {entry.actor_kind}</p>
                  </div>
                  <time className="shrink-0 text-xs text-muted" dateTime={entry.at}>{formatDateTime(entry.at)}</time>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card>
          <CardHead title="Current term" sub="School calendar and collection snapshot" />
          {term ? (
            <div className="grid gap-s4">
              <div>
                <p className="text-xl font-semibold text-ink-950">{term.label}</p>
                <p className="mt-1 text-sm text-muted">Ends {formatDate(term.ends_on)} · {term.days_left} {term.days_left === 1 ? "day" : "days"} remaining</p>
              </div>
              <p className="border-t border-border pt-s3 text-sm text-muted">
                {pulse.audit_term === 0 ? "No audit entries recorded in this term yet." : `${pulse.audit_term} audit ${pulse.audit_term === 1 ? "entry" : "entries"} recorded this term.`}
              </p>
            </div>
          ) : (
            <EmptyState title="No active term" body="Add a school term to see term-based attendance and finance summaries." />
          )}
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
