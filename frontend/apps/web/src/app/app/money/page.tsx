import {
  getCollections,
  getPayrollDashboard,
  getPendingPayments,
  getPettyOverview,
  getPurchasesOverview,
  requireBootstrap,
  requireSession,
} from "@/lib/api";
import { Card, CardHead, DataTable, DonutLegend, EmptyState, KpiCard, Meter, Money, SchoolhouseStackedChart, SerifHeader, StatisticDonut, StatusPill, compactKes } from "@mandela/ui";
import {
  AlertCircle,
  ArrowRight,
  CheckCheck,
  ClipboardList,
  Clock3,
  Landmark,
  Wallet,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../LiveBar";

const moneyRoles = ["admin", "principal", "bursar", "counter"];

/** Finance overview: one current-term picture, matching AdminPulse KPI & card system. */
export default async function FinanceOverviewPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff" || !moneyRoles.includes(me.principal.role ?? "")) redirect("/app");
  const canConfirmPayments = ["admin", "bursar"].includes(me.principal.role ?? "");

  const [collections, payments, petty, purchases, payroll] = await Promise.all([
    getCollections(),
    getPendingPayments(),
    getPettyOverview(),
    getPurchasesOverview(),
    getPayrollDashboard(),
  ]);

  const hasCollectionsError = Boolean(collections.error);
  const rows = hasCollectionsError ? [] : collections.collections;
  const billed = rows.reduce((sum, row) => sum + Number(row.billed_cents), 0);
  const confirmed = rows.reduce((sum, row) => sum + Number(row.paid_cents), 0);
  const awaitingValue = rows.reduce((sum, row) => sum + Number(row.pending_cents), 0);
  const outstanding = Math.max(0, billed - confirmed);
  const collectionRate = billed > 0 ? Math.round((confirmed / billed) * 100) : 0;
  const pendingPaymentCount = payments.error ? null : payments.summary.count;
  const pendingPetty = "error" in petty ? [] : petty.pending;
  const purchaseRequests = "error" in purchases ? [] : purchases.requests;
  const pendingPurchaseApprovals = purchaseRequests.filter((request) => request.state === "submitted").length;
  const termLabel = rows.find((row) => row.term_label)?.term_label ?? "Current term";
  const pettySpent = "error" in petty ? null : Number(petty.spentTermCents);
  const payrollDue = "error" in payroll ? null : payroll.grossDueCents;
  const openPurchaseCommitments = "error" in purchases ? null : Number(purchases.openTotalCents);

  return (
    <div className="grid min-w-0 gap-s5">
      <SerifHeader
        crumb={`Finances · ${termLabel}`}
        title={<>Finances, at a glance.</>}
        sub={`${termLabel} — billed fees, confirmed receipts, and commitments in one place.`}
        actions={<AppLiveBar />}
      />

      {hasCollectionsError ? (
        <EmptyState
          title="Term figures are unavailable"
          body={collections.error ?? "Try again when the school finance service is available."}
        />
      ) : (
        <section aria-label="Term fee position" className="grid grid-cols-1 gap-s3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            hot
            label="Billed this term"
            value={<Money cents={billed} />}
            note={`${termLabel} · ${rows.length} ${rows.length === 1 ? "class" : "classes"}`}
            icon={<WalletCards size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Confirmed receipts"
            value={<Money cents={confirmed} />}
            note={`${collectionRate}% of billed`}
            tone="ok"
            meter={{ value: collectionRate, ok: collectionRate >= 80 }}
            icon={<CheckCheck size={20} strokeWidth={1.8} />}
          />
          <KpiCard
            label="Pending confirmation"
            value={<Money cents={awaitingValue} />}
            note={payments.error ? "Queue unavailable" : `${pendingPaymentCount} ${pendingPaymentCount === 1 ? "receipt" : "receipts"} waiting`}
            tone={pendingPaymentCount ? "warn" : "neutral"}
            icon={<Clock3 size={20} strokeWidth={1.8} />}
          />
          <KpiCard
            label="Outstanding balance"
            value={<Money cents={outstanding} />}
            note="Billed less confirmed receipts"
            tone={outstanding > 0 ? "warn" : "ok"}
            icon={<AlertCircle size={20} strokeWidth={1.8} />}
          />
        </section>
      )}

      <section aria-label="Finance actions" className="grid gap-s3 sm:grid-cols-2 xl:grid-cols-4">
        <ButtonLink href="/app/money/collect" variant="primary" className="justify-between">
          Record payment <ArrowRight size={16} aria-hidden />
        </ButtonLink>
        {canConfirmPayments ? (
          <ButtonLink href="/app/reconcile" variant="secondary" className="justify-between">
            Confirmations{pendingPaymentCount ? ` (${pendingPaymentCount})` : ""} <ArrowRight size={16} aria-hidden />
          </ButtonLink>
        ) : (
          <ButtonLink href="/app/money/fees" variant="secondary" className="justify-between">
            Fee structures <ArrowRight size={16} aria-hidden />
          </ButtonLink>
        )}
        <ButtonLink href="/app/money/invoices" variant="secondary" className="justify-between">
          Learner balances <ArrowRight size={16} aria-hidden />
        </ButtonLink>
        <ButtonLink href="/app/reports" variant="secondary" className="justify-between">
          Fee reports <ArrowRight size={16} aria-hidden />
        </ButtonLink>
      </section>

      {!hasCollectionsError && rows.length > 0 ? (() => {
        const stackedItems = rows.slice(0, 8).map((row) => ({
          label: row.class,
          primary: Number(row.paid_cents),
          secondary: Math.max(0, Number(row.billed_cents) - Number(row.paid_cents)),
        }));
        const uncollectedAfterPending = Math.max(0, outstanding - awaitingValue);
        const slices = [
          { label: "Confirmed receipts", value: confirmed },
          { label: "Pending confirmation", value: awaitingValue },
          { label: "Uncollected balance", value: uncollectedAfterPending },
        ];
        const sliceTotal = slices.reduce((s, x) => s + x.value, 0);
        return (
          <div className="grid min-w-0 gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
            <Card className="min-w-0">
              <CardHead title="Collections by class" sub={`${termLabel} · confirmed solid, outstanding hatched`} />
              <SchoolhouseStackedChart
                items={stackedItems}
                title="Term collections"
                primaryLabel="Confirmed"
                secondaryLabel="Outstanding"
              />
            </Card>
            <Card className="min-w-0">
              <CardHead title="Term fee breakdown" sub={billed > 0 ? `${compactKes(billed)} total billed` : termLabel} />
              <div className="grid gap-s4">
                <StatisticDonut
                  slices={slices}
                  size={168}
                  thickness={20}
                  centerLabel="Collected"
                  centerValue={`${collectionRate}%`}
                />
                <DonutLegend slices={slices} total={sliceTotal} />
              </div>
            </Card>
          </div>
        );
      })() : null}

      <div className="grid min-w-0 gap-s5 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
        <Card className="min-w-0">
          <CardHead title="Collections by class" sub={`${termLabel} · progress against billed fees`} />
          {hasCollectionsError ? (
            <EmptyState title="Class totals are unavailable" body={collections.error ?? "Try again shortly."} />
          ) : (
            <DataTable
              columns={[
                { key: "class", title: "Class / stream" },
                { key: "billed", title: "Billed", align: "right" },
                { key: "confirmed", title: "Confirmed", align: "right" },
                { key: "balance", title: "Outstanding", align: "right" },
                { key: "progress", title: "Collected" },
              ]}
              rows={rows.map((row) => {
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
              empty={<EmptyState title="No fees billed for this term" body="Create class-specific fee structures, then apply them to learners." />}
            />
          )}
        </Card>

        <Card>
          <CardHead title="Money out & commitments" sub="Stated by each item's period" />
          <dl className="grid gap-s3">
            <div className="flex items-start justify-between gap-s3 border-b border-border pb-s3">
              <dt className="flex items-center gap-2 text-sm text-ink-700"><Landmark aria-hidden size={15} className="text-pine-700" />Payroll due · month</dt>
              <dd className="font-semibold text-ink-950">{payrollDue === null ? "Unavailable" : <Money cents={payrollDue} />}</dd>
            </div>
            <div className="flex items-start justify-between gap-s3 border-b border-border pb-s3">
              <dt className="flex items-center gap-2 text-sm text-ink-700"><Wallet aria-hidden size={15} className="text-pine-700" />Petty cash spent · term</dt>
              <dd className="font-semibold text-ink-950">{pettySpent === null ? "Unavailable" : <Money cents={pettySpent} />}</dd>
            </div>
            <div className="flex items-start justify-between gap-s3">
              <dt className="flex items-center gap-2 text-sm text-ink-700"><ClipboardList aria-hidden size={15} className="text-pine-700" />Open purchases</dt>
              <dd className="font-semibold text-ink-950">{openPurchaseCommitments === null ? "Unavailable" : <Money cents={openPurchaseCommitments} />}</dd>
            </div>
          </dl>
          <div className="mt-s4 flex flex-wrap gap-s3 border-t border-border pt-s4">
            <Link className="text-sm font-semibold text-pine-700 underline-offset-4 hover:underline" href="/app/money/payroll">Payroll →</Link>
            <Link className="text-sm font-semibold text-pine-700 underline-offset-4 hover:underline" href="/app/money/petty">Petty cash →</Link>
            <Link className="text-sm font-semibold text-pine-700 underline-offset-4 hover:underline" href="/app/money/purchases">Purchases →</Link>
          </div>
        </Card>
      </div>

      <Card>
        <CardHead title="Needs attention" sub="Queues that need a clear next action." />
        <div className="grid gap-s3 sm:grid-cols-3">
          <QueueLink href={canConfirmPayments ? "/app/reconcile" : undefined} label="Payments to confirm" count={pendingPaymentCount ?? 0} error={payments.error} />
          <QueueLink href="/app/money/petty" label="Petty cash decisions" count={pendingPetty.length} error={"error" in petty ? petty.error : undefined} />
          <QueueLink href="/app/money/purchases" label="Purchase approvals" count={pendingPurchaseApprovals} error={"error" in purchases ? purchases.error : undefined} />
        </div>
      </Card>
    </div>
  );
}

function QueueLink({ href, label, count, error }: { href?: string; label: string; count: number; error?: string }) {
  const content = (
    <>
      <span>
        <span className="block text-sm font-semibold text-ink-950">{label}</span>
        <span className="text-xs text-muted">{error ? "Queue unavailable" : count ? href ? "Review waiting items" : "Cash office to confirm" : "Nothing waiting"}</span>
      </span>
      <StatusPill tone={error ? "neutral" : count ? "warn" : "ok"}>{error ? "—" : count}</StatusPill>
    </>
  );
  const className = "flex min-h-14 items-center justify-between gap-3 rounded-sm border border-border bg-surface px-s4 py-s3 transition-[background-color,border-color] duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pine-500";
  return href
    ? <Link href={href} className={`${className} hover:border-paper-400 hover:bg-paper-50`}>{content}</Link>
    : <div className={className}>{content}</div>;
}
