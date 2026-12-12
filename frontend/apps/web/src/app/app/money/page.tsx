import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ClipboardList, Landmark, Wallet } from "lucide-react";
import {
  getCollections,
  getPayrollDashboard,
  getPendingPayments,
  getPettyOverview,
  getPurchasesOverview,
  requireBootstrap,
  requireSession,
} from "@/lib/api";
import {
  Card,
  CardHead,
  DataTable,
  DonutLegend,
  EmptyState,
  Meter,
  Money,
  RadialGauge,
  SchoolhouseStackedChart,
  SerifHeader,
  StatisticDonut,
  StatusPill,
  compactKes,
} from "@mandela/ui";
import { AppLiveBar } from "../LiveBar";

const moneyRoles = ["admin", "principal", "bursar", "counter"];

/** Finance overview: compact chart-first 2-row Schoolhouse bento. */
export default async function FinanceOverviewPage() {
  const me = await requireSession();
  await requireBootstrap();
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
  const pendingRate = billed > 0 ? Math.min(100, Math.round((awaitingValue / billed) * 100)) : 0;
  const pendingPaymentCount = payments.error ? null : payments.summary.count;
  const pendingPetty = "error" in petty ? [] : petty.pending;
  const purchaseRequests = "error" in purchases ? [] : purchases.requests;
  const pendingPurchaseApprovals = purchaseRequests.filter((request) => request.state === "submitted").length;
  const termLabel = rows.find((row) => row.term_label)?.term_label ?? "Current term";
  const pettySpent = "error" in petty ? null : Number(petty.spentTermCents);
  const payrollDue = "error" in payroll ? null : Number(payroll.grossDueCents);
  const openPurchaseCommitments = "error" in purchases ? null : Number(purchases.openTotalCents);
  const commitmentsTotal = (pettySpent ?? 0) + (openPurchaseCommitments ?? 0);
  const commitmentsPct = billed > 0 ? Math.min(100, Math.round((commitmentsTotal / billed) * 100)) : 0;
  const payrollPct = billed > 0 && payrollDue !== null ? Math.min(100, Math.round((payrollDue / billed) * 100)) : 0;

  const uncollectedAfterPending = Math.max(0, outstanding - awaitingValue);
  const donutSlices = [
    { label: "Confirmed", value: confirmed },
    { label: "Pending", value: awaitingValue },
    { label: "Uncollected", value: uncollectedAfterPending },
  ];
  const donutTotal = donutSlices.reduce((s, x) => s + x.value, 0);

  return (
    <div className="grid min-w-0 gap-3.5">
      <SerifHeader
        crumb={`Finances · ${termLabel}`}
        title="Finances, at a glance."
        sub={`${termLabel} — live collections, fee split, outflows, and queues.`}
        actions={<AppLiveBar />}
      />

      {hasCollectionsError ? (
        <EmptyState
          title="Term figures are unavailable"
          body={collections.error ?? "Try again when the school finance service is available."}
        />
      ) : (
        /* Row 1: 3-column compact bento */
        <div className="grid min-w-0 grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)]">
          {/* Col 1: Hero Finance Card */}
          <Card className="flex min-w-0 flex-col">
            <p className="text-[13px] font-medium text-muted">Confirmed receipts</p>
            <p className="numeral mt-1 text-[28px] font-bold tracking-[-0.02em] text-ink-950 md:text-[30px]">
              <Money cents={confirmed} />
            </p>
            <div className="mt-1.5">
              <span className="inline-flex items-center rounded-pill bg-ok-bg px-2 py-0.5 text-[11px] font-semibold text-ok">
                {billed > 0 ? `${collectionRate}% of billed` : "No fees billed yet"}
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
                href={canConfirmPayments ? "/app/reconcile" : "/app/money/fees"}
                className="flex h-11 items-center justify-center rounded-[var(--radius-sm)] bg-paper-100 px-3 text-[13px] font-semibold text-ink-950 transition-colors hover:bg-paper-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
              >
                {canConfirmPayments
                  ? `Confirm${pendingPaymentCount ? ` (${pendingPaymentCount})` : ""}`
                  : "Fee structures"}
              </Link>
            </div>

            <div className="mt-auto rounded-[var(--radius-sm)] bg-paper-50 p-3">
              <p className="text-[12px] font-medium text-muted">
                {termLabel} · {rows.length} {rows.length === 1 ? "class" : "classes"}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div className="rounded-[12px] bg-surface p-2.5">
                  <span className="block text-[11px] text-muted">Billed</span>
                  <b className="numeral mt-1 block truncate text-[13px] font-bold text-ink-950">
                    {compactKes(billed)}
                  </b>
                </div>
                <div className="rounded-[12px] bg-surface p-2.5">
                  <span className="block text-[11px] text-muted">Pending</span>
                  <b className="numeral mt-1 block truncate text-[13px] font-bold text-warn">
                    {compactKes(awaitingValue)}
                  </b>
                </div>
                <div className="rounded-[12px] bg-surface p-2.5">
                  <span className="block text-[11px] text-muted">Balance</span>
                  <b className="numeral mt-1 block truncate text-[13px] font-bold text-ink-950">
                    {compactKes(outstanding)}
                  </b>
                </div>
              </div>
            </div>
          </Card>

          {/* Col 2: 2x2 Pie / Radial Health Rings */}
          <Card className="flex min-w-0 flex-col">
            <CardHead title="Finance rings" sub="Live ratios across inflows & outflows" />
            <div className="grid flex-1 grid-cols-2 gap-2.5">
              <RadialGauge
                label="Collected"
                value={billed > 0 ? `${collectionRate}%` : "—"}
                sub={`${compactKes(confirmed)} paid`}
                pct={collectionRate}
                tone={collectionRate >= 80 ? "ok" : "accent"}
              />
              <RadialGauge
                label="Pending"
                value={pendingPaymentCount === null ? "—" : String(pendingPaymentCount)}
                sub={`${compactKes(awaitingValue)} waiting`}
                pct={pendingPaymentCount ? Math.max(12, pendingRate) : 0}
                tone={pendingPaymentCount ? "warn" : "ok"}
              />
              <RadialGauge
                label="Payroll · mo"
                value={payrollDue === null ? "—" : compactKes(payrollDue)}
                sub="Monthly due"
                pct={payrollPct}
                tone="ink"
              />
              <RadialGauge
                label="Outflows"
                value={compactKes(commitmentsTotal)}
                sub="Petty + open POs"
                pct={commitmentsPct}
                tone="accent"
              />
            </div>
          </Card>

          {/* Col 3: Compact Fee Split Donut (side-by-side with legend) + Term Target */}
          <Card className="flex min-w-0 flex-col justify-between gap-3 md:col-span-2 xl:col-span-1">
            <CardHead title="Fee breakdown" sub={billed > 0 ? `${compactKes(billed)} total billed` : termLabel} />
            {billed > 0 ? (
              <div className="grid items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
                <StatisticDonut
                  slices={donutSlices}
                  size={112}
                  thickness={14}
                  centerLabel="Collected"
                  centerValue={`${collectionRate}%`}
                />
                <DonutLegend slices={donutSlices} total={donutTotal} />
              </div>
            ) : (
              <div className="flex flex-1 flex-col justify-center rounded-[var(--radius-sm)] bg-paper-50 p-4 text-center">
                <p className="text-[13px] font-semibold text-ink-950">No fees billed yet</p>
                <p className="mt-1 text-[12px] text-muted">Set up fee structures or bill learners to see the split.</p>
                <Link
                  href="/app/money/fees"
                  className="mx-auto mt-3 inline-flex h-9 items-center justify-center rounded-[10px] bg-ink-950 px-3.5 text-[12px] font-semibold text-bg transition-opacity hover:opacity-90"
                >
                  Open fee structures
                </Link>
              </div>
            )}
            <div className="rounded-[12px] bg-paper-50 px-3 py-2.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-ink-950">Term collection target</span>
                <span className="numeral font-semibold text-muted">{collectionRate}%</span>
              </div>
              <Meter value={collectionRate} className="mt-2" />
            </div>
          </Card>
        </div>
      )}

      {/* Row 2: Queues & Outflows left + Class Collections Chart & Table right */}
      <div className="grid min-w-0 grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2.25fr)]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <CardHead title="Queues & outflows" sub="Needs review or sign-off" />
            <div className="grid gap-2">
              <QueueRow
                href={canConfirmPayments ? "/app/reconcile" : undefined}
                icon={<Wallet size={15} aria-hidden />}
                label="Payments to confirm"
                meta={payments.error ? "Unavailable" : pendingPaymentCount ? `${compactKes(awaitingValue)} waiting` : "All clear"}
                count={pendingPaymentCount ?? 0}
                error={payments.error}
              />
              <QueueRow
                href="/app/money/petty"
                icon={<Wallet size={15} aria-hidden />}
                label="Petty cash decisions"
                meta={pettySpent === null ? "Unavailable" : `${compactKes(pettySpent)} spent this term`}
                count={pendingPetty.length}
                error={"error" in petty ? petty.error : undefined}
              />
              <QueueRow
                href="/app/money/purchases"
                icon={<ClipboardList size={15} aria-hidden />}
                label="Purchase approvals"
                meta={openPurchaseCommitments === null ? "Unavailable" : `${compactKes(openPurchaseCommitments)} open`}
                count={pendingPurchaseApprovals}
                error={"error" in purchases ? purchases.error : undefined}
              />
              <QueueRow
                href="/app/money/payroll"
                icon={<Landmark size={15} aria-hidden />}
                label="Payroll"
                meta={payrollDue === null ? "Unavailable" : `${compactKes(payrollDue)} due this month`}
                count={0}
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <Link
                href="/app/money/invoices"
                className="flex min-h-[42px] items-center justify-between gap-1 rounded-[12px] border border-border bg-paper-50 px-3 text-[12.5px] font-semibold text-ink-950 transition-colors hover:bg-paper-100"
              >
                <span>Invoices</span>
                <ArrowRight size={13} aria-hidden className="text-muted" />
              </Link>
              <Link
                href="/app/reports"
                className="flex min-h-[42px] items-center justify-between gap-1 rounded-[12px] border border-border bg-paper-50 px-3 text-[12.5px] font-semibold text-ink-950 transition-colors hover:bg-paper-100"
              >
                <span>Fee reports</span>
                <ArrowRight size={13} aria-hidden className="text-muted" />
              </Link>
            </div>
          </Card>
        </div>

        <Card className="min-w-0">
          <CardHead title="Collections by class" sub={`${termLabel} · chart and class ledger`} />
          {hasCollectionsError ? (
            <EmptyState title="Class totals are unavailable" body={collections.error ?? "Try again shortly."} />
          ) : rows.length === 0 ? (
            <EmptyState title="No fees billed for this term" body="Create class-specific fee structures, then apply them to learners." />
          ) : (
            <div className="grid gap-3.5">
              <SchoolhouseStackedChart
                items={rows.slice(0, 8).map((row) => ({
                  label: row.class,
                  primary: Number(row.paid_cents),
                  secondary: Math.max(0, Number(row.billed_cents) - Number(row.paid_cents)),
                }))}
                title="By class"
                primaryLabel="Confirmed"
                secondaryLabel="Outstanding"
                heightClass="h-[100px]"
              />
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
              />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function QueueRow({
  href,
  icon,
  label,
  meta,
  count,
  error,
}: {
  href?: string;
  icon: React.ReactNode;
  label: string;
  meta: string;
  count: number;
  error?: string;
}) {
  const inner = (
    <>
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border border-border bg-surface text-ink-950">
          {icon}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold text-ink-950">{label}</span>
          <span className="block truncate text-[11px] text-muted">{meta}</span>
        </span>
      </span>
      <StatusPill tone={error ? "neutral" : count > 0 ? "warn" : "ok"}>
        {error ? "—" : count > 0 ? `${count}` : "Clear"}
      </StatusPill>
    </>
  );
  const cls =
    "flex min-h-[50px] items-center justify-between gap-2 rounded-[12px] border border-border bg-paper-50 px-3 py-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2";
  return href ? (
    <Link href={href} className={`${cls} hover:bg-paper-100`}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}
