import { requireSession, requireBootstrap, getStaffDirectoryResult, getClassesResult } from "@/lib/api";
import { UsersRound, GraduationCap, ShieldCheck, IdCard } from "lucide-react";
import { Card, CardHead, KpiCard, EmptyState, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { PeopleSubNav } from "../PeopleSubNav";
import { AddStaffForm, StaffDirectoryClient } from "../StaffRegister";

/**
 * People › Staff Register — Schoolhouse workbench: headcount KPIs,
 * searchable/paginated register with edit & status controls, and add-staff form.
 */
export default async function StaffRegisterPage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  const role = me.principal.role;
  if (!(role === "admin" || role === "principal")) redirect("/app/people");

  const [staff, classes] = await Promise.all([getStaffDirectoryResult(), getClassesResult()]);
  if ("error" in staff) {
    return (
      <div className="grid gap-3.5">
        <SerifHeader crumb="People / Staff Register" title="Staff register." actions={<AppLiveBar />} />
        <EmptyState title="Staff register unavailable" body="We could not load staff records. Try again shortly." />
      </div>
    );
  }
  const rows = staff.staff;
  const active = rows.filter((s) => s.active).length;
  const teachers = rows.filter((s) => s.role === "teacher" && s.active).length;
  const leadership = rows.filter((s) => ["admin", "principal"].includes(s.role) && s.active).length;
  const withNationalId = rows.filter((s) => s.active && s.national_id).length;
  const missingId = active - withNationalId;
  const principalsActive = rows.filter((s) => s.role === "principal" && s.active).length;
  const classCodes = "error" in classes ? [] : classes.classes.map((c) => ({ code: c.code, name: c.name }));

  return (
    <div>
      <SerifHeader
        crumb="People"
        title={<>Staff register.</>}
        sub="Every staff member on the books — roles, contacts, TSC/National IDs, and class assignments. Writes are audit-logged."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/people" variant="secondary" size="sm">
              People overview
            </ButtonLink>
            <ButtonLink href="#new-staff-form" variant="primary" size="sm">
              Add staff
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <PeopleSubNav activeHref="/app/people/staff" role={me.principal.role} />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            hot
            label="Active staff"
            value={active}
            note={`${rows.length - active} inactive · ${rows.length} total`}
            icon={<UsersRound size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Teachers"
            value={teachers}
            note="Active classroom staff"
            icon={<GraduationCap size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Leadership"
            value={leadership}
            note="Admin + Principal"
            icon={<ShieldCheck size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="National ID on file"
            value={withNationalId}
            note={missingId > 0 ? `${missingId} missing ID` : `All ${active} active`}
            tone={missingId > 0 ? "warn" : "ok"}
            icon={<IdCard size={18} strokeWidth={1.9} />}
          />
        </div>

        {"error" in classes ? (
          <p className="rounded-[10px] border border-warn/30 bg-warn-bg p-3 text-[13px] text-warn" role="status">
            Class options are unavailable. Staff records are still visible, though class assignment codes cannot load.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.8fr)]">
          <StaffDirectoryClient rows={rows} principalsActive={principalsActive} classCodes={classCodes} />

          <Card id="new-staff-form" className="scroll-mt-6 self-start">
            <CardHead title="Add staff member" sub="Creates an audit-logged staff record" />
            <AddStaffForm classCodes={classCodes} />
          </Card>
        </div>
      </div>
    </div>
  );
}
