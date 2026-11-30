import { requireSession, requireBootstrap, getCollections, getPayments, getLearners, recordPaymentAction } from "@/lib/api";
import { Card, CardHead, Money, StatusPill, DataTable, EmptyState, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { noun } from "@/lib/plural";
import { PayForm } from "./PayForm";
import { PaymentsLedger } from "./PaymentsLedger";

/** Bursar payment workbench: record first, then review term balances and history. */
export default async function MoneyPage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");

  const [collections, payments, learners] = await Promise.all([
    getCollections(),
    getPayments(),
    getLearners(),
  ]);

  const totalBilled = collections.collections.reduce((sum, item) => sum + Number(item.billed_cents), 0);
  const totalPaid = collections.collections.reduce((sum, item) => sum + Number(item.paid_cents), 0);
  const outstanding = Math.max(totalBilled - totalPaid, 0);
  const rate = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;
  const kes = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

  return (
    <div>
      <SerifHeader
        crumb="Money / Payments"
        title={<>Record a payment.</>}
        sub="Choose the learner, enter the payment proof, review the details, then save."
      />

      <div className="mt-s7 grid gap-s4">
        <div className="grid items-start gap-s4 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)]">
          <Card>
            <CardHead title="Record a payment" sub="Cash, M-Pesa already received, bank slip, or cheque." />
            <PayForm learners={learners.learners} action={recordPaymentAction} />
          </Card>

          <Card>
            <CardHead title="This term" sub="One view of what was billed and recorded." />
            <dl className="grid gap-s3">
              <div className="flex items-baseline justify-between gap-s3 border-b border-paper-200 pb-s3">
                <dt className="text-sm text-muted">Billed</dt>
                <dd className="font-semibold text-ink-950"><Money cents={totalBilled} /></dd>
              </div>
              <div className="flex items-baseline justify-between gap-s3 border-b border-paper-200 pb-s3">
                <dt className="text-sm text-muted">Collected</dt>
                <dd className="font-semibold text-ink-950"><Money cents={totalPaid} /></dd>
              </div>
              <div className="flex items-baseline justify-between gap-s3 border-b border-paper-200 pb-s3">
                <dt className="text-sm text-muted">Outstanding</dt>
                <dd className="font-semibold text-ink-950"><Money cents={outstanding} /></dd>
              </div>
              <div className="flex items-baseline justify-between gap-s3">
                <dt className="text-sm text-muted">Collected against bills</dt>
                <dd className="font-semibold text-ink-950">{rate}%</dd>
              </div>
            </dl>
            <p className="mt-s4 border-t border-border pt-s3 text-xs text-muted">
              {learners.learners.length} {noun(learners.learners.length, "learner")} on roll
            </p>
          </Card>
        </div>

        <Card>
          <CardHead title="Collections by class" sub="Billed vs collected for this term" />
          <DataTable
            columns={[
              { key: "class", title: "Class" },
              { key: "billed", title: "Billed", align: "right" },
              { key: "paid", title: "Paid", align: "right" },
              { key: "gap", title: "Gap", align: "right" },
              { key: "state", title: "State" },
            ]}
            rows={collections.collections.map((item) => {
              const billed = Number(item.billed_cents);
              const paid = Number(item.paid_cents);
              const pct = billed > 0 ? Math.round((paid / billed) * 100) : 0;
              return {
                class: item.class,
                billed: kes.format(billed / 100),
                paid: kes.format(paid / 100),
                gap: kes.format(Math.max(billed - paid, 0) / 100),
                state: <StatusPill tone={pct >= 90 ? "ok" : pct >= 50 ? "warn" : "danger"}>{pct}%</StatusPill>,
              };
            })}
            empty={<EmptyState title="No fee items yet" body="Collections appear once fee items are billed." />}
          />
        </Card>

        <PaymentsLedger
          payments={payments.payments}
          canEdit={["admin", "bursar"].includes(me.principal.role ?? "")}
        />
      </div>
    </div>
  );
}
