import { requireSession, requireBootstrap, getPendingPayments, getPayments } from "@/lib/api";
import { Card, CardHead, EmptyState, KpiCard, Money, SerifHeader } from "@mandela/ui";
import { Calendar, Clock3, Wallet } from "lucide-react";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../LiveBar";
import { ReconcileClient } from "./ReconcileClient";

/** Payment confirmations — Schoolhouse workbench for pending bank slips, cheques, and recent clearances. */
export default async function ReconcilePage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff" || !["admin", "bursar"].includes(me.principal.role ?? "")) redirect("/app");

  const [paymentQueue, confirmedLedger] = await Promise.all([
    getPendingPayments(),
    getPayments({ state: "confirmed", page: 0, pageSize: 10 }),
  ]);
  const pending = paymentQueue.pending;
  const count = paymentQueue.summary.count;
  const totalCents = paymentQueue.summary.amountCents;

  const bankCount = pending.filter((p) => p.method === "bank").length;
  const chequeCount = pending.filter((p) => p.method === "cheque").length;
  const otherCount = pending.length - bankCount - chequeCount;
  const breakdown = [
    bankCount ? `${bankCount} bank` : "",
    chequeCount ? `${chequeCount} cheque` : "",
    otherCount ? `${otherCount} other` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const oldest = pending[0];
  const oldestLabel = oldest
    ? new Date(oldest.paid_at).toLocaleDateString("en-KE", { day: "numeric", month: "short" })
    : "—";

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title={<>Payment confirmations.</>}
        sub="Bank slips and cheques wait here until you confirm them against your statement. Confirming updates collections and queues the parent receipt."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/money/rails" variant="secondary" size="sm">
              Rails (CSV &amp; M-Pesa)
            </ButtonLink>
            <ButtonLink href="/app/money/collect" variant="primary" size="sm">
              Collect cashier
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiCard
            hot
            label="Awaiting confirmation"
            value={count}
            note={breakdown || "All queues clear"}
            icon={<Clock3 size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Value pending"
            tone={count > 0 ? "warn" : "ok"}
            value={<Money cents={totalCents} />}
            note={count > 0 ? "Not yet in collections" : "Nothing held back"}
            icon={<Wallet size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Oldest waiting"
            value={oldestLabel}
            note={oldest ? `${oldest.learner} · ${oldest.receipt_no}` : "Queue is up to date"}
            icon={<Calendar size={18} strokeWidth={1.9} />}
          />
        </div>

        {paymentQueue.error ? (
          <EmptyState title="Payment queue unavailable" body={paymentQueue.error} />
        ) : (
          <Card className="min-w-0">
            <CardHead
              title="Confirmation workbench"
              sub="Inspect proof, correct mistyped slips, confirm individually or in bulk, or review recent clearances"
            />
            <ReconcileClient
              initialPending={pending}
              initialConfirmed={confirmedLedger.payments}
              initialConfirmedTotal={confirmedLedger.total}
            />
          </Card>
        )}
      </div>
    </div>
  );
}
