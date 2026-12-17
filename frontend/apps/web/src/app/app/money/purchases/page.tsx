import { requireSession, requireBootstrap, getPurchasesOverview } from "@/lib/api";
import { EmptyState, KpiCard, Money, SerifHeader } from "@mandela/ui";
import { Building2, CheckSquare, ClipboardList, Package } from "lucide-react";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { PurchasesClient } from "./PurchasesClient";

/**
 * Purchases & Suppliers ㊳ — Schoolhouse workbench:
 * supplier register + purchase pipeline (draft → submitted → approved → ordered → received → paid).
 */
export default async function PurchasesPage() {
  const me = await requireSession();
  if (!me) redirect("/login");
  if (me.principal.kind !== "staff") redirect("/app");
  if (!["admin", "bursar", "principal"].includes(me.principal.role ?? "")) redirect("/app");
  await requireBootstrap();

  const data = await getPurchasesOverview();
  if ("error" in data) {
    return (
      <div className="grid gap-3.5">
        <SerifHeader crumb="Finances" title="Purchases & suppliers." actions={<AppLiveBar />} />
        <EmptyState title="Purchases unavailable" body="Could not load purchases — is the API up?" />
      </div>
    );
  }

  const canDecide = me.principal.role === "admin" || me.principal.role === "principal";
  const open = data.requests.filter((r) => ["draft", "submitted", "approved", "ordered", "received", "partially_paid"].includes(r.state));
  const activeSuppliers = data.suppliers.filter((s) => s.active).length;
  const submittedCount = data.requests.filter((r) => r.state === "submitted").length;
  const canPay = ["admin", "bursar"].includes(me.principal.role ?? "");

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title="Purchases & suppliers."
        sub="The supplier register and purchase pipeline — nothing is ordered, received, or paid without an audited step."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="#raise-purchase-form" variant="primary" size="sm">
              Raise purchase request
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            hot
            label="Open commitments"
            value={<Money cents={Number(data.openTotalCents)} />}
            note="Approved to received · unpaid balance"
            icon={<ClipboardList size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Open requests"
            value={open.length}
            note={open.length ? "Move them along below" : "Pipeline clear"}
            tone={open.length ? "warn" : "ok"}
            icon={<Package size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Active suppliers"
            value={activeSuppliers}
            note={`${data.suppliers.length} on the book`}
            icon={<Building2 size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Awaiting approval"
            value={submittedCount}
            note={submittedCount ? "Leaders sign these" : "All caught up"}
            tone={submittedCount ? "warn" : "ok"}
            icon={<CheckSquare size={18} strokeWidth={1.9} />}
          />
        </div>

        <PurchasesClient data={data} canDecide={canDecide} canPay={canPay} />
      </div>
    </div>
  );
}
