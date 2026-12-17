import type { ReactNode } from "react";
import { requireSession, requireBootstrap, getStartState, getPrincipalHat, getStaffHome, getGuardianHome, getAnnouncements, getCollections, getPayments, getAdminPulse, getPulseActions, getOnboardingState, getTeacherPulse, getBursarPulse, getPrincipalPulse, getCounterPulse, getDriverPulse, getDormParentPulse, getJanitorPulse, getLibrarianPulse, getPatronPulse, getHodPulse, type StaffHomeData, type GuardianHomeData, type AdminPulseData, type TeacherPulseData, type BursarPulseData, type PrincipalPulseData, type CounterPulseData, type DriverPulseData, type DormParentPulseData, type JanitorPulseData, type LibrarianPulseData, type PatronPulseData, type HodPulseData, type AnnouncementRow } from "@/lib/api";
import { BursarToday, PrincipalToday, CounterToday, DriverToday, TeacherToday, DormParentToday, JanitorToday, LibrarianToday, PatronToday, HodToday } from "./RolePulses";
import { ArrowRight } from "lucide-react";
import { Card, CardHead, KpiCard, Meter, Delta, Money, StatusPill, EmptyState, SerifHeader, Reveal, CountUpMoney, CountUp } from "@mandela/ui";
import { AppLiveBar } from "./LiveBar";
import { noun } from "@/lib/plural";
import { AdminPulse } from "./AdminPulse";
import { PulseActions } from "./PulseActions";
import type { PulseApproval, PulseTask } from "@/lib/api";
import { PrincipalSections } from "./PrincipalSections";
import { OnboardingWizard } from "./OnboardingWizard";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { OverviewModules } from "./OverviewModules";

/**
 * /app is the shared staff Overview. Role-scoped pulse sections supply the
 * work data; the page frame, school updates, and module shortcuts stay common.
 */
