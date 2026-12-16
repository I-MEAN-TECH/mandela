"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Pencil, X } from "lucide-react";
import { Button, Card, CardHead, DataTable, EmptyState, StatusPill, Wizard } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { updateStaffAction, type StaffRow } from "@/lib/api";

const inputCx =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";
const labelCx = "mb-1 block text-[12px] font-medium text-muted";

const ROLES = [
  { value: "teacher", label: "Teacher" },
  { value: "bursar", label: "Bursar" },
  { value: "principal", label: "Principal" },
  { value: "admin", label: "Admin" },
  { value: "counter", label: "Counter" },
  { value: "driver", label: "Driver" },
] as const;

type RoleGroup = "" | "teacher" | "leadership" | "finance" | "support";

export function StaffDirectoryClient({
  rows,
  principalsActive,
  classCodes,
}: {
  rows: StaffRow[];
  principalsActive: number;
  classCodes: { code: string; name: string }[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [roleGroup, setRoleGroup] = useState<RoleGroup>("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [editing, setEditing] = useState<StaffRow | null>(null);

  const counts = useMemo(() => {
    let teacher = 0;
    let leadership = 0;
    let finance = 0;
    let support = 0;
    for (const s of rows) {
      if (s.role === "teacher") teacher++;
      else if (s.role === "admin" || s.role === "principal") leadership++;
      else if (s.role === "bursar" || s.role === "counter") finance++;
      else support++;
    }
    return { all: rows.length, teacher, leadership, finance, support };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((s) => {
      if (statusFilter === "active" && !s.active) return false;
      if (statusFilter === "inactive" && s.active) return false;
      if (roleGroup === "teacher" && s.role !== "teacher") return false;
      if (roleGroup === "leadership" && !["admin", "principal"].includes(s.role)) return false;
      if (roleGroup === "finance" && !["bursar", "counter"].includes(s.role)) return false;
      if (roleGroup === "support" && ["teacher", "admin", "principal", "bursar", "counter"].includes(s.role)) return false;
      if (q) {
        const hay = `${s.full_name} ${s.role} ${s.email ?? ""} ${s.phone ?? ""} ${s.tsc_no ?? ""} ${s.national_id ?? ""} ${s.kra_pin ?? ""} ${s.designation ?? ""} ${s.classes ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, roleGroup, statusFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const hasFilters = Boolean(search || roleGroup || statusFilter);

  function exportCsv() {
    const cell = (value: string) => {
      const safe = /^[=+@-]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const header = ["Name", "Role", "Employed by", "Designation", "Email", "Phone", "TSC No", "National ID", "KRA PIN", "Classes", "Status"];
    const body = filtered.map((s) => [
      s.full_name,
      s.role,
      s.employment_type ?? "",
      s.designation ?? "",
      s.email ?? "",
      s.phone ?? "",
      s.tsc_no ?? "",
      s.national_id ?? "",
      s.kra_pin ?? "",
      s.classes ?? "",
      s.active ? "Active" : "Inactive",
    ]);
    const blob = new Blob([`\uFEFF${[header, ...body].map((line) => line.map(cell).join(",")).join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `staff-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(href);
    notifyToast({ tone: "ok", title: "Staff CSV exported", body: `${filtered.length} staff records exported.` });
  }

  const chips = (
    [
      { key: "", label: "All", count: counts.all },
      { key: "teacher", label: "Teachers", count: counts.teacher },
      { key: "leadership", label: "Leadership", count: counts.leadership },
      { key: "finance", label: "Bursar & Counter", count: counts.finance },
      { key: "support", label: "Support", count: counts.support },
    ] satisfies { key: RoleGroup; label: string; count: number }[]
  ).filter((c) => c.key === "" || c.count > 0);

  return (
    <Card className="min-w-0">
      <CardHead
        title="Staff register"
        sub={`${rows.length} staff · ${rows.filter((s) => s.active).length} active`}
        action={
          <Button
            variant="secondary"
            size="sm"
            className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
            onClick={exportCsv}
            disabled={filtered.length === 0}
          >
            Export {filtered.length} rows
          </Button>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No staff yet" body="Add your first staff member on the right." />
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by staff role">
              {chips.map((chip) => {
                const active = roleGroup === chip.key;
                return (
                  <button
                    key={chip.key || "all"}
                    type="button"
                    onClick={() => {
                      setRoleGroup(chip.key);
                      setPage(0);
                    }}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1 text-[12px] font-semibold transition-colors sm:min-h-[32px] ${
                      active
                        ? "border-ink-950 bg-ink-950 text-bg"
                        : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span className={active ? "text-bg/75" : "text-muted"}>{chip.count}</span>
                  </button>
                );
              })}
            </div>
            {hasFilters ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearch("");
                  setRoleGroup("");
                  setStatusFilter("");
                  setPage(0);
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>

          <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr]">
            <input
              type="search"
              aria-label="Search staff register"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search name, email, phone, TSC, or National ID…"
              className={inputCx}
            />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | "active" | "inactive");
                setPage(0);
              }}
              className={inputCx}
            >
              <option value="">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="py-4 text-[13px] text-muted">No staff match these filters.</p>
          ) : (
            <DataTable
              columns={[
                { key: "name", title: "Staff" },
                { key: "contacts", title: "Contacts" },
                { key: "register", title: "TSC / ID" },
                { key: "status", title: "Status" },
                { key: "actions", title: "", align: "right" },
              ]}
              rows={visible.map((s) => ({
                name: (
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-ink-950">{s.full_name}</span>
                      <span className="rounded-pill border border-border bg-paper-50 px-2 py-0.5 text-[11px] font-medium capitalize text-muted">
                        {s.role}
                      </span>
                    </div>
                    {s.classes ? <span className="block text-[11.5px] text-muted">Classes: {s.classes}</span> : null}
                  </div>
                ),
                contacts: (
                  <div className="text-[12px] text-muted">
                    <span className="block text-ink-950">{s.email ?? "—"}</span>
                    <span>{s.phone ?? "No phone"}</span>
                  </div>
                ),
                register: (
                  <div className="font-mono text-[11.5px] text-muted">
                    <span className="block">TSC: {s.tsc_no ?? "—"}</span>
                    <span>ID: {s.national_id ?? "—"}</span>
                  </div>
                ),
                status: <StatusPill tone={s.active ? "ok" : "neutral"}>{s.active ? "Active" : "Inactive"}</StatusPill>,
                actions: (
                  <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                    <Link
                      href={`/app/people/staff/${s.id}`}
                      className="inline-flex min-h-[36px] items-center rounded-[8px] px-2.5 text-[11.5px] font-semibold text-ok hover:bg-paper-100 sm:min-h-[32px]"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEditing(s)}
                      className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100 sm:min-h-[32px]"
                    >
                      <Pencil size={11} aria-hidden /> Edit
                    </button>
                    <StaffRowActions
                      id={s.id}
                      name={s.full_name}
                      active={s.active}
                      role={s.role}
                      isLastPrincipal={s.role === "principal" && principalsActive <= 1}
                    />
                  </div>
                ),
              }))}
            />
          )}

          <TablePaginationBar
            total={filtered.length}
            page={safePage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            noun="staff"
          />
        </div>
      )}

      {editing ? (
        <EditStaffDialog
          staff={editing}
          classCodes={classCodes}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      ) : null}
    </Card>
  );
}

function EditStaffDialog({
  staff,
  classCodes,
  onClose,
  onSaved,
}: {
  staff: StaffRow;
  classCodes: { code: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [role, setRole] = useState(staff.role);
  const [phone, setPhone] = useState(staff.phone ?? "");
  const [classes, setClasses] = useState(staff.classes ?? "");
  const [tscNo, setTscNo] = useState(staff.tsc_no ?? "");
  const [nationalId, setNationalId] = useState(staff.national_id ?? "");
  const [gender, setGender] = useState(staff.gender ?? "");
  const [dateOfBirth, setDateOfBirth] = useState((staff.date_of_birth ?? "").slice(0, 10));
  const [county, setCounty] = useState(staff.county ?? "");
  const [postalAddress, setPostalAddress] = useState(staff.postal_address ?? "");
  const [employmentType, setEmploymentType] = useState(staff.employment_type ?? "");
  const [dateJoined, setDateJoined] = useState((staff.date_joined ?? "").slice(0, 10));
  const [designation, setDesignation] = useState(staff.designation ?? "");
  const [department, setDepartment] = useState(staff.department ?? "");
  const [kraPin, setKraPin] = useState(staff.kra_pin ?? "");
  const [nssfNo, setNssfNo] = useState(staff.nssf_no ?? "");
  const [shifNo, setShifNo] = useState(staff.shif_no ?? "");
  const [bankName, setBankName] = useState(staff.bank_name ?? "");
  const [bankBranch, setBankBranch] = useState(staff.bank_branch ?? "");
  const [bankAccountName, setBankAccountName] = useState(staff.bank_account_name ?? "");
  const [bankAccountNo, setBankAccountNo] = useState(staff.bank_account_no ?? "");
  const [nokName, setNokName] = useState(staff.next_of_kin_name ?? "");
  const [nokRel, setNokRel] = useState(staff.next_of_kin_relationship ?? "");
  const [nokPhone, setNokPhone] = useState(staff.next_of_kin_phone ?? "");
  const [bloodGroup, setBloodGroup] = useState(staff.blood_group ?? "");
  const [allergies, setAllergies] = useState(staff.allergies ?? "");
  const [chronic, setChronic] = useState(staff.chronic_conditions ?? "");
  const [medNotes, setMedNotes] = useState(staff.medical_notes ?? "");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setErr(null);
    setSaving(true);
    const res = await updateStaffAction({
      id: staff.id,
      role,
      phone: phone.trim() || undefined,
      classes: classes
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      tscNo: tscNo.trim() || undefined,
      nationalId: nationalId.trim() || undefined,
      gender: gender === "M" || gender === "F" ? gender : null,
      dateOfBirth: dateOfBirth || null,
      county: county.trim() || null,
      postalAddress: postalAddress.trim() || null,
      employmentType: (employmentType || null) as "tsc" | "bom" | "term" | "intern" | null,
      dateJoined: dateJoined || null,
      designation: designation.trim() || null,
      department: department.trim() || null,
      kraPin: kraPin.trim() || null,
      nssfNo: nssfNo.trim() || null,
      shifNo: shifNo.trim() || null,
      bankName: bankName.trim() || null,
      bankBranch: bankBranch.trim() || null,
      bankAccountName: bankAccountName.trim() || null,
      bankAccountNo: bankAccountNo.trim() || null,
      nextOfKinName: nokName.trim() || null,
      nextOfKinRelationship: nokRel.trim() || null,
      nextOfKinPhone: nokPhone.trim() || null,
      bloodGroup: bloodGroup.trim() || null,
      allergies: allergies.trim() || null,
      chronicConditions: chronic.trim() || null,
      medicalNotes: medNotes.trim() || null,
    });
    setSaving(false);
    if (!res.ok) {
      const msg = res.error ?? "Could not update staff member.";
      setErr(msg);
      notifyToast({ tone: "danger", title: "Staff update failed", body: msg });
      setSaving(false);
      return { error: msg };
    }
    notifyToast({ tone: "ok", title: `Updated · ${staff.full_name}`, body: "Changes saved to audit trail." });
    setSaving(false);
    return `Updated · ${staff.full_name}`;
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${staff.full_name}`}
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-[var(--radius)] border border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <Wizard
          doneTitle="Staff updated"
          doneHint="Changes saved to audit trail."
          renderDoneActions={() => <Button size="sm" onClick={onSaved}>Close</Button>}
          steps={[
            {
              title: "Details",
              hint: "Edit this staff member.",
              content: (
                <div>
        <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Edit staff member</p>
            <h3 className="font-display text-lg font-bold text-ink-950">{staff.full_name}</h3>
            <p className="text-[12px] text-muted">{staff.email ?? "No email"}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-pill border border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
          >
            <X size={15} aria-hidden />
          </button>
        </div>

        <div className="mt-3 grid gap-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="es-role" className={labelCx}>
                Role
              </label>
              <select id="es-role" value={role} onChange={(e) => setRole(e.target.value)} className={inputCx}>
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="es-phone" className={labelCx}>
                Phone
              </label>
              <input id="es-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712..." className={inputCx} />
            </div>
          </div>

          <div>
            <label htmlFor="es-classes" className={labelCx}>
              Classes taught (comma-separated)
            </label>
            <input
              id="es-classes"
              value={classes}
              onChange={(e) => setClasses(e.target.value)}
              placeholder={classCodes.map((c) => c.code).join(", ") || "e.g. 7B, 8A"}
              className={inputCx}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="es-tsc" className={labelCx}>
                TSC number
              </label>
              <input id="es-tsc" value={tscNo} onChange={(e) => setTscNo(e.target.value)} className={inputCx} />
            </div>
            <div>
              <label htmlFor="es-nid" className={labelCx}>
                National ID
              </label>
              <input id="es-nid" value={nationalId} onChange={(e) => setNationalId(e.target.value)} className={inputCx} />
            </div>
          </div>

          <fieldset className="grid gap-2 rounded-[10px] border border-border bg-paper-50 p-2.5">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              Person and employment
            </legend>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="es-gender" className={labelCx}>Gender</label>
                <select id="es-gender" value={gender} onChange={(e) => setGender(e.target.value)} className={inputCx}>
                  <option value="">Not set</option>
                  <option value="F">Female</option>
                  <option value="M">Male</option>
                </select>
              </div>
              <div>
                <label htmlFor="es-dob" className={labelCx}>Date of birth</label>
                <input id="es-dob" type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-emptype" className={labelCx}>Employed by</label>
                <select id="es-emptype" value={employmentType} onChange={(e) => setEmploymentType(e.target.value)} className={inputCx}>
                  <option value="">Not set</option>
                  <option value="tsc">TSC</option>
                  <option value="bom">Board of Management</option>
                  <option value="term">Term contract</option>
                  <option value="intern">Intern</option>
                </select>
              </div>
              <div>
                <label htmlFor="es-joined" className={labelCx}>Date joined</label>
                <input id="es-joined" type="date" value={dateJoined} onChange={(e) => setDateJoined(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-desig" className={labelCx}>Designation</label>
                <input id="es-desig" value={designation} onChange={(e) => setDesignation(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-dept" className={labelCx}>Department</label>
                <input id="es-dept" value={department} onChange={(e) => setDepartment(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-county" className={labelCx}>Town / county</label>
                <input id="es-county" value={county} onChange={(e) => setCounty(e.target.value)} className={inputCx} />
              </div>
            </div>
            <div>
              <label htmlFor="es-postal" className={labelCx}>Postal address</label>
              <input id="es-postal" value={postalAddress} onChange={(e) => setPostalAddress(e.target.value)} className={inputCx} />
            </div>
          </fieldset>

          <fieldset className="grid gap-2 rounded-[10px] border border-border bg-paper-50 p-2.5">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              Payroll and statutory
            </legend>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="es-kra" className={labelCx}>KRA PIN</label>
                <input id="es-kra" value={kraPin} onChange={(e) => setKraPin(e.target.value.toUpperCase())} className={`${inputCx} font-mono`} />
              </div>
              <div>
                <label htmlFor="es-nssf" className={labelCx}>NSSF</label>
                <input id="es-nssf" value={nssfNo} onChange={(e) => setNssfNo(e.target.value)} className={`${inputCx} font-mono`} />
              </div>
              <div>
                <label htmlFor="es-shif" className={labelCx}>SHIF / NHIF</label>
                <input id="es-shif" value={shifNo} onChange={(e) => setShifNo(e.target.value)} className={`${inputCx} font-mono`} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="es-bank" className={labelCx}>Bank</label>
                <input id="es-bank" value={bankName} onChange={(e) => setBankName(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-branch" className={labelCx}>Branch</label>
                <input id="es-branch" value={bankBranch} onChange={(e) => setBankBranch(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-accname" className={labelCx}>Account name</label>
                <input id="es-accname" value={bankAccountName} onChange={(e) => setBankAccountName(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-accno" className={labelCx}>Account number</label>
                <input id="es-accno" value={bankAccountNo} onChange={(e) => setBankAccountNo(e.target.value)} className={`${inputCx} font-mono`} />
              </div>
            </div>
          </fieldset>

          <fieldset className="grid gap-2 rounded-[10px] border border-border bg-paper-50 p-2.5">
            <legend className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
              Emergency and health
            </legend>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="es-nok" className={labelCx}>Next of kin</label>
                <input id="es-nok" value={nokName} onChange={(e) => setNokName(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-nokrel" className={labelCx}>Relationship</label>
                <input id="es-nokrel" value={nokRel} onChange={(e) => setNokRel(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-nokphone" className={labelCx}>Phone</label>
                <input id="es-nokphone" value={nokPhone} onChange={(e) => setNokPhone(e.target.value)} className={inputCx} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="es-blood" className={labelCx}>Blood group</label>
                <input id="es-blood" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-allergy" className={labelCx}>Allergies</label>
                <input id="es-allergy" value={allergies} onChange={(e) => setAllergies(e.target.value)} className={inputCx} />
              </div>
              <div>
                <label htmlFor="es-chronic" className={labelCx}>Chronic</label>
                <input id="es-chronic" value={chronic} onChange={(e) => setChronic(e.target.value)} className={inputCx} />
              </div>
            </div>
            <div>
              <label htmlFor="es-med" className={labelCx}>Medical note</label>
              <input id="es-med" value={medNotes} onChange={(e) => setMedNotes(e.target.value)} className={inputCx} />
            </div>
          </fieldset>
        </div>

        {err ? <p className="mt-2.5 text-[12.5px] font-semibold text-danger">{err}</p> : null}
                </div>
              ),
              validate: () => null,
              answers: [{ label: "Name", value: staff.full_name }, { label: "Role", value: role }],
            },
          ]}
          onConfirm={submit}
        />
        <div className="mt-4 flex justify-end">
          <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}

export function StaffRowActions({
  id,
  name,
  active,
  role,
  isLastPrincipal,
}: {
  id: string;
  name?: string;
  active: boolean;
  role: string;
  isLastPrincipal: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function toggle() {
    start(async () => {
      const res = await updateStaffAction({ id, active: !active });
      if (!res.ok) {
        notifyToast({ tone: "danger", title: "Could not update staff", body: res.error ?? "Update failed" });
        return;
      }
      notifyToast({
        tone: active ? "warn" : "ok",
        title: `${name ?? "Staff"} ${active ? "deactivated" : "reactivated"}`,
      });
      router.refresh();
    });
  }

  return (
    <>
      {role === "principal" && active && isLastPrincipal ? (
        <span className="text-[11px] text-muted">Last principal</span>
      ) : (
        <button
          type="button"
          onClick={toggle}
          disabled={pending}
          className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-muted hover:bg-paper-100 hover:text-ink-950 disabled:opacity-50 sm:min-h-[32px]"
        >
          {active ? "Deactivate" : "Reactivate"}
        </button>
      )}
    </>
  );
}
