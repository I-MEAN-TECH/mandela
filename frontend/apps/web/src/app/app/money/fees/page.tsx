import { requireSession, requireBootstrap, getClasses, getLearners, getFeeStructures, getFeeDiscounts, getFeePlans, getFeeExtras } from "@/lib/api";
import { Card, CardHead, DataTable, EmptyState, KpiCard, SerifHeader, Money, StatusPill } from "@mandela/ui";
import { Banknote, Layers, Receipt } from "lucide-react";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { noun } from "@/lib/plural";
import { AppLiveBar } from "../../LiveBar";
import { FeesWorkbench, DiscountActions, DiscountForm, PlanForm } from "./FeesClient";

/** Fee Structures — compact Schoolhouse workbench: see active vs draft, create, edit, apply, or delete unused rules. */
export default async function FeeStructuresPage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (["teacher", "counter", "driver"].includes(me.principal.role ?? "")) redirect("/app");

  const [fees, discounts, plans, classes, learners, extras] = await Promise.all([
    getFeeStructures(),
    getFeeDiscounts(),
    getFeePlans(),
    getClasses(),
    getLearners(),
    getFeeExtras(),
  ]);

  if ("error" in fees || "error" in discounts || "error" in plans) {
    const errMsg =
      ("error" in fees && fees.error) ||
      ("error" in discounts && discounts.error) ||
      ("error" in plans && plans.error) ||
      "Fee structures could not be loaded.";
    return (
      <div className="grid gap-3.5">
        <SerifHeader crumb="Finances" title="Fee structures." actions={<AppLiveBar />} />
        <EmptyState title="Fee structures unavailable" body={String(errMsg)} />
      </div>
    );
  }

  const rows = fees.rows;
  const activeCount = rows.filter((r) => r.used_in_term).length;
  const readyCount = rows.length - activeCount;
  const required = rows.filter((r) => !r.is_optional);
  const optional = rows.filter((r) => r.is_optional);
  const totalRequired = required.reduce((s, r) => s + Number(r.amount_cents), 0);
  const classList = classes.classes.map((c) => ({ id: c.id, name: c.name }));
  const learnerList = learners.learners.slice(0, 200).map((l) => ({ id: l.id, name: l.name }));
  const avgFee = "avgFeeCents" in extras ? extras.avgFeeCents : 0;
  const learnersCharged = "learnersCharged" in extras ? extras.learnersCharged : 0;

  return (
    <div className="grid min-w-0 gap-3.5">
      <SerifHeader
        crumb={`Finances · ${fees.currentTerm.label}`}
        title="Fee structures."
        sub={`${rows.length} ${noun(rows.length, "structure")} in ${fees.currentTerm.label} — ${activeCount} active in term, ${readyCount} ready to apply.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="#create-structure-form" variant="primary" size="sm">Create fee structure</ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      {/* 3 compact KPI tiles in one row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          hot
          label="Fee structures"
          value={rows.length}
          note={`${activeCount} active · ${readyCount} ready`}
          icon={<Layers size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Required / learner"
          value={<Money cents={totalRequired} />}
          note={`${required.length} automatic ${noun(required.length, "item")}`}
          icon={<Banknote size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Avg fee / learner"
          value={<Money cents={avgFee} />}
          note={`${optional.length} optional · ${learnersCharged} billed`}
          icon={<Receipt size={18} strokeWidth={1.9} />}
        />
      </div>

      {/* Main workbench: Filterable structures table left + Create/Edit/Consent right */}
      <FeesWorkbench
        termLabel={fees.currentTerm.label}
        classes={classList}
        structures={rows}
        optionalStructures={optional.map((o) => ({ id: Number(o.id), name: o.name }))}
        learners={learnerList}
      />

      {/* Sibling discounts & Instalment plans */}
      <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
        <Card className="min-w-0 self-start">
          <CardHead title="Sibling discounts" sub="Nth child in a family pays less" />
          {discounts.length === 0 ? (
            <EmptyState title="No discount rules yet" body="Add a sibling discount rule on the right." />
          ) : (
            <DataTable
              columns={[
                { key: "name", title: "Rule" },
                { key: "scope", title: "Scope" },
                { key: "off", title: "Off", align: "right" },
                { key: "status", title: "Status" },
                { key: "actions", title: "", align: "right" },
              ]}
              rows={discounts.map((d) => ({
                name: (
                  <div>
                    <span className="font-semibold text-ink-950">{d.name}</span>
                    <span className="block text-[11.5px] text-muted">From child #{d.applies_from}</span>
                  </div>
                ),
                scope: d.class_name ?? "All classes",
                off: `${d.percent_off}%`,
                status: <StatusPill tone={d.active ? "ok" : "neutral"}>{d.active ? "Active" : "Paused"}</StatusPill>,
                actions: <DiscountActions id={d.id} name={d.name} active={d.active} />,
              }))}
            />
          )}
        </Card>
        <DiscountForm classes={classList} />
      </div>

      <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
        <Card className="min-w-0 self-start">
          <CardHead title="Instalment plans" sub="Scheduled payment plans this term" />
          {plans.length === 0 ? (
            <EmptyState title="No instalment plans yet" body="Create a scheduled plan on the right for families paying in parts." />
          ) : (
            <DataTable
              columns={[
                { key: "learner", title: "Learner" },
                { key: "class", title: "Class" },
                { key: "plan", title: "Plan" },
                { key: "progress", title: "Paid / scheduled", align: "right" },
                { key: "due", title: "Next due" },
              ]}
              rows={plans.map((p) => ({
                learner: p.learner,
                class: p.class_name ?? "—",
                plan: `${p.plan_name} · ${p.parts} parts`,
                progress: (
                  <span className="tabular-nums">
                    <Money cents={p.paid_cents} /> <span className="text-ink-400">/</span> <Money cents={p.total_cents} />
                  </span>
                ),
                due: p.next_due ?? "—",
              }))}
            />
          )}
        </Card>
        <PlanForm learners={learnerList} />
      </div>
    </div>
  );
}
