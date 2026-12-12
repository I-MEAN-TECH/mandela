import { requireSession, requireBootstrap, getPayments, getInvoices, getLearners, recordPaymentAction } from "@/lib/api";
import { Card, CardHead, KpiCard, RadialGauge, SerifHeader } from "@mandela/ui";
import { CreditCard, FileCheck2, ReceiptText, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { AppLiveBar } from "../../LiveBar";
import { PayForm } from "../PayForm";
import { PaymentsLedger } from "../PaymentsLedger";

/** Cashier workbench: record payment proof left, live cashier rings right, ledger below. */
export default async function CollectPaymentPage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff" || !["admin", "principal", "bursar", "counter"].includes(me.principal.role ?? "")) redirect("/app");

  const [payments, invoices, learners] = await Promise.all([
    getPayments({ page: 0, pageSize: 25 }),
    getInvoices(),
    getLearners(),
  ]);
  const learnerBalances = "error" in invoices
    ? {}
    : Object.fromEntries(invoices.rows.map((row) => [row.learner_id, row.balance_cents]));

  const pendingOnPage = payments.payments.filter((p) => p.state === "pending").length;
  const confirmedOnPage = payments.payments.filter((p) => p.state === "confirmed").length;
  const pageCount = payments.payments.length;
  const confirmedPct = pageCount > 0 ? Math.round((confirmedOnPage / pageCount) * 100) : 100;
  const withLedgerCount = Object.keys(learnerBalances).length;
  const ledgerPct = learners.learners.length > 0 ? Math.round((withLedgerCount / learners.learners.length) * 100) : 0;

  return (
    <div className="grid min-w-0 gap-3.5">
      <SerifHeader
        crumb="Finances"
        title="Collect cashier."
        sub="Select a learner, verify their balance, record payment proof, and issue the receipt."
        actions={<AppLiveBar />}
      />

      {/* Row 1: Payment wizard left · Compact KPIs & live rings right */}
      <div className="grid min-w-0 grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
        <Card className="min-w-0">
          <CardHead
            title="Record a payment"
            sub="Cash and verified M-Pesa confirm immediately. Bank slips and cheques wait for confirmation."
            action={<CreditCard aria-hidden size={18} className="text-ink-950" />}
          />
          <PayForm
            learners={learners.learners}
            balances={learnerBalances}
            balanceUnavailable={"error" in invoices}
            action={recordPaymentAction}
          />
        </Card>

        <div className="flex min-w-0 flex-col gap-3.5">
          <div className="grid grid-cols-2 gap-3">
            <KpiCard
              hot
              label="Learners on roll"
              value={learners.learners.length}
              note={`${withLedgerCount} billed this term`}
              icon={<Users size={18} strokeWidth={1.9} />}
            />
            <KpiCard
              label="Total receipts"
              value={payments.total}
              note="In school ledger"
              icon={<ReceiptText size={18} strokeWidth={1.9} />}
            />
          </div>

          <Card className="min-w-0">
            <CardHead title="Cashier status" sub="Current ledger snapshot" />
            <div className="grid grid-cols-2 gap-2.5">
              <RadialGauge
                label="Confirmed"
                value={pageCount > 0 ? `${confirmedPct}%` : "—"}
                sub={`${confirmedOnPage} of ${pageCount} shown`}
                pct={confirmedPct}
                tone="ok"
              />
              <RadialGauge
                label="Billed roll"
                value={learners.learners.length > 0 ? `${ledgerPct}%` : "—"}
                sub={`${pendingOnPage} pending confirm`}
                pct={ledgerPct}
                tone={pendingOnPage > 0 ? "warn" : "ink"}
              />
            </div>
          </Card>

          <KpiCard
            label="Pending on this page"
            value={pendingOnPage}
            note={pendingOnPage ? "Review in Confirmations" : "All shown receipts confirmed"}
            tone={pendingOnPage ? "warn" : "ok"}
            icon={<FileCheck2 size={18} strokeWidth={1.9} />}
          />
        </div>
      </div>

      {/* Row 2: Searchable & filterable payment ledger */}
      <PaymentsLedger
        initial={payments}
        canEdit={["admin", "bursar"].includes(me.principal.role ?? "")}
      />
    </div>
  );
}
