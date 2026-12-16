import {
  requireSession,
  requireBootstrap,
  getPayrollContracts,
  getPayrollDashboard,
  getPayrollRuns,
  getPayrollRun,
  getStaffDirectory,
} from "@/lib/api";
import { Card, CardHead, EmptyState, KpiCard, Money, SerifHeader } from "@mandela/ui";
import { Banknote, CalendarCheck2, HandCoins, Users } from "lucide-react";
import { redirect } from "next/navigation";
import { AppLiveBar } from "../../LiveBar";
import { ContractsCard, RunDetail, RunLauncher, StatutoryAndChartCard } from "./PayrollClient";

/**
 * Payroll ⑦ — Schoolhouse workbench: compute runs from versioned contracts,
 * review statutory deductions (PAYE, SHIF, Housing, NSSF), sign off with an
 * audited reason, disburse, and reconcile payslips against the bank statement.
 */
export default async function PayrollPage({ searchParams }: { searchParams?: Promise<{ runId?: string }> }) {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (!["admin", "bursar"].includes(me.principal.role ?? "")) redirect("/app");
  const isAdmin = me.principal.role === "admin";

  const resolvedParams = searchParams ? await searchParams : {};
  const requestedRunId = resolvedParams?.runId;

  const [contracts, runs, dir, dash] = await Promise.all([
    getPayrollContracts(),
    getPayrollRuns(),
    getStaffDirectory(),
    getPayrollDashboard(),
  ]);
  if ("error" in contracts) redirect("/app/money");
  if ("error" in runs) redirect("/app/money");

  const active = contracts.contracts.filter((c) => c.active);
  const monthlyBill = active.reduce(
    (s, c) => s + Number(c.basic_cents) / (c.frequency === "termly" ? 3 : 1),
    0,
  );

  const selectedRun =
    (requestedRunId ? runs.runs.find((r) => r.id === requestedRunId) : undefined) ??
    runs.runs[0] ??
    null;
  const detail = selectedRun ? await getPayrollRun(selectedRun.id) : null;
  const paidThisPeriod =
    detail && !("error" in detail) && detail.run.state === "disbursed"
      ? Number(detail.run.net_total_cents ?? 0)
      : 0;

  const staffList = ("error" in dir ? [] : (dir.staff ?? []))
    .filter((s) => s.active)
    .map((s) => ({ id: s.id, name: s.full_name, role: s.role, department: s.department ?? null }));

  return (
    <div>
      <SerifHeader
        crumb="Finances"
        title={<>Payroll, signed off.</>}
        sub="Compute from active contracts, review statutory deductions, sign off with an audited reason, and disburse. TSC-seconded teachers stay on state payroll."
        actions={<AppLiveBar />}
      />

      <div className="mt-4 grid gap-3.5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            hot
            label="On school payroll"
            value={active.length}
            note={`${contracts.tscSeconded.length} TSC-seconded · state-paid`}
            icon={<Users size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Monthly wage bill"
            value={<Money cents={Math.round(monthlyBill)} />}
            note="Basic only · termly ÷ 3"
            icon={<Banknote size={20} strokeWidth={1.8} />}
          />
          <KpiCard
            label="Payroll runs"
            value={runs.runs.length}
            note={selectedRun ? `Viewing ${selectedRun.period} · ${selectedRun.state}` : "None yet"}
            icon={<CalendarCheck2 size={20} strokeWidth={1.8} />}
          />
          <KpiCard
            label="Disbursed this run"
            value={<Money cents={paidThisPeriod} />}
            note={selectedRun?.disbursed_how ? `Via ${selectedRun.disbursed_how}` : "Awaiting disbursement"}
            tone={paidThisPeriod > 0 ? "ok" : "warn"}
            icon={<HandCoins size={20} strokeWidth={1.8} />}
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)]">
          <div className="flex min-w-0 flex-col gap-3.5">
            {detail && !("error" in detail) ? (
              <RunDetail run={detail.run} slips={detail.slips} isAdmin={isAdmin} canPrepare />
            ) : (
              <Card>
                <CardHead title="Payroll run" sub="The payslip table lands here once a run is computed" />
                <EmptyState
                  title="No payroll run yet"
                  body="Add staff contracts below, then compute this month's run — statutory deductions (PAYE, SHIF, housing, NSSF) come from versioned rate tables."
                />
              </Card>
            )}
            <ContractsCard contracts={contracts.contracts} tscSeconded={contracts.tscSeconded} staff={staffList} canEdit />
          </div>

          <div className="flex min-w-0 flex-col gap-3.5 self-start">
            <RunLauncher runs={runs.runs} selectedRunId={selectedRun?.id} canPrepare />
            {!("error" in dash) ? <StatutoryAndChartCard dash={dash} /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
