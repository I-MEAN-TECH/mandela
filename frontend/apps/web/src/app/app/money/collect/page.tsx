import { requireSession, requireBootstrap, getPayments, getInvoices, getLearners, recordPaymentAction } from "@/lib/api";
import { Card, CardHead, KpiCard, RadialGauge, SerifHeader } from "@mandela/ui";
import { CreditCard, FileCheck2, ReceiptText, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { AppLiveBar } from "../../LiveBar";
import { PayForm } from "../PayForm";
import { PaymentsLedger } from "../PaymentsLedger";

/** Cashier workbench: 3 compact KPIs across top, payment wizard + status rings below, ledger at bottom. */
export default async function CollectPaymentPage({ searchParams }: { searchParams?: Promise<{ learnerId?: string }> }) {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff" || !["admin", "principal", "bursar", "counter"].includes(me.principal.role ?? "")) redirect("/app");

  const resolvedParams = searchParams ? await searchParams : {};
  const initialLearnerId = resolvedParams?.learnerId;

  const [payments, invoices, learners] = await Promise.all([
    getPayments({ page: 0, pageSize: 25 }),
    getInvoices(),
    getLearners(5000),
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

      {/* 3 compact KPI cards in one row on desktop */}
      <section aria-label="Cashier summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          hot
          label="Learners on roll"
          value={learners.learners.length}
          note={`${withLedgerCount} billed this term`}
          icon={<Users size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Receipts recorded"
          value={payments.total}
          note="Total in school ledger"
          icon={<ReceiptText size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Pending confirm"
          value={pendingOnPage}
          note={pendingOnPage ? "Review in Confirmations" : "All shown receipts confirmed"}
          tone={pendingOnPage ? "warn" : "ok"}
          icon={<FileCheck2 size={18} strokeWidth={1.9} />}
        />
      </section>

      {/* Payment wizard left · Live cashier status rings right */}
      <div className="grid min-w-0 grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.75fr)]">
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
            initialLearnerId={initialLearnerId}
            action={recordPaymentAction}
          />
        </Card>

        <Card className="flex min-w-0 flex-col justify-between">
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
              sub={`${withLedgerCount} of ${learners.learners.length} billed`}
              pct={ledgerPct}
              tone={pendingOnPage > 0 ? "warn" : "ink"}
            />
          </div>
          <p className="mt-3 rounded-[10px] bg-paper-50 px-3 py-2 text-[12px] text-muted">
            {pendingOnPage > 0
              ? `${pendingOnPage} pending receipt${pendingOnPage === 1 ? "" : "s"} awaiting confirmation.`
              : "All shown receipts are confirmed and posted."}
          </p>
        </Card>
      </div>

      {/* Searchable & filterable payment ledger */}
      <PaymentsLedger
        initial={payments}
        canEdit={["admin", "bursar"].includes(me.principal.role ?? "")}
      />
    </div>
  );
}
