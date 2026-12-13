import { requireSession, requireBootstrap, getStaffDetail } from "@/lib/api";
import { BackButton } from "@/components/BackButton";
import { StaffRowActions } from "../../StaffRegister";
import { Card, CardHead, KpiCard, Money, SerifHeader, StatusPill } from "@mandela/ui";
import { redirect } from "next/navigation";
import Link from "next/link";

/**
 * Staff 360 — one profile for a teacher or support staff member: contact,
 * employment terms, payroll and statutory numbers, bank destination, and the
 * emergency and health file. Same layout as the learner 360 page.
 */
export default async function StaffProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (me.principal.role !== "admin" && me.principal.role !== "principal") redirect("/app/people");

  const data = await getStaffDetail(id);
  if (!data || "error" in data) {
    return (
      <div>
        <SerifHeader crumb="People / Staff Register" title={<>Staff member not found.</>} sub="The record may have been removed." />
        <p className="mt-s5 text-sm text-muted">
          <Link href="/app/people/staff" className="underline">
            Back to the staff register
          </Link>
        </p>
      </div>
    );
  }

  const s = data.staff;
  const contract = data.contract;
  const classList = (s.classes ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  return (
    <div className="flex flex-col gap-s6">
      <SerifHeader
        crumb="People / Staff profile"
        title={<>{s.full_name}</>}
        sub={`${s.role}${s.designation ? ` · ${s.designation}` : ""}${s.employment_type ? ` · ${s.employment_type.toUpperCase()}` : ""}${s.active ? "" : " · inactive"}`}
        actions={<BackButton href="/app/people/staff" />}
      />

      <div className="grid gap-s3h xl:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-s3h">
          <div className="grid grid-cols-2 gap-s3h xl:grid-cols-4">
            <KpiCard label="Role" value={s.role} note={s.active ? "Active on the register" : "Inactive"} tone={s.active ? "ok" : "neutral"} />
            <KpiCard label="Classes" value={classList.length} note={classList.join(", ") || "No class assigned"} />
            <KpiCard
              label="Basic salary"
              value={contract ? <Money cents={contract.basic_cents} /> : "—"}
              note={contract ? `${contract.population.toUpperCase()} · ${contract.frequency}` : "No payroll contract"}
              tone={contract ? "ok" : "warn"}
            />
            <KpiCard
              label="Leave this year"
              value={`${data.leave.approvedDays} d`}
              note={data.leave.pending > 0 ? `${data.leave.pending} request(s) pending` : "No pending request"}
              tone={data.leave.pending > 0 ? "warn" : "neutral"}
            />
          </div>

          <Card>
            <CardHead title="Contact" sub="How the school reaches this staff member." />
            <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
              <Row k="Email" v={s.email ?? "—"} />
              <Row k="Phone" v={s.phone ?? "—"} />
              <Row k="Town / county" v={s.county ?? "—"} />
              <Row k="Postal address" v={s.postal_address ?? "—"} />
            </dl>
          </Card>

          <Card>
            <CardHead title="Employment" sub="Terms, register numbers and the classes this staff member covers." />
            <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
              <Row k="Role" v={s.role} />
              <Row k="Designation" v={s.designation ?? "—"} />
              <Row k="Employed by" v={s.employment_type ? s.employment_type.toUpperCase() : "—"} />
              <Row k="Date joined" v={s.date_joined ?? "—"} />
              <Row k="TSC number" v={<span className="font-mono text-xs">{s.tsc_no ?? "—"}</span>} />
              <Row
                k="Classes"
                v={
                  classList.length > 0 ? (
                    <span className="flex flex-wrap justify-end gap-1.5">
                      {classList.map((c) => (
                        <StatusPill key={c} tone="neutral">
                          {c}
                        </StatusPill>
                      ))}
                    </span>
                  ) : (
                    "—"
                  )
                }
              />
            </dl>
          </Card>

          <Card>
            <CardHead
              title="Sections led"
              sub="Clubs, houses and duties where this staff member is the patron."
              action={
                <Link href="/app/people/conduct" className="text-[12px] font-semibold text-pine-700 underline decoration-paper-300 underline-offset-4">
                  Conduct &amp; Welfare
                </Link>
              }
            />
            {data.sections.length === 0 ? (
              <p className="p-s5 text-sm text-muted">Not leading a section yet.</p>
            ) : (
              <div className="flex flex-wrap gap-s2 px-s5 pb-s4">
                {data.sections.map((sec) => (
                  <StatusPill key={sec.name} tone="neutral">
                    {sec.name} · {sec.kind}
                  </StatusPill>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHead
              title="Leave history"
              sub="Requests raised and decided for this staff member."
              action={
                <Link href="/app/people/hr" className="text-[12px] font-semibold text-pine-700 underline decoration-paper-300 underline-offset-4">
                  HR &amp; Leave
                </Link>
              }
            />
            {data.leaveHistory.length === 0 ? (
              <p className="p-s5 text-sm text-muted">No leave requests yet.</p>
            ) : (
              <div className="flex flex-col divide-y divide-paper-200 px-s5 pb-s4">
                {data.leaveHistory.map((l) => (
                  <div key={l.id} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-ink-950">
                        {l.kind} · {l.days} day{l.days === 1 ? "" : "s"}
                      </p>
                      <StatusPill tone={l.state === "approved" ? "ok" : l.state === "rejected" ? "danger" : l.state === "cancelled" ? "neutral" : "warn"}>
                        {l.state}
                      </StatusPill>
                    </div>
                    <p className="text-[11.5px] text-muted">
                      {l.starts_on} → {l.ends_on}
                      {l.decision_reason ? ` · “${l.decision_reason}”` : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHead
              title="Payroll and statutory"
              sub="What the payslip, PAYE, NSSF and SHIF returns read."
              action={
                <Link href="/app/people/payroll" className="text-[12px] font-semibold text-pine-700 underline decoration-paper-300 underline-offset-4">
                  Payroll
                </Link>
              }
            />
            <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
              <Row k="Payroll population" v={contract ? contract.population.toUpperCase() : "No contract"} />
              <Row k="Basic salary" v={contract ? <Money cents={contract.basic_cents} /> : "—"} />
              <Row k="Frequency" v={contract ? contract.frequency : "—"} />
              <Row k="Effective from" v={contract ? contract.effective_from : "—"} />
              <Row k="KRA PIN" v={<span className="font-mono text-xs">{s.kra_pin ?? "—"}</span>} />
              <Row k="NSSF number" v={<span className="font-mono text-xs">{s.nssf_no ?? "—"}</span>} />
              <Row k="SHIF / NHIF number" v={<span className="font-mono text-xs">{s.shif_no ?? "—"}</span>} />
            </dl>
          </Card>

          <Card>
            <CardHead title="Bank for net pay" sub="Where the salary lands. A missing account keeps the staff member off the bank listing." />
            <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
              <Row k="Bank" v={s.bank_name ?? "—"} />
              <Row k="Branch" v={s.bank_branch ?? "—"} />
              <Row k="Account name" v={s.bank_account_name ?? "—"} />
              <Row k="Account number" v={<span className="font-mono text-xs">{s.bank_account_no ?? "—"}</span>} />
            </dl>
          </Card>
        </div>

        <div className="flex flex-col gap-s3h">
          <Card>
            <CardHead title="Emergency and health" sub="For the clinic and the emergency call." />
            <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
              <Row k="Next of kin" v={s.next_of_kin_name ?? "—"} />
              <Row k="Relationship" v={s.next_of_kin_relationship ?? "—"} />
              <Row k="Kin phone" v={s.next_of_kin_phone ?? "—"} />
              <Row k="Blood group" v={s.blood_group ?? "—"} />
              <Row k="Allergies" v={s.allergies ?? "—"} />
              <Row k="Chronic" v={s.chronic_conditions ?? "—"} />
              <Row k="Medical note" v={s.medical_notes ?? "—"} />
            </dl>
          </Card>

          <Card>
            <CardHead title="Record" sub="Identity as data." />
            <dl className="flex flex-col gap-s2 px-s5 pb-s5 text-sm">
              <Row k="Status" v={<StatusPill tone={s.active ? "ok" : "neutral"}>{s.active ? "active" : "inactive"}</StatusPill>} />
              <Row k="Gender" v={s.gender ?? "—"} />
              <Row k="Date of birth" v={s.date_of_birth ?? "—"} />
              <Row k="National ID" v={<span className="font-mono text-xs">{s.national_id ?? "—"}</span>} />
              <Row k="Staff ID" v={<span className="font-mono text-[11px]">{s.id.slice(0, 8)}</span>} />
            </dl>
            <div className="border-t border-paper-200 px-s5 py-s4">
              <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-500">Status</p>
              <StaffRowActions
                id={s.id}
                name={s.full_name}
                active={s.active}
                role={s.role}
                isLastPrincipal={false}
              />
            </div>
            <div className="flex flex-wrap gap-s2 border-t border-paper-200 px-s5 py-s4">
              <Link
                href="/app/people/hr"
                className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-pine-700 hover:border-pine-300"
              >
                HR &amp; Leave
              </Link>
              <Link
                href="/app/people/staff"
                className="inline-flex h-9 items-center rounded-pill border border-paper-300 px-4 text-[12.5px] font-semibold text-pine-700 hover:border-pine-300"
              >
                Back to the register
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-[12px] uppercase tracking-wide text-muted">{k}</dt>
      <dd className="text-right text-[13.5px] text-ink-950">{v}</dd>
    </div>
  );
}
