import { requireSession, requireBootstrap, getRailsOverview, getLearners } from "@/lib/api";
import { Card, CardHead, EmptyState, KpiCard, SerifHeader } from "@mandela/ui";
import { CheckCheck, HelpCircle, Keyboard, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { CsvImportCard, RailsQueue } from "./RailsClient";

/**
 * Money Rails 14 — Daraja C2B + bank CSV land as suggestions;
 * the bursar confirms in one tap or keys by hand in Collect.
 */
export default async function RailsPage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (!["admin", "bursar"].includes(me.principal.role ?? "")) redirect("/app");

  const [rails, learners] = await Promise.all([getRailsOverview(), getLearners(5000)]);
  if ("error" in rails) redirect("/app/money");

  const learnerList = learners.learners
    .filter((l) => l.status === "active")
    .map((l) => ({ id: l.id, name: `${l.name} · ${l.admission_no}`, class: l.class, stream: l.stream ?? null }));

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title={<>Money rails, assist only.</>}
        sub="Bank statements and M-Pesa callbacks become suggestions — you confirm before any receipt posts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/reconcile" variant="secondary" size="sm">
              Confirm queue
            </ButtonLink>
            <ButtonLink href="/app/money/collect" variant="primary" size="sm">
              Collect cashier
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            hot
            label="Exact matches"
            value={rails.stats.auto}
            note="Admission no in reference"
            icon={<CheckCheck size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Name guesses"
            value={rails.stats.suggested}
            note="Verify before confirming"
            tone={rails.stats.suggested > 0 ? "warn" : "ok"}
            icon={<Sparkles size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Unmatched"
            value={rails.stats.unmatched}
            note="Pick the learner by hand"
            icon={<HelpCircle size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Manual-entry share"
            value={`${rails.stats.manualShare}%`}
            note="Kept visible — hand still leads"
            icon={<Keyboard size={18} strokeWidth={1.9} />}
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)]">
          <RailsQueue rows={rails.suggestions} learners={learnerList} />
          <div className="flex min-w-0 flex-col gap-3.5 self-start">
            <CsvImportCard />
            <Card>
              <CardHead title="Daraja C2B" sub="M-Pesa callbacks land here as suggestions" />
              <EmptyState
                title="Rail not connected yet"
                body="Turn it on in Settings › Integrations. Until then, STK/C2B rows key in by hand — nothing blocks."
              />
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
