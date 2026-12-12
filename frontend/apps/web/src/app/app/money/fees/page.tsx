import { requireSession, requireBootstrap, getClasses, getLearners, getFeeStructures, getFeeDiscounts, getFeePlans, getFeeExtras } from "@/lib/api";
import { Card, CardHead, DataTable, EmptyState, KpiCard, SerifHeader, Money, StatusPill } from "@mandela/ui";
import { Banknote, Percent, Receipt, Tag } from "lucide-react";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { noun } from "@/lib/plural";
import { AppLiveBar } from "../../LiveBar";
import { StructureForm, ApplyButton, ConsentToggle, LevyConsentDesk, DiscountForm, PlanForm } from "./FeesClient";

/**
 * Fee Structures ⑫ — the editor (docs/BUILD-PHASES.md Phase 1).
 * Own screen, own cards/forms/charts per the blueprint. Roles: the money
 * roles see everything; teacher/counter are redirected to their homes.
 */
export default async function FeeStructuresPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  // 028 IA: principal lost the direct "Payroll" tab — payroll remains one
  // tap away via the twin row; bursar/counter are redirected.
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
    const errMsg = ("error" in fees && fees.error) || ("error" in discounts && discounts.error) || ("error" in plans && plans.error) || "Fee structures could not be loaded.";
    return (
      <div className="grid gap-s5">
        <SerifHeader crumb="Finances" title={<>Fee structures.</>} actions={<AppLiveBar />} />
        <EmptyState title="Fee structures unavailable" body={String(errMsg)} />
      </div>
    );
  }

  const rows = fees.rows;
  const required = rows.filter((r) => !r.is_optional);
  const optional = rows.filter((r) => r.is_optional);
  const totalRequired = required.reduce((s, r) => s + Number(r.amount_cents), 0);
  const scheduledTotal = plans.reduce((s, p) => s + Number(p.total_cents), 0);
  const classList = classes.classes.map((c) => ({ id: c.id, name: c.name }));
  const learnerList = learners.learners.slice(0, 200).map((l) => ({
    id: l.id,
    name: l.name,
  }));
  const avgFee = "avgFeeCents" in extras ? extras.avgFeeCents : 0;
  const learnersCharged = "learnersCharged" in extras ? extras.learnersCharged : 0;

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title={<>Fees, set once.</>}
        sub={`Structures, sibling discounts and instalment plans for ${fees.currentTerm.label}. You key the lines; “Apply to class” only assists — every bill stays attributable.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="#create-structure-form" variant="primary" size="sm">Create fee structure</ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard hot label="Required per learner" value={<Money cents={totalRequired} />} note={`${required.length} automatic ${required.length === 1 ? "item" : "items"}`} icon={<Banknote size={18} strokeWidth={1.9} />} />
          <KpiCard label="Optional levies" value={optional.length} note="billed after consent" icon={<Tag size={18} strokeWidth={1.9} />} />
          <KpiCard label="Discount rules" value={discounts.filter((d) => d.active).length} note="active sibling rules" icon={<Percent size={18} strokeWidth={1.9} />} />
          <KpiCard label="Avg fee per learner" value={<Money cents={avgFee} />} note={`${learnersCharged} ${noun(learnersCharged, "learner")} billed`} icon={<Receipt size={18} strokeWidth={1.9} />} />
        </div>

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <Card className="min-w-0">
            <CardHead
              title="Fee structures"
              sub={`${fees.currentTerm.label} · per-learner amounts`}
              action={<ButtonLink href="#create-structure-form" variant="primary" size="sm">Create fee structure</ButtonLink>}
            />
            {rows.length === 0 ? (
              <EmptyState
                title="No fee items yet"
                body="Create your first fee structure for this term."
                action={<ButtonLink href="#create-structure-form" variant="primary">Create fee structure</ButtonLink>}
              />
            ) : (
              <DataTable
                columns={[
                  { key: "name", title: "Item" },
                  { key: "class", title: "Class" },
                  { key: "amount", title: "Amount", align: "right" },
                  { key: "lastChange", title: "Last changed" },
                  { key: "consent", title: "Billing" },
                  { key: "apply", title: "" },
                ]}
                rows={rows.map((r) => ({
                  name: <span className="font-semibold text-ink-950">{r.name}</span>,
                  class: r.class_name ?? "All classes",
                  amount: <Money cents={r.amount_cents} />,
                  lastChange: r.last_changed_at ? (
                    <span className="text-xs leading-snug text-muted" title={r.last_changed_at}>
                      {r.last_changed_by ?? "Staff"} · {new Date(r.last_changed_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  ) : <span className="text-xs text-muted">No change record</span>,
                  consent: (
                    <span className="inline-flex items-center gap-2">
                      <StatusPill tone={r.is_optional ? "warn" : "ok"}>
                        {r.is_optional ? "After consent" : "Automatic"}
                      </StatusPill>
                      <ConsentToggle structureId={r.id} isOptional={r.is_optional} />
                    </span>
                  ),
                  apply: (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      {r.used_in_term ? (
                        <StatusPill tone="neutral">In use</StatusPill>
                      ) : (
                        <a href="#create-structure-form" className="text-xs font-semibold text-ink-950 underline-offset-4 hover:underline">
                          Edit
                        </a>
                      )}
                      <ApplyButton structureId={r.id} name={r.name} />
                    </span>
                  ),
                }))}
              />
            )}
          </Card>
          <div id="create-structure-form" className="grid gap-3.5 scroll-mt-6 self-start">
            <StructureForm classes={classList} structures={rows} />
            <LevyConsentDesk
              structures={optional.map((o) => ({ id: Number(o.id), name: o.name }))}
              learners={learnerList}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <Card className="min-w-0 self-start">
            <CardHead title="Sibling discounts" sub="Family money — the Nth child pays less" />
            {discounts.length === 0 ? (
              <EmptyState title="No rules yet" body="Families with more than one child here deserve the family price. Add the rule on the right." />
            ) : (
              <DataTable
                columns={[
                  { key: "name", title: "Rule" },
                  { key: "scope", title: "Scope" },
                  { key: "nth", title: "From child", align: "right" },
                  { key: "off", title: "Off", align: "right" },
                ]}
                rows={discounts.map((d) => ({
                  name: d.name,
                  scope: d.class_name ?? "All classes",
                  nth: `#${d.applies_from}`,
                  off: `${d.percent_off}%`,
                }))}
              />
            )}
          </Card>
          <DiscountForm classes={classList} />
        </div>

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
          <Card className="min-w-0 self-start">
            <CardHead title="Instalment plans" sub="Live plans this term · what's paid vs scheduled" />
            {plans.length === 0 ? (
              <EmptyState title="No plans yet" body="When a parent can't pay all at once, agree the parts here — the balance gets a calendar, not a standoff." />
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
    </div>
  );
}
