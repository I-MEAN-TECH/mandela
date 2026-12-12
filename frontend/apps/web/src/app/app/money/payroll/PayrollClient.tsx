"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button, Card, CardHead, DataTable, Money, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import {
  upsertContractAction,
  computePayrollAction,
  approvePayrollAction,
  disbursePayrollAction,
  type ContractRow,
  type PayrollRunRow,
  type SlipRow,
} from "@/lib/api";

const inputCx =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";
const labelCx = "mb-1 block text-[12px] font-medium text-muted";

function formatMoneyField(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  const formattedWhole = whole ? Number(whole).toLocaleString("en-KE") : "";
  return rest.length > 0 ? `${formattedWhole}.${rest.join("").slice(0, 2)}` : formattedWhole;
}

export function RunLauncher({
  runs,
  selectedRunId,
  canPrepare,
}: {
  runs: PayrollRunRow[];
  selectedRunId?: string;
  canPrepare: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const period = new Date().toISOString().slice(0, 7);

  if (!canPrepare) return null;
  return (
    <Card className="min-w-0">
      <CardHead
        title="Run payroll"
        sub="Compute from active contracts. TSC-seconded staff are state-paid and skipped."
      />
      <form
        className="grid gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setErr(null);
          start(async () => {
            const p = String(fd.get("period") ?? period);
            const r = await computePayrollAction({
              period: p,
              workingDays: Number(fd.get("workingDays") ?? 26) || undefined,
            });
            if (r.ok) {
              notifyToast({ tone: "ok", title: `Payroll computed · ${p}`, body: "Review payslips and statutory deductions on the left." });
              router.refresh();
            } else {
              const msg = r.error ?? "Failed to compute payroll run.";
              setErr(msg);
              notifyToast({ tone: "danger", title: "Payroll compute failed", body: msg });
            }
          });
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="pay-period" className={labelCx}>Period *</label>
            <input
              id="pay-period"
              name="period"
              required
              pattern="\d{4}-\d{2}"
              defaultValue={period}
              className={inputCx}
            />
          </div>
          <div>
            <label htmlFor="pay-days" className={labelCx}>Working days</label>
            <input
              id="pay-days"
              name="workingDays"
              inputMode="numeric"
              defaultValue={26}
              className={inputCx}
            />
          </div>
        </div>
        {err ? <p className="text-[12.5px] font-semibold text-danger" role="status">{err}</p> : null}
        <Button type="submit" variant="primary" size="sm" className="h-10 rounded-[12px]" disabled={pending}>
          {pending ? "Computing…" : "Compute run"}
        </Button>
      </form>

      {runs.length > 0 ? (
        <div className="mt-4 border-t border-border pt-3">
          <p className="mb-2 text-[12px] font-semibold text-ink-950">All runs ({runs.length})</p>
          <div className="grid gap-1.5">
            {runs.map((r) => {
              const isSelected = r.id === selectedRunId;
              return (
                <Link
                  key={r.id}
                  href={`/app/money/payroll?runId=${encodeURIComponent(r.id)}`}
                  className={`flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-[12.5px] transition-colors ${
                    isSelected
                      ? "border-ink-950 bg-ink-950 text-bg"
                      : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">{r.period}</span>
                    <StatusPill tone={r.state === "disbursed" || r.state === "approved" ? "ok" : r.state === "computed" ? "warn" : "neutral"}>
                      {r.state}
                    </StatusPill>
                  </div>
                  <div className="text-right">
                    <span className="block tabular-nums font-semibold">
                      {r.net_total_cents ? <Money cents={Number(r.net_total_cents)} /> : `${r.headcount} staff`}
                    </span>
                    <span className={`block text-[11px] ${isSelected ? "text-bg/75" : "text-muted"}`}>
                      {r.headcount} payslips
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

export function RunDetail({
  run,
  slips,
  isAdmin,
  canPrepare,
}: {
  run: PayrollRunRow;
  slips: SlipRow[];
  isAdmin: boolean;
  canPrepare: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [reason, setReason] = useState("");
  const [search, setSearch] = useState("");
  const [popFilter, setPopFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return slips.filter((s) => {
      if (popFilter && s.population !== popFilter) return false;
      if (q && !`${s.staff_name} ${s.population}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [slips, search, popFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const totals = slips.reduce(
    (a, s) => ({
      gross: a.gross + Number(s.gross_cents),
      paye: a.paye + Number(s.paye_cents),
      shif: a.shif + Number(s.shif_cents),
      housing: a.housing + Number(s.housing_cents),
      nssf: a.nssf + Number(s.nssf_cents),
      net: a.net + Number(s.net_cents),
    }),
    { gross: 0, paye: 0, shif: 0, housing: 0, nssf: 0, net: 0 },
  );

  function exportPayslipsCsv() {
    const cell = (value: string) => {
      const safe = /^[=+@-]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const header = ["Staff", "Population", "Basic (Ksh)", "PAYE (Ksh)", "SHIF (Ksh)", "Housing (Ksh)", "NSSF (Ksh)", "Net (Ksh)"];
    const body = filtered.map((s) => [
      s.staff_name,
      s.population,
      (Number(s.basic_cents) / 100).toFixed(2),
      (Number(s.paye_cents) / 100).toFixed(2),
      (Number(s.shif_cents) / 100).toFixed(2),
      (Number(s.housing_cents) / 100).toFixed(2),
      (Number(s.nssf_cents) / 100).toFixed(2),
      (Number(s.net_cents) / 100).toFixed(2),
    ]);
    const blob = new Blob([`\uFEFF${[header, ...body].map((line) => line.map(cell).join(",")).join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `payroll-${run.period}-statutory-summary.csv`;
    a.click();
    URL.revokeObjectURL(href);
    notifyToast({ tone: "ok", title: `Exported ${run.period} CSV`, body: `${filtered.length} payslips exported.` });
  }

  function disburse(how: "bank-file" | "manual" | "mpesa") {
    start(async () => {
      const r = await disbursePayrollAction({ runId: run.id, how });
      if (r.ok && "data" in r && r.data && typeof r.data === "object" && "bankFile" in r.data) {
        const d = r.data as { bankFile: string | null };
        if (d.bankFile) {
          const blob = new Blob([d.bankFile], { type: "text/csv" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `payroll-${run.period}-bank-upload.csv`;
          a.click();
          URL.revokeObjectURL(url);
        }
        notifyToast({ tone: "ok", title: `Disbursed · ${run.period}`, body: `Marked disbursed via ${how}.` });
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Disbursement failed", body: r.error ?? "Failed" });
      }
    });
  }

  return (
    <Card className="min-w-0">
      <CardHead
        title={`Run ${run.period}`}
        sub={`${run.headcount} payslips · ${run.working_days} working days · ${run.state}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={run.state === "draft" ? "neutral" : run.state === "computed" ? "warn" : "ok"}>
              {run.state}
            </StatusPill>
            <Button variant="secondary" size="sm" className="h-8 rounded-[10px]" onClick={exportPayslipsCsv} disabled={filtered.length === 0}>
              Export CSV
            </Button>
          </div>
        }
      />

      {/* Search & population filter */}
      <div className="mb-3 grid gap-2 sm:grid-cols-[1.5fr_1fr]">
        <input
          type="search"
          aria-label="Search payslips"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder="Search staff name…"
          className={inputCx}
        />
        <select
          aria-label="Filter by population"
          value={popFilter}
          onChange={(e) => {
            setPopFilter(e.target.value);
            setPage(0);
          }}
          className={inputCx}
        >
          <option value="">All populations</option>
          <option value="bom">BOM</option>
          <option value="term">Term contract</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-border">
        <table className="w-full min-w-[740px] border-collapse text-left text-[13px]">
          <thead>
            <tr>
              <th className="bg-paper-50 px-3 py-3 text-[12px] font-medium text-muted">Staff</th>
              <th className="bg-paper-50 px-3 py-3 text-[12px] font-medium text-muted">Pop.</th>
              <th className="bg-paper-50 px-3 py-3 text-right text-[12px] font-medium text-muted">Basic</th>
              <th className="bg-paper-50 px-3 py-3 text-right text-[12px] font-medium text-muted">PAYE</th>
              <th className="bg-paper-50 px-3 py-3 text-right text-[12px] font-medium text-muted">SHIF</th>
              <th className="bg-paper-50 px-3 py-3 text-right text-[12px] font-medium text-muted">Housing</th>
              <th className="bg-paper-50 px-3 py-3 text-right text-[12px] font-medium text-muted">NSSF</th>
              <th className="bg-paper-50 px-3 py-3 text-right text-[12px] font-medium text-muted">Net</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => (
              <tr key={s.id} className="border-t border-border transition-colors hover:bg-paper-50">
                <td className="px-3 py-2.5 font-semibold text-ink-950">{s.staff_name}</td>
                <td className="px-3 py-2.5">
                  <span className="rounded-pill border border-border bg-paper-50 px-2 py-0.5 font-mono text-[10px] uppercase text-muted">
                    {s.population}
                  </span>
                </td>
                <td className="numeral px-3 py-2.5 text-right"><Money cents={Number(s.basic_cents)} /></td>
                <td className="numeral px-3 py-2.5 text-right text-muted"><Money cents={Number(s.paye_cents)} /></td>
                <td className="numeral px-3 py-2.5 text-right text-muted"><Money cents={Number(s.shif_cents)} /></td>
                <td className="numeral px-3 py-2.5 text-right text-muted"><Money cents={Number(s.housing_cents)} /></td>
                <td className="numeral px-3 py-2.5 text-right text-muted"><Money cents={Number(s.nssf_cents)} /></td>
                <td className="numeral px-3 py-2.5 text-right font-semibold text-ink-950"><Money cents={Number(s.net_cents)} /></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border bg-paper-50">
              <td className="px-3 py-2.5 font-semibold text-ink-950">Run totals ({slips.length})</td>
              <td />
              <td className="numeral px-3 py-2.5 text-right font-semibold"><Money cents={totals.gross} /></td>
              <td className="numeral px-3 py-2.5 text-right font-semibold"><Money cents={totals.paye} /></td>
              <td className="numeral px-3 py-2.5 text-right font-semibold"><Money cents={totals.shif} /></td>
              <td className="numeral px-3 py-2.5 text-right font-semibold"><Money cents={totals.housing} /></td>
              <td className="numeral px-3 py-2.5 text-right font-semibold"><Money cents={totals.nssf} /></td>
              <td className="numeral px-3 py-2.5 text-right font-semibold text-ink-950"><Money cents={totals.net} /></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <TablePaginationBar
        total={filtered.length}
        page={safePage}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        noun="payslips"
      />

      {run.state === "computed" && isAdmin ? (
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-4">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="payroll-approve-reason" className={labelCx}>Sign-off reason (required)</label>
            <input
              id="payroll-approve-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              placeholder="e.g. Verified against contracts and leave records"
              className={inputCx}
            />
          </div>
          <Button
            variant="primary"
            size="sm"
            className="h-10 rounded-[12px]"
            disabled={pending || reason.trim().length < 4}
            onClick={() =>
              start(async () => {
                const r = await approvePayrollAction({ runId: run.id, reason: reason.trim() });
                if (r.ok) {
                  setReason("");
                  notifyToast({ tone: "ok", title: `Payroll approved · ${run.period}`, body: "Payslips locked and ready to disburse." });
                  router.refresh();
                } else {
                  notifyToast({ tone: "danger", title: "Approval failed", body: r.error ?? "Failed" });
                }
              })
            }
          >
            {pending ? "Approving…" : "Approve run"}
          </Button>
        </div>
      ) : null}

      {run.state === "approved" && canPrepare ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="mr-1 text-[12.5px] font-medium text-muted">Disburse:</span>
          <Button variant="primary" size="sm" disabled={pending} onClick={() => disburse("bank-file")}>
            Bank bulk-upload file
          </Button>
          <Button variant="secondary" size="sm" disabled={pending} onClick={() => disburse("manual")}>
            Manual transfers
          </Button>
          <Button variant="secondary" size="sm" disabled={pending} onClick={() => disburse("mpesa")}>
            M-Pesa
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

export function ContractsCard({
  contracts,
  tscSeconded,
  staff,
  canEdit,
}: {
  contracts: ContractRow[];
  tscSeconded: { id: string; name: string; role: string; tsc_no: string | null }[];
  staff: { id: string; name: string }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [staffId, setStaffId] = useState("");
  const [population, setPopulation] = useState<"bom" | "term">("bom");
  const [basic, setBasic] = useState("");
  const [frequency, setFrequency] = useState<"monthly" | "termly">("monthly");
  const [effectiveFrom, setEffectiveFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [editingName, setEditingName] = useState<string | null>(null);
  const basicRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? contracts.filter((c) => `${c.staff_name} ${c.staff_role} ${c.population}`.toLowerCase().includes(q)) : contracts;
  }, [contracts, search]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function startEditContract(c: ContractRow) {
    setStaffId(c.staff_id);
    setPopulation(c.population === "term" ? "term" : "bom");
    setBasic(formatMoneyField(String(Number(c.basic_cents) / 100)));
    setFrequency(c.frequency === "termly" ? "termly" : "monthly");
    setEffectiveFrom(c.effective_from.slice(0, 10));
    setEditingName(c.staff_name);
    requestAnimationFrame(() => basicRef.current?.focus());
  }

  function resetForm() {
    setStaffId("");
    setPopulation("bom");
    setBasic("");
    setFrequency("monthly");
    setEffectiveFrom(new Date().toISOString().slice(0, 10));
    setEditingName(null);
  }

  return (
    <Card className="min-w-0">
      <CardHead
        title="Staff contracts"
        sub="BOM and term-contract staff. Edit any contract below to revise pay; TSC-seconded staff stay on state payroll."
        action={
          editingName ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex h-8 items-center gap-1 rounded-pill border border-border bg-paper-50 px-3 text-[12px] font-semibold text-ink-950 hover:bg-paper-100"
            >
              <Plus size={12} aria-hidden /> New contract
            </button>
          ) : null
        }
      />

      {contracts.length > 5 ? (
        <input
          type="search"
          aria-label="Search contracts"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder="Search staff name or role…"
          className={`mb-3 ${inputCx}`}
        />
      ) : null}

      {contracts.length === 0 ? (
        <p className="py-3 text-[13px] text-muted">No contracts yet — add the first below.</p>
      ) : (
        <DataTable
          columns={[
            { key: "staff", title: "Staff" },
            { key: "terms", title: "Terms" },
            { key: "basic", title: "Basic", align: "right" },
            { key: "status", title: "Status" },
            ...(canEdit ? [{ key: "actions", title: "", align: "right" as const }] : []),
          ]}
          rows={visible.map((c) => ({
            staff: (
              <div>
                <span className="font-semibold text-ink-950">{c.staff_name}</span>
                <span className="block text-[11.5px] text-muted">{c.staff_role}</span>
              </div>
            ),
            terms: (
              <span className="text-[12.5px] text-muted">
                {c.population.toUpperCase()} · {c.frequency} · {c.effective_from}
              </span>
            ),
            basic: <Money cents={Number(c.basic_cents)} />,
            status: <StatusPill tone={c.active ? "ok" : "neutral"}>{c.active ? "Active" : "Ended"}</StatusPill>,
            ...(canEdit
              ? {
                  actions: (
                    <button
                      type="button"
                      onClick={() => startEditContract(c)}
                      className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100"
                    >
                      <Pencil size={11} aria-hidden /> Edit
                    </button>
                  ),
                }
              : {}),
          }))}
        />
      )}

      <TablePaginationBar
        total={filtered.length}
        page={safePage}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        noun="contracts"
      />

      {tscSeconded.length > 0 ? (
        <div className="mt-3 rounded-[10px] border border-border bg-paper-50 px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">TSC-seconded (state-paid, skipped)</p>
          <p className="mt-1 text-[12.5px] text-ink-950">{tscSeconded.map((t) => t.name).join(" · ")}</p>
        </div>
      ) : null}

      {canEdit ? (
        <form
          className="mt-4 grid gap-2.5 border-t border-border pt-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const amountNum = Number(basic.replace(/,/g, ""));
            if (!staffId || !Number.isFinite(amountNum) || amountNum <= 0) return;
            start(async () => {
              const r = await upsertContractAction({
                staffId,
                population,
                basicCents: Math.round(amountNum * 100),
                frequency,
                effectiveFrom,
              });
              if (r.ok) {
                notifyToast({
                  tone: "ok",
                  title: editingName ? `Contract updated · ${editingName}` : "Contract saved",
                  body: `Basic Ksh ${amountNum.toLocaleString("en-KE")} (${frequency}).`,
                });
                resetForm();
                router.refresh();
              } else {
                notifyToast({ tone: "danger", title: "Could not save contract", body: r.error ?? "Failed" });
              }
            });
          }}
        >
          <div>
            <label htmlFor="ctr-staff" className={labelCx}>
              {editingName ? `Editing contract (${editingName})` : "Staff *"}
            </label>
            <select
              id="ctr-staff"
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              required
              disabled={Boolean(editingName)}
              className={inputCx}
            >
              <option value="">Choose staff…</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ctr-pop" className={labelCx}>Population</label>
            <select
              id="ctr-pop"
              value={population}
              onChange={(e) => setPopulation(e.target.value as "bom" | "term")}
              className={inputCx}
            >
              <option value="bom">BOM / board-employed</option>
              <option value="term">Term contract</option>
            </select>
          </div>
          <div>
            <label htmlFor="ctr-basic" className={labelCx}>Basic (Ksh) *</label>
            <input
              ref={basicRef}
              id="ctr-basic"
              value={basic}
              onChange={(e) => setBasic(formatMoneyField(e.target.value))}
              inputMode="decimal"
              placeholder="35,000"
              required
              className={inputCx}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="ctr-freq" className={labelCx}>Frequency</label>
              <select
                id="ctr-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as "monthly" | "termly")}
                className={inputCx}
              >
                <option value="monthly">Monthly</option>
                <option value="termly">Termly (÷3/mo)</option>
              </select>
            </div>
            <div>
              <label htmlFor="ctr-from" className={labelCx}>Effective from</label>
              <input
                id="ctr-from"
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                required
                className={inputCx}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" variant="primary" size="sm" className="h-10 rounded-[12px]" disabled={pending || !staffId || !basic}>
              {pending ? "Saving…" : editingName ? "Update contract" : "Save contract"}
            </Button>
            {editingName ? (
              <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                Cancel edit
              </Button>
            ) : null}
          </div>
        </form>
      ) : null}
    </Card>
  );
}
