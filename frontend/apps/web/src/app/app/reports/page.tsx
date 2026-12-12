import {
  requireSession,
  requireBootstrap,
  getCollections,
  getInvoices,
  getPayments,
  getPayrollDashboard,
  getPettyOverview,
  getPurchasesOverview,
} from "@/lib/api";
import {
  Card,
  CardHead,
  DonutLegend,
  EmptyState,
  KpiCard,
  Meter,
  Money,
  SchoolhouseStackedChart,
  SerifHeader,
  StatisticDonut,
  StatusPill,
  compactKes,
} from "@mandela/ui";
import { AlertCircle, CheckCheck, WalletCards } from "lucide-react";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { noun } from "@/lib/plural";
import { AppLiveBar } from "../LiveBar";
import { TermSelector } from "../money/invoices/InvoicesClient";
import { ClassReportCard, DefaultersReportCard, PrintReportButton } from "./ReportsClient";

/** Reports — board-ready term financial report: collections, cash position, class breakdown, defaulters, and channel mix. */
export default async function ReportsPage({ searchParams }: { searchParams?: Promise<{ termId?: string }> }) {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff" || !["admin", "principal", "bursar", "counter"].includes(me.principal.role ?? "")) redirect("/app");

  const resolved = searchParams ? await searchParams : {};
  const requestedTermId = resolved?.termId && /^\d+$/.test(resolved.termId) ? Number(resolved.termId) : undefined;

  const [collections, payments, invoices, petty, purchases, payrollDash] = await Promise.all([
    getCollections(),
    getPayments({ page: 0, pageSize: 100 }),
    getInvoices(requestedTermId),
    getPettyOverview(),
    getPurchasesOverview(),
    getPayrollDashboard(),
  ]);

  const invoiceRows = "error" in invoices ? [] : invoices.rows;
  const terms = "error" in invoices ? [] : (invoices.terms ?? []);
  const activeTermId = "error" in invoices ? undefined : invoices.termId;
  const termLabel = "error" in invoices ? "Current term" : invoices.term;

  // When viewing a specific past term, derive class totals from that term's invoice ledger; otherwise use collections.
  const isPastTerm = Boolean(requestedTermId && terms.some((t) => t.id === requestedTermId && !t.active));
  const classRows = isPastTerm
    ? Object.values(
        invoiceRows.reduce<Record<string, { class: string; billed_cents: string; paid_cents: string }>>((acc, r) => {
          const key = r.class_name ?? "Unassigned";
          const cur = (acc[key] ??= { class: key, billed_cents: "0", paid_cents: "0" });
          cur.billed_cents = String(Number(cur.billed_cents) + Number(r.billed_cents));
          cur.paid_cents = String(Number(cur.paid_cents) + Number(r.paid_cents));
          return acc;
        }, {}),
      )
    : collections.collections;

  const billed = classRows.reduce((s, c) => s + Number(c.billed_cents), 0);
  const paid = classRows.reduce((s, c) => s + Number(c.paid_cents), 0);
  const rate = billed > 0 ? Math.round((paid / billed) * 100) : 0;

  const pettySpent = "error" in petty ? 0 : Number(petty.spentTermCents);
  const openPos = "error" in purchases ? 0 : Number(purchases.openTotalCents);
  const payrollMonthly = "error" in payrollDash ? 0 : Number(payrollDash.grossDueCents ?? 0);

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title={<>The term, in numbers.</>}
        sub={`${termLabel} · Billed vs collected by class, outstanding accounts, and cash position — board-ready.`}
        actions={
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {terms.length > 1 && activeTermId ? (
              <TermSelector terms={terms} currentTermId={activeTermId} basePath="/app/reports" />
            ) : null}
            <PrintReportButton />
            <ButtonLink href="/app/money/invoices" variant="secondary" size="sm">
              Invoices &amp; statements
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        {collections.error && !isPastTerm ? (
          <EmptyState title="Term totals are unavailable" body={collections.error} />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard
              hot
              label="Billed this term"
              value={<Money cents={billed} />}
              note={`${classRows.length} ${noun(classRows.length, "class", "classes")} · ${termLabel}`}
              icon={<WalletCards size={18} strokeWidth={1.9} />}
            />
            <KpiCard
              label="Collected"
              tone="ok"
              value={<Money cents={paid} />}
              note={`${rate}% of billed`}
              icon={<CheckCheck size={18} strokeWidth={1.9} />}
            />
            <KpiCard
              label="Gap"
              tone={billed - paid > 0 ? "danger" : "ok"}
              value={<Money cents={Math.max(billed - paid, 0)} />}
              note="Still with guardians"
              icon={<AlertCircle size={18} strokeWidth={1.9} />}
            />
          </div>
        )}

        {classRows.length > 0 ? (
          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
            <Card className="min-w-0">
              <CardHead title="Billed vs collected by class" sub="Confirmed solid, remaining gap hatched" />
              <SchoolhouseStackedChart
                items={classRows.slice(0, 8).map((c) => ({
                  label: c.class,
                  primary: Number(c.paid_cents),
                  secondary: Math.max(0, Number(c.billed_cents) - Number(c.paid_cents)),
                }))}
                title="Term fees"
                primaryLabel="Collected"
                secondaryLabel="Gap"
              />
            </Card>

            <div className="flex min-w-0 flex-col gap-3.5">
              <Card className="min-w-0">
                <CardHead title="Collection split" sub={billed > 0 ? `${compactKes(billed)} billed` : termLabel} />
                <div className="grid items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
                  <StatisticDonut
                    slices={[
                      { label: "Collected", value: paid },
                      { label: "Outstanding", value: Math.max(0, billed - paid) },
                    ]}
                    size={112}
                    thickness={14}
                    centerLabel="Collected"
                    centerValue={`${rate}%`}
                  />
                  <DonutLegend
                    slices={[
                      { label: "Collected", value: paid },
                      { label: "Outstanding", value: Math.max(0, billed - paid) },
                    ]}
                    total={paid + Math.max(0, billed - paid)}
                  />
                </div>
              </Card>

              <Card className="min-w-0">
                <CardHead title="Term cash position & mix" sub="Fee inflows vs school commitments" />
                <div className="mb-3 grid grid-cols-3 gap-2">
                  <div className="rounded-[10px] border border-border bg-paper-50 p-2.5">
                    <span className="block text-[11px] text-muted">Petty spent</span>
                    <span className="mt-0.5 block text-[13px] font-bold tabular-nums text-ink-950">
                      <Money cents={pettySpent} />
                    </span>
                  </div>
                  <div className="rounded-[10px] border border-border bg-paper-50 p-2.5">
                    <span className="block text-[11px] text-muted">Open POs</span>
                    <span className="mt-0.5 block text-[13px] font-bold tabular-nums text-ink-950">
                      <Money cents={openPos} />
                    </span>
                  </div>
                  <div className="rounded-[10px] border border-border bg-paper-50 p-2.5">
                    <span className="block text-[11px] text-muted">Payroll / mo</span>
                    <span className="mt-0.5 block text-[13px] font-bold tabular-nums text-ink-950">
                      <Money cents={payrollMonthly} />
                    </span>
                  </div>
                </div>
                <MethodMix payments={payments.payments} />
              </Card>
            </div>
          </div>
        ) : null}

        <ClassReportCard rows={classRows} />
        {!("error" in invoices) ? <DefaultersReportCard rows={invoiceRows} termId={activeTermId} /> : null}
      </div>
    </div>
  );
}

const METHOD_LABELS: Record<string, string> = {
  mpesa: "M-Pesa",
  bank: "Bank",
  cash: "Cash",
  cheque: "Cheque",
};

function MethodMix({ payments }: { payments: { method: string; amount_cents: string }[] }) {
  const byMethod = new Map<string, number>();
  for (const p of payments) {
    byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + Number(p.amount_cents));
  }
  const rows = [...byMethod.entries()].sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, [, v]) => s + v, 0);
  if (rows.length === 0) return <p className="text-[13px] text-muted">No receipts yet.</p>;
  return (
    <div className="grid gap-2">
      {rows.map(([method, cents]) => {
        const pct = total > 0 ? Math.round((cents / total) * 100) : 0;
        return (
          <div key={method} className="grid gap-1 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink-950">{METHOD_LABELS[method] ?? method}</span>
              <span className="inline-flex items-center gap-1.5 tabular-nums text-muted">
                <Money cents={cents} />
                <StatusPill tone="neutral">{pct}%</StatusPill>
              </span>
            </div>
            <Meter value={pct} ok={pct >= 25} />
          </div>
        );
      })}
    </div>
  );
}
