import { requireSession, requireBootstrap, getCollections, getPayments } from "@/lib/api";
import { Card, CardHead, DataTable, DonutLegend, EmptyState, KpiCard, Money, SchoolhouseStackedChart, SerifHeader, StatisticDonut, compactKes } from "@mandela/ui";
import { AlertCircle, CheckCheck, WalletCards } from "lucide-react";
import { redirect } from "next/navigation";
import { noun } from "@/lib/plural";
import { AppLiveBar } from "../LiveBar";
import { FeeReportPdfButton } from "./FeeReportPdfButton";

/** Reports — the bursar's term report: billed vs collected, print-ready. */
export default async function ReportsPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff" || !["admin", "principal", "bursar", "counter"].includes(me.principal.role ?? "")) redirect("/app");

  const [collections, payments] = await Promise.all([getCollections(), getPayments()]);
  const billed = collections.collections.reduce((s, c) => s + Number(c.billed_cents), 0);
  const paid = collections.collections.reduce((s, c) => s + Number(c.paid_cents), 0);
  const rate = billed > 0 ? Math.round((paid / billed) * 100) : 0;

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title={<>The term, in numbers.</>}
        sub="Billed vs collected by class — the report you can hand to the board."
        actions={<AppLiveBar />}
      />

      <div className="mt-s7 grid gap-s3h">
        {collections.error ? <EmptyState title="Term totals are unavailable" body={collections.error} /> : <div className="grid gap-s3h sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard hot label="Billed this term" value={<Money cents={billed} />} note={`${collections.collections.length} ${noun(collections.collections.length, "class", "classes")}`} icon={<WalletCards size={18} strokeWidth={1.9} />} />
          <KpiCard label="Collected" tone="ok" value={<Money cents={paid} />} note={`${rate}% of billed`} icon={<CheckCheck size={20} strokeWidth={1.8} />} />
          <KpiCard label="Gap" tone={billed - paid > 0 ? "danger" : "ok"} value={<Money cents={Math.max(billed - paid, 0)} />} note="still with guardians" icon={<AlertCircle size={20} strokeWidth={1.8} />} />
        </div>}

        {!collections.error && collections.collections.length > 0 ? (
          <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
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
            <Card className="min-w-0">
              <CardHead title="Collection split" sub={billed > 0 ? `${compactKes(billed)} billed` : "Current term"} />
              <div className="grid gap-s4">
                <StatisticDonut
                  slices={[
                    { label: "Collected", value: paid },
                    { label: "Outstanding", value: Math.max(0, billed - paid) },
                  ]}
                  size={168}
                  thickness={20}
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
          </div>
        ) : null}

        <Card>
          <CardHead
            title="Collections by class"
            sub="Full term, all classes — download it as a PDF for the board or the file."
            action={<FeeReportPdfButton />}
          />
          {collections.error ? (
            <EmptyState title="Finance report unavailable" body={collections.error} />
          ) : collections.collections.length === 0 ? (
            <EmptyState title="No fee items yet" body="Reports fill in once fee items are billed." />
          ) : (
            <DataTable
              columns={[
                { key: "class", title: "Class" },
                { key: "billed", title: "Billed", align: "right" },
                { key: "paid", title: "Paid", align: "right" },
                { key: "gap", title: "Gap", align: "right" },
                { key: "rate", title: "Rate", align: "right" },
              ]}
              rows={collections.collections.map((c) => {
                const b = Number(c.billed_cents);
                const p = Number(c.paid_cents);
                return {
                  class: c.class,
                  billed: <Money cents={b} />,
                  paid: <Money cents={p} />,
                  gap: <Money cents={Math.max(b - p, 0)} />,
                  rate: `${b > 0 ? Math.round((p / b) * 100) : 0}%`,
                };
              })}
            />
          )}
        </Card>

        {!collections.error && collections.collections.length > 0 ? (
          <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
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
            <Card className="min-w-0">
              <CardHead title="Collection split" sub={billed > 0 ? `${compactKes(billed)} billed` : "Current term"} />
              <div className="grid gap-s4">
                <StatisticDonut
                  slices={[
                    { label: "Collected", value: paid },
                    { label: "Outstanding", value: Math.max(0, billed - paid) },
                  ]}
                  size={168}
                  thickness={20}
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
          </div>
        ) : null}

        <Card>
          <CardHead title="Payment mix" sub={`Last ${payments.payments.length} receipts by method`} />
          <MethodMix payments={payments.payments} />
        </Card>
      </div>
    </div>
  );
}

function MethodMix({ payments }: { payments: { method: string; amount_cents: string }[] }) {
  const byMethod = new Map<string, number>();
  for (const p of payments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + Number(p.amount_cents));
  const total = [...byMethod.values()].reduce((s, v) => s + v, 0);
  if (total === 0) return <EmptyState title="No payments yet" body="The mix appears as payments are recorded." />;
  return (
    <div className="grid gap-s3">
      {[...byMethod.entries()].sort((a, b) => b[1] - a[1]).map(([method, cents]) => (
        <div key={method} className="flex items-center gap-s3">
          <span className="w-16 shrink-0 text-[13px] font-semibold capitalize">{method}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-pill bg-paper-100">
            <div className="h-full rounded-pill bg-primary" style={{ width: `${Math.round((cents / total) * 100)}%` }} />
          </div>
          <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-muted">
            {Math.round((cents / total) * 100)}%
          </span>
        </div>
      ))}
    </div>
  );
}
