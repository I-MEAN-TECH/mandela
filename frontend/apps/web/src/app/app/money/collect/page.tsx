import { requireSession, requireBootstrap, getPayments, getInvoices, getLearners, recordPaymentAction } from "@/lib/api";
import { Card, CardHead, KpiCard, SerifHeader } from "@mandela/ui";
import { CreditCard, FileCheck2, ReceiptText, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { noun } from "@/lib/plural";
import { AppLiveBar } from "../../LiveBar";
import { PayForm } from "../PayForm";
import { PaymentsLedger } from "../PaymentsLedger";

/** Cashier workbench: check the learner account, record proof, then print the receipt. */
export default async function CollectPaymentPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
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

  return (
    <div className="grid min-w-0 gap-s5">
      <SerifHeader
        crumb={`${boot.school.name} / Finances`}
        title={<>Collect cashier.</>}
        sub="Choose the learner, check their balance, enter payment proof, review, and issue the receipt."
        actions={<AppLiveBar />}
      />

      <section aria-label="Cashier summary" className="grid grid-cols-1 gap-s3 sm:grid-cols-3">
        <KpiCard
          ink
          label="Learners on roll"
          value={learners.learners.length}
          note={`${Object.keys(learnerBalances).length} with active term ledger`}
          icon={<Users size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Receipts recorded"
          value={payments.total}
          note="Total in school ledger"
          icon={<ReceiptText size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Pending on this page"
          value={pendingOnPage}
          note={pendingOnPage ? "Confirm bank/cheque in Confirmations" : "All shown receipts confirmed"}
          tone={pendingOnPage ? "warn" : "ok"}
          icon={<FileCheck2 size={20} strokeWidth={1.8} />}
        />
      </section>

      <Card>
        <CardHead
          title="Record a payment"
          sub="Cash and verified M-Pesa confirm immediately. Bank slips and cheques can wait for verification."
          action={<CreditCard aria-hidden size={18} className="text-pine-700" />}
        />
        <PayForm
          learners={learners.learners}
          balances={learnerBalances}
          balanceUnavailable={"error" in invoices}
          action={recordPaymentAction}
        />
        <p className="mt-s3 border-t border-border pt-s3 text-xs text-muted">
          {learners.learners.length} {noun(learners.learners.length, "learner")} on roll
        </p>
      </Card>

      <PaymentsLedger
        initial={payments}
        canEdit={["admin", "bursar"].includes(me.principal.role ?? "")}
      />
    </div>
  );
}
