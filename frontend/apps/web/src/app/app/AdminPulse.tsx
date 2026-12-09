import { ArrowRight, BookUser, BriefcaseBusiness, CheckCheck, WalletCards } from "lucide-react";
import { Card, CardHead, CountUp, DonutLegend, EmptyState, KpiCard, Money, StatisticDonut, compactKes } from "@mandela/ui";
import { ButtonLink } from "@/components/ButtonLink";
import type { AdminPulseData } from "@/lib/api";
import { termMoneyBarWidths } from "./termCollections";

export function AdminPulse({ pulse }: { pulse: AdminPulseData | { error: string } }) {
  if ("error" in pulse) {
    return <EmptyState title="Dashboard data is unavailable" body="Try again shortly. Your school records have not been changed." />;
  }

  const expected = pulse.attendance_today.expected;
  const marked = pulse.attendance_today.marked;
  const attendanceRate = expected > 0 ? Math.round((marked / expected) * 100) : null;
  const term = pulse.term;
  const billedCents = Number(pulse.money.billed_term_cents);
  const collectedCents = Number(pulse.money.collected_term_cents);
  const moneyWidths = termMoneyBarWidths(pulse.money.billed_term_cents, pulse.money.collected_term_cents);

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
          tone={attendanceRate === null ? "neutral" : attendanceRate >= 85 ? "ok" : "warn"}
          meter={attendanceRate !== null ? { value: attendanceRate, ok: attendanceRate >= 85 } : undefined}
          icon={<CheckCheck size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Collected this term"
          value={term ? <Money cents={pulse.money.collected_term_cents} /> : "—"}
          note={term ? `Confirmed receipts · ${term.label}` : "No active term"}
          tone="ok"
          meter={term && billedCents > 0 ? { value: Math.min(100, Math.round((collectedCents / billedCents) * 100)), ok: true } : undefined}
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
                <li key={`${entry.at}-${entry.action}-${index}`} className="-mx-s2 flex min-w-0 flex-wrap items-center justify-between gap-x-s4 gap-y-1 rounded-sm px-s2 py-s3 transition-colors first:pt-s2 last:pb-s2 hover:bg-paper-50">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-950">{humanize(entry.action)}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">{entry.entity} · {entry.actor_kind}</p>
                  </div>
                  <time className="shrink-0 text-xs tabular-nums text-muted" dateTime={entry.at}>{formatDateTime(entry.at)}</time>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="min-w-0 self-start">
          <CardHead
            title="Fees this term"
            sub={term ? `${term.label} · ends ${formatDate(term.ends_on)}` : "No active term"}
          />
          {term ? (
            <figure aria-label={`Required fees billed and confirmed payments collected for ${term.label}`} className="grid gap-s4">
              {billedCents > 0 || collectedCents > 0 ? (() => {
                const remaining = Math.max(0, billedCents - collectedCents);
                const slices = [
                  { label: "Confirmed collected", value: collectedCents },
                  { label: "Remaining balance", value: remaining },
                ];
                const total = collectedCents + remaining;
                const pct = billedCents > 0 ? Math.min(100, Math.round((collectedCents / billedCents) * 100)) : 100;
                return (
                  <div className="grid items-center gap-s4 sm:grid-cols-[auto_minmax(0,1fr)]">
                    <StatisticDonut
                      slices={slices}
                      size={140}
                      thickness={18}
                      centerLabel="Collected"
                      centerValue={`${pct}%`}
                    />
                    <DonutLegend slices={slices} total={total} />
                  </div>
                );
              })() : (
                <p className="text-[12.5px] leading-relaxed text-muted">
                  Required fees billed and confirmed payments received in this term.
                </p>
              )}
              <dl className="grid gap-s3 border-t border-border pt-s3">
                <TermBar label="Billed" cents={pulse.money.billed_term_cents} width={moneyWidths.billed} tone="bg-ink-900" />
                <TermBar label="Collected" cents={pulse.money.collected_term_cents} width={moneyWidths.collected} tone="bg-pine-700" />
              </dl>
              {moneyWidths.billed === 0 ? (
                <p role="status" className="border-t border-border pt-s3 text-[12px] leading-relaxed text-muted">
                  No required fees are billed for this term yet. Collections can include other fee items.
                </p>
              ) : null}
              <figcaption className="sr-only">
                Billed {compactKes(billedCents)} and collected {compactKes(collectedCents)}.
              </figcaption>
            </figure>
          ) : (
            <EmptyState title="No active term" body="Add a school term to compare billed fees with confirmed collections." />
          )}
        </Card>
      </div>
    </div>
  );
}

function TermBar({ label, cents, width, tone }: { label: string; cents: string; width: number; tone: string }) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-baseline justify-between gap-s3 text-[12.5px]">
        <dt className="font-medium text-ink-700">{label}</dt>
        <dd className="numeral shrink-0 font-semibold text-ink-950"><Money cents={cents} /></dd>
      </div>
      <div aria-hidden="true" className="h-3 overflow-hidden rounded-sm bg-paper-100">
        <div className={`h-full ${tone}`} style={{ width: `${width}%` }} />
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
