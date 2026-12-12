import { requireSession, requireBootstrap, getCollections, getInvoices, getPayments } from "@/lib/api";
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
  compactKes,
} from "@mandela/ui";
import { AlertCircle, CheckCheck, WalletCards } from "lucide-react";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { noun } from "@/lib/plural";
import { AppLiveBar } from "../LiveBar";
import { ClassReportCard, DefaultersReportCard } from "./ReportsClient";

/** Reports — the bursar's term report: billed vs collected, class breakdown, defaulters, and payment mix. */
export default async function ReportsPage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff" || !["admin", "principal", "bursar", "counter"].includes(me.principal.role ?? "")) redirect("/app");

  const [collections, payments, invoices] = await Promise.all([
    getCollections(),
    getPayments({ page: 0, pageSize: 100 }),
    getInvoices(),
  ]);
  const billed = collections.collections.reduce((s, c) => s + Number(c.billed_cents), 0);
  const paid = collections.collections.reduce((s, c) => s + Number(c.paid_cents), 0);
  const rate = billed > 0 ? Math.round((paid / billed) * 100) : 0;
  const invoiceRows = "error" in invoices ? [] : invoices.rows;

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title={<>The term, in numbers.</>}
        sub="Billed vs collected by class, outstanding accounts, and payment mix — board-ready."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/money/invoices" variant="secondary" size="sm">
              Invoices &amp; statements
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        {collections.error ? (
          <EmptyState title="Term totals are unavailable" body={collections.error} />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <KpiCard
              hot
              label="Billed this term"
              value={<Money cents={billed} />}
              note={`${collections.collections.length} ${noun(collections.collections.length, "class", "classes")}`}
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

        {!collections.error && collections.collections.length > 0 ? (
          <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
            <Card className="min-w-0">
              <CardHead title="Billed vs collected by class" sub="Confirmed solid, remaining gap hatched" />
              <SchoolhouseStackedChart
                items={collections.collections.slice(0, 8).map((c) => ({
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
                <CardHead title="Collection split" sub={billed > 0 ? `${compactKes(billed)} billed` : "Current term"} />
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
                <CardHead title="Payment mix" sub={`Latest ${payments.payments.length} receipts by channel`} />
                <MethodMix payments={payments.payments} />
              </Card>
            </div>
          </div>
        ) : null}

        {!collections.error ? <ClassReportCard rows={collections.collections} /> : null}
        {!("error" in invoices) ? <DefaultersReportCard rows={invoiceRows} /> : null}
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
    <div className="grid gap-2.5">
      {rows.map(([method, cents]) => {
        const pct = total > 0 ? Math.round((cents / total) * 100) : 0;
        return (
          <div key={method} className="grid gap-1 text-[12.5px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink-950">{METHOD_LABELS[method] ?? method}</span>
              <span className="tabular-nums text-muted">
                <Money cents={cents} /> · {pct}%
              </span>
            </div>
            <Meter value={pct} ok={pct >= 25} />
          </div>
        );
      })}
    </div>
  );
}