export default async function AppHome() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  const roleKey = me.principal.kind === "guardian" ? "parent" : me.principal.role ?? "admin";
  const prime = boot.prime_questions[roleKey] ?? "";
  const isGuardian = me.principal.kind === "guardian";
  const isStaffLeader = me.principal.kind === "staff" && ["admin", "principal"].includes(me.principal.role ?? "");

  // First-run staff confirm their role on /app/start. Established staff always
  // return to the shared Overview; their tasks remain available as modules.
  const [start, hasHat] = await Promise.all([
    me.principal.kind === "staff" ? getStartState() : Promise.resolve(null),
    isStaffLeader ? getPrincipalHat().catch(() => false) : Promise.resolve(false),
  ]);
  if (me.principal.kind === "staff" && start && !start.error && !start.landed) redirect("/app/start");

  const hour = Number(new Intl.DateTimeFormat("en-KE", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Nairobi" }).format(new Date()));
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = me.principal.full_name.split(/\s+/)[0] ?? me.principal.full_name;
  const today = new Intl.DateTimeFormat("en-KE", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Nairobi" }).format(new Date());

  const canSeeMoney = !isGuardian && ["bursar", "principal", "admin"].includes(me.principal.role ?? "");
  const isSchoolLeader = !isGuardian && ["admin", "principal"].includes(me.principal.role ?? "");
  const isAdmin = !isGuardian && me.principal.role === "admin";
  const role = me.principal.kind === "guardian" ? null : me.principal.role ?? null;
  const isPrincipalRole = role === "principal";
  const isWave1 = !isGuardian && ["teacher", "bursar", "counter", "driver", "dorm_parent", "janitor", "librarian", "patron", "hod"].includes(role ?? "");
  const hasGenericStaffHome = !isGuardian && !isSchoolLeader && !isWave1;

  const [home, announcements, collections, payments, pulse, onboarding, actions, rolePulse] = await Promise.all([
    isGuardian ? getGuardianHome() : hasGenericStaffHome ? getStaffHome() : Promise.resolve(null),
    getAnnouncements(),
    !hasGenericStaffHome || !canSeeMoney ? Promise.resolve({ collections: [] }) : getCollections(),
    !hasGenericStaffHome || !canSeeMoney ? Promise.resolve({ payments: [] }) : getPayments(),
    isAdmin ? getAdminPulse() : Promise.resolve(null),
    isAdmin ? getOnboardingState() : Promise.resolve(null),
    isSchoolLeader ? getPulseActions() : Promise.resolve(null),
    role === "teacher" ? getTeacherPulse()
      : role === "bursar" ? getBursarPulse()
      : isPrincipalRole ? getPrincipalPulse()
      : role === "counter" ? getCounterPulse()
      : role === "driver" ? getDriverPulse()
      : role === "dorm_parent" ? getDormParentPulse()
      : role === "janitor" ? getJanitorPulse()
      : role === "librarian" ? getLibrarianPulse()
      : role === "patron" ? getPatronPulse()
      : role === "hod" ? getHodPulse()
      : Promise.resolve(null),
  ]);

  // Phase 4 — the setup wizard is visible to Admin until all steps are done.
  const wizard = onboarding && onboarding.steps_done < 5 ? <OnboardingWizard state={onboarding} /> : null;
  const rolePulseUnavailable = rolePulse !== null && "error" in (rolePulse as { error?: string });
  const roleHasPulse = rolePulse !== null && !rolePulseUnavailable;
  let roleOverview: ReactNode;
  switch (role) {
    case "teacher":
      roleOverview = roleHasPulse ? <TeacherToday p={rolePulse as TeacherPulseData} /> : <OverviewUnavailable />;
      break;
    case "bursar":
      roleOverview = roleHasPulse ? <BursarToday p={rolePulse as BursarPulseData} /> : <OverviewUnavailable />;
      break;
    case "principal":
      roleOverview = roleHasPulse ? <PrincipalToday p={rolePulse as PrincipalPulseData} /> : <OverviewUnavailable />;
      break;
    case "counter":
      roleOverview = roleHasPulse ? <CounterToday p={rolePulse as CounterPulseData} /> : <OverviewUnavailable />;
      break;
    case "driver":
      roleOverview = roleHasPulse ? <DriverToday p={rolePulse as DriverPulseData} /> : <OverviewUnavailable />;
      break;
    case "dorm_parent":
      roleOverview = roleHasPulse ? <DormParentToday p={rolePulse as DormParentPulseData} /> : <OverviewUnavailable />;
      break;
    case "janitor":
      roleOverview = roleHasPulse ? <JanitorToday p={rolePulse as JanitorPulseData} /> : <OverviewUnavailable />;
      break;
    case "librarian":
      roleOverview = roleHasPulse ? <LibrarianToday p={rolePulse as LibrarianPulseData} /> : <OverviewUnavailable />;
      break;
    case "patron":
      roleOverview = roleHasPulse ? <PatronToday p={rolePulse as PatronPulseData} /> : <OverviewUnavailable />;
      break;
    case "hod":
      roleOverview = roleHasPulse ? <HodToday p={rolePulse as HodPulseData} /> : <OverviewUnavailable />;
      break;
    case "admin":
      roleOverview = <AdminPulse pulse={pulse as AdminPulseData | { error: string }} />;
      break;
    default:
      roleOverview = home && !isGuardian && !("error" in home)
        ? <StaffHome
            data={home as StaffHomeData}
            canSeeMoney={canSeeMoney}
            collections={(collections as { collections: CollectionRow[] }).collections}
            payments={(payments as { payments: PaymentRow[] }).payments}
          />
        : <OverviewUnavailable />;
  }
  const canBroadcast = (boot.nav[roleKey] ?? []).some((tab) => ["Inbox", "Broadcast"].includes(tab));

  return (
    <>
      <SerifHeader
        crumb={`${isGuardian ? "Home" : "Overview"} · ${today}`}
        title={<>{greet}, {firstName}.</>}
        sub={prime}
        actions={<AppLiveBar />}
      />

      <div className="mt-4 grid gap-4">
        {isGuardian ? (
          <>
            <section aria-labelledby="overview-family-heading" className="grid gap-3.5">
              <div>
                <h2 id="overview-family-heading" className="text-base font-bold text-ink-950">Your family</h2>
                <p className="mt-0.5 text-sm text-muted">Learner and balance details linked to your account.</p>
              </div>
              <GuardianHome data={home as GuardianHomeData} />
            </section>
            <SchoolUpdates announcements={announcements.announcements} error={announcements.error} canBroadcast={false} />
          </>
        ) : (
          <>
            <section aria-labelledby="overview-work-heading" className="grid gap-3.5">
              <div>
                <h2 id="overview-work-heading" className="text-base font-bold text-ink-950">Your work at a glance</h2>
                <p className="mt-0.5 text-sm text-muted">The summary and work queue use the records available to your role.</p>
              </div>
              {roleOverview}
            </section>
            {isSchoolLeader ? (
              actions && !("error" in (actions as { error?: string }))
                ? <PulseActions approvals={(actions as { approvals: PulseApproval[] }).approvals} tasks={(actions as { tasks: PulseTask[] }).tasks} />
                : <OverviewUnavailable title="Your action list is unavailable" />
            ) : null}
            {isAdmin && hasHat && pulse && !("error" in (pulse as { error?: string }))
              ? <PrincipalSections pulse={pulse as AdminPulseData} />
              : null}
            {isAdmin ? wizard : null}
            <SchoolUpdates announcements={announcements.announcements} error={announcements.error} canBroadcast={canBroadcast} />
            <OverviewModules tabs={boot.nav[roleKey] ?? []} role={roleKey} />
          </>
        )}
      </div>
    </>
  );
}

type PaymentRow = { receipt_no: string; learner: string; amount_cents: string; method: string; state: string; paid_at: string };
type CollectionRow = { class: string; billed_cents: string; paid_cents: string };

function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

function FeedRows({ rows }: { rows: { title: string; meta: string; pill: { tone: "ok" | "warn" | "danger" | "neutral"; label: string } }[] }) {
  return (
    <div>
      {rows.map((r, i) => (
        <div key={i} className="flex items-center justify-between gap-s3 border-t border-paper-200 py-s3 transition-colors first:border-t-0 first:pt-0 hover:bg-paper-50">
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold">{r.title}</p>
            <p className="mt-0.5 text-[11.5px] text-muted">{r.meta}</p>
          </div>
          <StatusPill tone={r.pill.tone}>{r.pill.label}</StatusPill>
        </div>
      ))}
    </div>
  );
}

function OverviewUnavailable({ title = "Overview data is unavailable" }: { title?: string }) {
  return <EmptyState title={title} body="Try again shortly. School records have not been changed." />;
}

function SchoolUpdates({ announcements, error, canBroadcast }: { announcements: AnnouncementRow[]; error?: string; canBroadcast: boolean }) {
  return (
    <Card>
      <CardHead
        title="Updates from school"
        sub="Recent announcements"
        action={canBroadcast ? <ButtonLink href="/app/broadcast" variant="ghost">Create update <ArrowRight aria-hidden size={14} /></ButtonLink> : undefined}
      />
      {error ? (
        <EmptyState title="Updates are unavailable" body="Try again shortly. The rest of your school records are unchanged." />
      ) : announcements.length === 0 ? (
        <EmptyState title="No updates yet" body="School announcements will appear here when shared." />
      ) : (
        <FeedRows
          rows={announcements.slice(0, 3).map((item) => ({
            title: item.title,
            meta: new Date(item.created_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" }),
            pill: item.urgency === "alert" ? { tone: "warn" as const, label: "Alert" } : { tone: "neutral" as const, label: "Update" },
          }))}
        />
      )}
    </Card>
  );
}

function StaffHome({
  data,
  canSeeMoney,
  collections,
  payments,
}: {
  data: StaffHomeData;
  canSeeMoney: boolean;
  collections: CollectionRow[];
  payments: PaymentRow[];
}) {
  if ("error" in data) {
    return <EmptyState title="Could not load today" body="The school database did not respond. Try again shortly." />;
  }
  const att = data.today;
  const attRate = att.expected > 0 ? Math.round((att.present / att.expected) * 100) : 0;
  const collectedTerm = Number(data.collected_term_cents);
  const billedTerm = Number(data.money.expected_term_cents);
  const outstanding = Math.max(billedTerm - collectedTerm, 0);
  const collectRate = billedTerm > 0 ? Math.round((collectedTerm / billedTerm) * 100) : 0;
  const weekPresent = data.last7.reduce((sum, day) => sum + Number(day.present), 0);
  const weekTotal = data.last7.reduce((sum, day) => sum + Number(day.total), 0);
  const weekRate = weekTotal > 0 ? Math.round((weekPresent / weekTotal) * 100) : null;

  return (
    <div className="grid gap-s5">
      {/* Row 1 — the three answers, counting up */}
      <Reveal>
        <div className="grid gap-s4 sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard
            ink={canSeeMoney}
            label={canSeeMoney ? "Collected this term" : "Attendance · last 7 days"}
            value={canSeeMoney
              ? <CountUpMoney cents={collectedTerm} />
              : weekRate === null ? "—" : <><CountUp value={weekRate} /><span className="text-xl font-medium text-ink-500">%</span></>}
            note={canSeeMoney
              ? `of ${new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(billedTerm / 100)} billed`
              : weekRate === null ? "No marks in this period" : `${weekPresent} present marks across 7 days`}
          >
            {canSeeMoney ? <Meter value={collectRate} /> : (
              <div role="img" aria-label="Daily attendance percentages for the last seven days" className="flex h-16 items-end gap-2.5">
                {data.last7.map((d, i) => {
                  const present = Number(d.present);
                  const total = Number(d.total);
                  const pct = total > 0 ? Math.round((present / total) * 100) : 0;
                  const empty = total === 0;
                  return (
                    <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                      <div
                        aria-hidden
                        className={`w-full rounded-md rounded-b-sm transition-[height] duration-700 ease-[cubic-bezier(.22,1,.36,1)] ${empty ? "bg-deep-line" : "bg-white"}`}
                        style={{ height: `${Math.max(pct, 6)}%` }}
                      />
                      <span className="font-mono text-[9.5px] text-ink-400">{d.day}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </KpiCard>

          {canSeeMoney ? (
            <KpiCard
              label="Outstanding"
              tone="danger"
              value={<CountUpMoney cents={outstanding} />}
              note={`across ${collections.length} ${collections.length === 1 ? "class" : "classes"} · ${collectRate}% collected`}
            >
              <div>
                <Delta tone={outstanding > 0 ? "danger" : "ok"}>
                  {outstanding > 0 ? "still to collect" : "fully collected"}
                </Delta>
              </div>
            </KpiCard>
          ) : (
            <KpiCard label="Active learners" value={<CountUp value={data.count} />} note="on roll today" />
          )}

          <KpiCard
            label="Attendance today"
            value={<><CountUp value={attRate} /><span className="text-xl font-medium text-ink-500">%</span></>}
            note={`${att.present} ${noun(att.present, "learner")} present · ${att.absent} ${noun(att.absent, "learner")} absent`}
          >
            <div>
              <Delta tone={att.marked >= att.expected && att.expected > 0 ? "ok" : "neutral"}>
                {att.marked} of {att.expected} marked
              </Delta>
            </div>
          </KpiCard>
        </div>
      </Reveal>

      {/* Row 2 — ledger + quick actions */}
      {canSeeMoney ? (
        <Reveal delay={80}>
          <Card>
            <CardHead
              title="Recent payments"
              sub="Receipts issued this week"
              action={
                <Link href="/app/money" className="inline-flex h-11 items-center text-[12.5px] font-semibold underline decoration-paper-300 underline-offset-4 hover:decoration-primary">
                  View ledger
                  <ArrowRight aria-hidden size={14} strokeWidth={2} className="inline align-[-2px]" />
                </Link>
              }
            />
            {payments.length === 0 ? (
              <EmptyState title="No payments yet" body="Confirmed payments appear here instantly." />
            ) : (
              <div>
                {payments.slice(0, 4).map((p) => (
                  <div key={p.receipt_no} className="flex items-center justify-between gap-s3 border-t border-paper-200 py-s3 transition-colors first:border-t-0 first:pt-0 hover:bg-paper-50">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper-100 text-[10.5px] font-semibold text-ink-700">
                        {initialsOf(p.learner)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-semibold">{p.learner}</span>
                        <span className="block truncate font-mono text-[11.5px] text-muted">
                          {p.receipt_no} · {p.method} · {new Date(p.paid_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" })}
                        </span>
                      </span>
                    </div>
                    <span className="numeral shrink-0 text-sm font-semibold text-ok">
                      <Money cents={p.amount_cents} />
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Reveal>
      ) : null}

      {/* Row 3 — collections */}
      {canSeeMoney ? (
        <Reveal delay={160}>
          <Card>
            <CardHead
              title="Collections by class"
              sub="Billed vs collected, this term"
              action={
                <Link href="/app/money" className="inline-flex h-11 items-center text-[12.5px] font-semibold underline decoration-paper-300 underline-offset-4 hover:decoration-primary">
                  All classes
                  <ArrowRight aria-hidden size={14} strokeWidth={2} className="inline align-[-2px]" />
                </Link>
              }
            />
            {collections.length === 0 ? (
              <EmptyState title="No fee items yet" body="Collections appear once fee items are billed." />
            ) : (
              <div>
                {collections.slice(0, 4).map((c) => {
                  const billed = Number(c.billed_cents);
                  const paid = Number(c.paid_cents);
                  const pct = billed > 0 ? Math.round((paid / billed) * 100) : 0;
                  return (
                    <div key={c.class} className="flex items-center justify-between gap-s3 border-t border-paper-200 py-s3 transition-colors first:border-t-0 first:pt-0 hover:bg-paper-50">
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold">{c.class}</p>
                        <p className="mt-0.5 text-[11.5px] text-muted tabular-nums">
                          {new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(billed / 100)} billed
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="numeral text-sm font-semibold">
                          <Money cents={paid} />
                        </span>
                        <StatusPill tone={pct >= 90 ? "ok" : pct >= 50 ? "warn" : "danger"}>{pct}%</StatusPill>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </Reveal>
      ) : null}
    </div>
  );
}

function GuardianHome({ data }: { data: GuardianHomeData }) {
  if ("error" in data) {
    return <EmptyState title="Could not load your family" body="The school database did not respond. Try again shortly." />;
  }
  return (      <Reveal>
        <div className="grid gap-s5 lg:grid-cols-2">
          {data.learners.map((l) => {
          const due = Number(data.due_cents[l.id] ?? 0);
          const paid = Number(data.paid_this_term_cents[l.id] ?? 0);
          const balance = Math.max(due - paid, 0);
          const pct = due > 0 ? Math.round((paid / due) * 100) : 100;
          return (
            <Card key={l.id}>
              <CardHead
                title={l.name}
                sub={l.class ?? undefined}
                action={
                  balance <= 0 ? (
                    <StatusPill tone="ok">Fully paid</StatusPill>
                  ) : (
                    <StatusPill tone="danger">Balance due</StatusPill>
                  )
                }
              />
              <div className="grid grid-cols-3 gap-s3">
                <div>
                  <p className="microlabel">Billed</p>
                  <p className="numeral mt-1.5 text-lg font-semibold"><CountUpMoney cents={due} /></p>
                </div>
                <div>
                  <p className="microlabel">Paid</p>
                  <p className="numeral mt-1.5 text-lg font-semibold text-ok"><CountUpMoney cents={paid} /></p>
                </div>
                <div>
                  <p className="microlabel">Balance</p>
                  <p className={`numeral mt-1.5 text-lg font-semibold ${balance > 0 ? "text-danger" : "text-ok"}`}>
                    <CountUpMoney cents={balance} />
                  </p>
                </div>
              </div>
              <div className="mt-s4">
                <Meter value={pct} ok={pct >= 100} />
              </div>
              {data.next_due && data.next_due.learner === l.name ? (
                <p className="mt-s3 font-mono text-[11.5px] text-muted">
                  Latest item: {data.next_due.item} — <Money cents={data.next_due.amount_cents} />
                </p>
              ) : null}
            </Card>
          );
        })}

        {data.homework_due.length > 0 ? (
          <Card>
            <CardHead title="Homework coming due" sub="From your children's classes" />
            <div>
              {data.homework_due.map((h, i) => (
                <div key={i} className="flex items-center justify-between gap-s3 border-t border-paper-200 py-s3 transition-colors first:border-t-0 first:pt-0 hover:bg-paper-50">
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-semibold">{h.learner} · {h.subject}</p>
                    <p className="mt-0.5 truncate text-[12px] text-muted">{h.title}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11.5px] text-muted">{h.due_on}</span>
                </div>
              ))}
            </div>
          </Card>
        ) : null}
      </div>
    </Reveal>
  );
}
