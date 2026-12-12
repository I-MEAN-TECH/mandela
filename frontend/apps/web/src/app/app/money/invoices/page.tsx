import { requireSession, requireBootstrap, getInvoices, getLearners, getClasses } from "@/lib/api";
import { Card, CardHead, EmptyState, KpiCard, Money, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { noun } from "@/lib/plural";
import { AppLiveBar } from "../../LiveBar";
import { AddItemForm, InvoicesTable, TermSelector } from "./InvoicesClient";

/**
 * Invoices & Statements 13 (docs/BUILD-PHASES.md Phase 1).
 * Own screen, own cards/forms/tables per the blueprint. The bursar keys
 * invoice data by hand (manual-first law); the per-learner statement is
 * the SAME query the guardian app calls — the trust fix, live.
 * Roles: money roles + counter see everything; others go home.
 */
export default async function InvoicesPage({ searchParams }: { searchParams?: Promise<{ termId?: string }> }) {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (!["admin", "principal", "bursar", "counter"].includes(me.principal.role ?? "")) redirect("/app");

  const resolved = searchParams ? await searchParams : {};
  const requestedTermId = resolved?.termId && /^\d+$/.test(resolved.termId) ? Number(resolved.termId) : undefined;

  const [invoices, learners, classesRes] = await Promise.all([getInvoices(requestedTermId), getLearners(), getClasses()]);
  if ("error" in invoices) {
    return (
      <div className="grid gap-s5">
        <SerifHeader crumb="Finances" title={<>Invoices &amp; statements.</>} actions={<AppLiveBar />} />
        <EmptyState title="Invoices unavailable" body={String(invoices.error)} />
      </div>
    );
  }

  const rows = invoices.rows;
  const billed = rows.reduce((s, r) => s + Number(r.billed_cents), 0);
  const paid = rows.reduce((s, r) => s + Number(r.paid_cents), 0);
  const cleared = rows.filter((r) => Number(r.balance_cents) <= 0).length;
  const clearedPct = rows.length ? Math.round((cleared / rows.length) * 100) : 0;
  const billedIds = new Set(rows.map((r) => r.learner_id));
  const unbilledLearners = learners.learners
    .filter((l) => !billedIds.has(l.id))
    .map((l) => ({
      id: l.id,
      name: l.name,
      className: (l as { class_name?: string | null; class?: string | null }).class ?? (l as { class_name?: string | null }).class_name ?? "—",
    }));
  const unbilledCount = unbilledLearners.length;
  const learnerList = learners.learners.map((l) => ({
    id: l.id,
    name: l.name,
    sub: (l as { class_name?: string | null; class?: string | null }).class ?? (l as { class_name?: string | null }).class_name ?? "—",
    billed: billedIds.has(l.id),
  }));
  const classOptions = classesRes.classes.map((c) => ({ id: c.id, name: c.name, learners: Number(c.learners ?? 0) }));
  const terms = invoices.terms ?? [];
  const activeTermId = invoices.termId;

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title={<>Invoices & Statements.</>}
        sub={`${invoices.term} · You key the bill, the bursar keys the receipt — and parent and office see the same figure, from the same query.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {terms.length > 1 && activeTermId ? <TermSelector terms={terms} currentTermId={activeTermId} /> : null}
            <ButtonLink href="#bill-learner-form" variant="primary" size="sm">Bill learner / class</ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiCard
            hot
            label="Billed this term"
            value={<Money cents={billed} />}
            note={`${rows.length} ${noun(rows.length, "learner")} · ${cleared} cleared${unbilledCount > 0 ? ` · ${unbilledCount} unbilled` : ""}`}
          />
          <KpiCard label="Collected" value={<Money cents={paid} />} note={`${billed > 0 ? Math.round((paid / billed) * 100) : 0}% of billed`} />
          <KpiCard label="Outstanding" value={<Money cents={Math.max(0, billed - paid)} />} note={`${clearedPct}% accounts at zero`} tone={billed - paid > 0 ? "warn" : "ok"} meter={{ value: clearedPct, ok: clearedPct >= 80 }} />
        </div>

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]">
          <Card className="min-w-0">
            <CardHead
              title="Learner accounts"
              sub={`${invoices.term} · billed − confirmed payments = balance${unbilledCount > 0 ? ` · ${unbilledCount} active ${noun(unbilledCount, "learner")} unbilled` : ""}`}
            />
            {rows.length === 0 && unbilledCount === 0 ? (
              <EmptyState
                title="No learner is billed yet"
                body="Apply a fee structure in Fees, or bill a learner or class on the right — the statement builds itself from the ledger."
              />
            ) : (
              <InvoicesTable
                rows={rows}
                unbilledLearners={unbilledLearners}
                termId={activeTermId}
                canEditItems={["admin", "bursar"].includes(me.principal.role ?? "")}
              />
            )}
          </Card>
          <div id="bill-learner-form" className="scroll-mt-6 self-start">
            <AddItemForm learners={learnerList} classes={classOptions} />
          </div>
        </div>
      </div>
    </div>
  );
}
