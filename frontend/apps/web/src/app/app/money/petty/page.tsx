import { requireSession, requireBootstrap, getPettyOverview } from "@/lib/api";
import { EmptyState, KpiCard, Money, SerifHeader } from "@mandela/ui";
import { Clock3, PieChart, Receipt, Wallet } from "lucide-react";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { PettyClient } from "./PettyClient";

/**
 * Petty Cash & Budgets ⑮ — Schoolhouse workbench:
 * float in, spends out, leader approvals above threshold, and term budgets vs actual.
 */
export default async function PettyPage() {
  const me = await requireSession();
  if (!me) redirect("/login");
  if (me.principal.kind !== "staff") redirect("/app");
  if (!["admin", "bursar", "principal"].includes(me.principal.role ?? "")) redirect("/app");
  await requireBootstrap();

  const petty = await getPettyOverview();
  if ("error" in petty) {
    return (
      <div className="grid gap-3.5">
        <SerifHeader crumb="Finances" title="Petty cash & budgets." actions={<AppLiveBar />} />
        <EmptyState title="Petty cash unavailable" body="Could not load the till — is the API up?" />
      </div>
    );
  }

  const canDecide = me.principal.role === "admin" || me.principal.role === "principal";
  const canRecord = me.principal.role === "admin" || me.principal.role === "bursar";
  const spentTerm = Number(petty.spentTermCents);
  const budgetTotal = petty.budgets.reduce((a, b) => a + Number(b.budget_cents), 0);
  const budgetPct = budgetTotal > 0 ? Math.round((spentTerm / budgetTotal) * 100) : 0;

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title="Petty cash & budgets."
        sub="Every shilling in and out of petty cash, with who spent it and why. Spends above Ksh 200 wait for a leader's decision."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canRecord ? (
              <ButtonLink href="#petty-record-form" variant="primary" size="sm">
                Record spend / top-up
              </ButtonLink>
            ) : null}
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            hot
            label="Till balance"
            value={<Money cents={Number(petty.balanceCents)} />}
            note="Top-ups minus approved spends"
            icon={<Wallet size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Awaiting decision"
            value={petty.pending.length}
            note={petty.pending.length ? "Decide below" : "Nothing waiting"}
            tone={petty.pending.length ? "warn" : "ok"}
            icon={<Clock3 size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Spent this term"
            value={<Money cents={spentTerm} />}
            note="All cost centers"
            icon={<Receipt size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Budget used"
            value={budgetTotal ? `${budgetPct}%` : "—"}
            note={budgetTotal ? `of Ksh ${Math.round(budgetTotal / 100).toLocaleString("en-KE")} planned` : "No budgets set yet"}
            meter={budgetTotal ? { value: Math.min(100, budgetPct), ok: budgetPct < 80 } : undefined}
            tone={budgetPct >= 100 ? "danger" : budgetPct >= 80 ? "warn" : "ok"}
            icon={<PieChart size={18} strokeWidth={1.9} />}
          />
        </div>

        <PettyClient data={petty} canDecide={canDecide} canRecord={canRecord} />
      </div>
    </div>
  );
}
