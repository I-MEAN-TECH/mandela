import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ClipboardList, Wallet } from "lucide-react";
import {
  getCollections,
  getPayrollDashboard,
  getPendingPayments,
  getPettyOverview,
  getPurchasesOverview,
  getTerms,
  requireBootstrap,
  requireSession,
} from "@/lib/api";
import {
  Card,
  CardHead,
  DataTable,
  DonutLegend,
  EmptyState,
  Money,
  SerifHeader,
  StatisticDonut,
  StatusPill,
  compactKes,
} from "@mandela/ui";
import { AppLiveBar } from "../LiveBar";
import { ClassCollectionsCard } from "./ClassCollectionsCard";
import { TermSelector } from "./invoices/InvoicesClient";
import { billedCollectionSplit, formatFinanceKes, formatPayrollMonth, pendingPaymentSnapshot } from "./financeOverview";

const moneyRoles = ["admin", "principal", "bursar", "counter"];

/** Finance overview: compact chart-first 2-row Schoolhouse bento. */
export default async function FinanceOverviewPage({ searchParams }: { searchParams?: Promise<{ termId?: string }> }) {
  const me = await requireSession();
  const boot = await requireBootstrap();
  const role = me.principal.kind === "staff" ? me.principal.role ?? "" : "";
  if (me.principal.kind !== "staff" || !moneyRoles.includes(role)) redirect("/app");
  if (!(boot.nav[role] ?? []).includes("Finances")) redirect("/app");
  const canConfirmPayments = ["admin", "bursar"].includes(me.principal.role ?? "");
  const [termData, params] = await Promise.all([getTerms(), searchParams ?? Promise.resolve({} as { termId?: string })]);
  const terms = "error" in termData ? [] : termData.terms;
  const requestedId = params.termId && /^\d+$/.test(params.termId) ? Number(params.termId) : undefined;
  const selectedTerm = terms.find((term) => term.id === requestedId) ?? terms.find((term) => term.is_current) ??
    [...terms].sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0];

  const [collections, payments, petty, purchases, payroll] = await Promise.all([
    getCollections(selectedTerm?.id),
    getPendingPayments(),
    getPettyOverview(),
    getPurchasesOverview(),
    getPayrollDashboard(),
  ]);

  const hasCollectionsError = Boolean(collections.error);
  const rows = hasCollectionsError ? [] : collections.collections;
  const billed = rows.reduce((sum, row) => sum + Number(row.billed_cents), 0);
  const confirmed = rows.reduce((sum, row) => sum + Number(row.paid_cents), 0);
  const split = billedCollectionSplit(billed, confirmed);
  const outstanding = split.outstandingCents;
  const collectionRate = split.collectionRate;
  const pendingTotals = pendingPaymentSnapshot(payments.error ? null : payments.summary);
  const pendingPaymentCount = pendingTotals?.count ?? null;
  const unconfirmedPaymentCents = pendingTotals?.amountCents ?? null;
  const pendingPetty = "error" in petty ? [] : petty.pending;
  const purchaseRequests = "error" in purchases ? [] : purchases.requests;
  const pendingPurchaseApprovals = purchaseRequests.filter((request) => request.state === "submitted").length;
  const hasSelectedTerm = !hasCollectionsError && Boolean(selectedTerm || rows.some((row) => row.term_label));
  const termLabel = hasCollectionsError ? "Term totals unavailable" : selectedTerm && hasSelectedTerm
    ? `${selectedTerm.label} (${selectedTerm.year})` : rows.find((row) => row.term_label)?.term_label ?? "No configured term";
  const pettySpent = "error" in petty ? null : Number(petty.spentTermCents);
  const payrollDue = "error" in payroll ? null : Number(payroll.grossDueCents);
  const payrollPeriod = "error" in payroll ? "Payroll period unavailable" : formatPayrollMonth(payroll.month);
  const openPurchaseCommitments = "error" in purchases ? null : Number(purchases.openTotalCents);
  const donutSlices = [
    { label: "Confirmed against billed", value: split.confirmedAppliedCents },
    { label: "Outstanding", value: outstanding },
  ];
  const donutTotal = donutSlices.reduce((s, x) => s + x.value, 0);

  return (
    <div className="grid min-w-0 gap-3.5">
      <SerifHeader
        crumb={`Finances · ${termLabel}`}
        title="Finances, at a glance."
        sub={hasCollectionsError ? "Term collection figures could not be loaded." : hasSelectedTerm ? `${termLabel} · confirmed collections and finance work awaiting action.` : "Configure a term to view billed fees and collections."}
        actions={<div className="flex flex-wrap items-center gap-2">
          {selectedTerm && terms.length > 1 ? <TermSelector basePath="/app/money" currentTermId={selectedTerm.id}
            terms={terms.map((term) => ({ id: term.id, label: term.label, year: term.year, active: term.is_current }))} /> : null}
          <AppLiveBar />
        </div>}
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
            <p className="text-[13px] font-medium text-muted">Confirmed against fees</p>
            <p className="numeral mt-1 text-[28px] font-bold tracking-[-0.02em] text-ink-950 md:text-[30px]">
              {hasSelectedTerm ? <Money cents={confirmed} /> : "—"}
            </p>
            <div className="mt-1.5">
              <span className="inline-flex items-center rounded-pill bg-ok-bg px-2 py-0.5 text-[11px] font-semibold text-ok">
                {!hasSelectedTerm ? "No configured term" : billed > 0 ? `${collectionRate}% of billed` : "No fees billed yet"}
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
                    {hasSelectedTerm ? formatFinanceKes(billed) : "—"}
                  </b>
                </div>
                <div className="rounded-[12px] bg-surface p-2.5">
                  <span className="block text-[11px] text-muted">Pending · all dates</span>
                  <b className="numeral mt-1 block truncate text-[13px] font-bold text-warn">
                    {unconfirmedPaymentCents === null ? "Unavailable" : formatFinanceKes(unconfirmedPaymentCents)}
                  </b>
                </div>
                <div className="rounded-[12px] bg-surface p-2.5">
                  <span className="block text-[11px] text-muted">Balance</span>
                  <b className="numeral mt-1 block truncate text-[13px] font-bold text-ink-950">
                    {hasSelectedTerm ? formatFinanceKes(outstanding) : "—"}
                  </b>
                </div>
              </div>
            </div>
          </Card>

          {/* Col 2: amounts shown with their own period and state */}
          <Card className="flex min-w-0 flex-col">
            <CardHead title="Finance activity" sub="Amounts keep their own period and status" />
            <div className="grid flex-1 grid-cols-2 gap-2.5">
              <FinanceValue label="Awaiting confirmation" value={unconfirmedPaymentCents === null ? "Unavailable" : formatFinanceKes(unconfirmedPaymentCents)} detail={pendingPaymentCount === null ? "Payment queue unavailable" : `${pendingPaymentCount} pending · all dates`} />
              <FinanceValue href="/app/money/payroll" label="Payroll due" value={payrollDue === null ? "Unavailable" : formatFinanceKes(payrollDue)} detail={payrollPeriod} />
              <FinanceValue label="Petty cash spent" value={pettySpent === null ? "Unavailable" : formatFinanceKes(pettySpent)} detail="Active term" />
              <FinanceValue label="Open purchase orders" value={openPurchaseCommitments === null ? "Unavailable" : formatFinanceKes(openPurchaseCommitments)} detail={openPurchaseCommitments === null ? "Purchase data unavailable" : `${pendingPurchaseApprovals} awaiting approval`} />
            </div>
          </Card>

          {/* Col 3: Compact Fee Split Donut (side-by-side with legend) + Term Target */}
          <Card className="flex min-w-0 flex-col justify-between gap-3 md:col-span-2 xl:col-span-1">
            <CardHead title="Billed fee position" sub={billed > 0 ? `${compactKes(billed)} total billed · ${termLabel}` : termLabel} />
            {billed > 0 ? (
              <div className="grid items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
                <StatisticDonut
                  slices={donutSlices}
                  size={112}
                  thickness={14}
                  centerLabel="Billed"
                  centerValue={compactKes(billed)}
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
                <span className="font-semibold text-ink-950">Collected against billed</span>
                <span className="numeral font-semibold text-muted">{collectionRate}%</span>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-pill bg-paper-200"
                role="progressbar"
                aria-label="Collected against billed"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(collectionRate, 100)}
              >
                <div className="h-full rounded-pill bg-ink-950" style={{ width: `${Math.min(collectionRate, 100)}%` }} />
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Row 2: Queues & Outflows left + Class Collections Chart & Table right */}
      <div className="grid min-w-0 grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2.25fr)]">
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <CardHead title="Queues & approvals" sub="Needs review or sign-off" />
            <div className="grid gap-2">
              <QueueRow
                href={canConfirmPayments ? "/app/reconcile" : undefined}
                icon={<Wallet size={15} aria-hidden />}
                label="Payments to confirm"
                meta={payments.error ? "Unavailable" : pendingPaymentCount ? `${formatFinanceKes(unconfirmedPaymentCents ?? 0)} · all dates` : "All clear"}
                count={pendingPaymentCount ?? 0}
                error={payments.error}
              />
              <QueueRow
                href="/app/money/petty"
                icon={<Wallet size={15} aria-hidden />}
                label="Petty cash decisions"
                meta={pettySpent === null ? "Unavailable" : `${formatFinanceKes(pettySpent)} spent in active term`}
                count={pendingPetty.length}
                error={"error" in petty ? petty.error : undefined}
              />
              <QueueRow
                href="/app/money/purchases"
                icon={<ClipboardList size={15} aria-hidden />}
                label="Purchase approvals"
                meta={openPurchaseCommitments === null ? "Unavailable" : `${formatFinanceKes(openPurchaseCommitments)} open`}
                count={pendingPurchaseApprovals}
                error={"error" in purchases ? purchases.error : undefined}
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border pt-3">
              <Link
                href={selectedTerm ? `/app/money/invoices?termId=${selectedTerm.id}` : "/app/money/invoices"}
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

        <ClassCollectionsCard
          termLabel={termLabel}
          rows={rows}
          error={hasCollectionsError ? (collections.error ?? "Try again shortly.") : undefined}
        />
      </div>
    </div>
  );
}

function FinanceValue({ href, label, value, detail }: { href?: string; label: string; value: string; detail: string }) {
  const content = (
    <>
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <p className="numeral mt-1 truncate text-[16px] font-bold text-ink-950">{value}</p>
      <p className="mt-1 truncate text-[11px] text-muted">{detail}</p>
    </>
  );
  const className = "block min-w-0 rounded-[12px] bg-paper-50 p-3";
  return href ? (
    <Link href={href} className={`${className} transition-colors hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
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
