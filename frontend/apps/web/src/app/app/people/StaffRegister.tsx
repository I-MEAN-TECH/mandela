"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X } from "lucide-react";
import { Button, Card, CardHead, DataTable, EmptyState, StatusPill } from "@mandela/ui";
import { ErrorSummary, Field, useForm, inputCls } from "@/components/Form";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { createStaffAction, updateStaffAction, type StaffRow } from "@/lib/api";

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
        const hay = `${s.full_name} ${s.role} ${s.email ?? ""} ${s.phone ?? ""} ${s.tsc_no ?? ""} ${s.national_id ?? ""} ${s.classes ?? ""}`.toLowerCase();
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
    const header = ["Name", "Role", "Email", "Phone", "TSC No", "National ID", "Classes", "Status"];
    const body = filtered.map((s) => [
      s.full_name,
      s.role,
      s.email ?? "",
      s.phone ?? "",
      s.tsc_no ?? "",
      s.national_id ?? "",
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
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
    });
    setSaving(false);
    if (!res.ok) {
      const msg = res.error ?? "Could not update staff member.";
      setErr(msg);
      notifyToast({ tone: "danger", title: "Staff update failed", body: msg });
      return;
    }
    notifyToast({ tone: "ok", title: `Updated · ${staff.full_name}`, body: "Changes saved to audit trail." });
    onSaved();
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${staff.full_name}`}
      onClick={onClose}
    >
      <form
        className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
      >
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
        </div>

        {err ? <p className="mt-2.5 text-[12.5px] font-semibold text-danger">{err}</p> : null}

        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function AddStaffForm({ classCodes }: { classCodes: { code: string; name: string }[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const form = useForm({
    fields: {
      fullName: {
        label: "Full name",
        required: true,
        validate: (v) => (v.trim().length < 3 ? "must be at least 3 characters" : null),
      },
      email: {
        label: "School email",
        required: true,
        validate: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? null : "must look like name@school"),
      },
      phone: {
        label: "Phone",
        validate: (v) => {
          if (!v.trim()) return null;
          const digits = v.replace(/\D/g, "");
          return /^(?:254|\+254|0)?[17]\d{8}$/.test(digits) ? null : "must be a Kenyan number, e.g. 0712 345 678";
        },
      },
      role: { label: "Role" },
      classes: { label: "Classes" },
      tscNo: { label: "TSC number" },
      nationalId: { label: "National ID" },
    },
    initial: { role: "teacher" },
    onSubmit: (values) =>
      start(async () => {
        const res = await createStaffAction({
          fullName: (values.fullName ?? "").trim(),
          email: (values.email ?? "").trim(),
          phone: values.phone ? values.phone.trim() : undefined,
          role: values.role || "teacher",
          classes: values.classes ? values.classes.split(",").map((c) => c.trim()).filter(Boolean) : [],
          tscNo: values.tscNo ? values.tscNo.trim() : undefined,
          nationalId: values.nationalId ? values.nationalId.trim() : undefined,
        });
        if (res.ok) {
          const name = (values.fullName ?? "").trim();
          setMsg(`${name} added to the register.`);
          notifyToast({ tone: "ok", title: "Staff member added", body: `${name} added to register.` });
          form.reset();
          router.refresh();
        } else {
          const err = res.error ?? "Could not add staff";
          setMsg(err);
          notifyToast({ tone: "danger", title: "Could not add staff", body: err });
        }
      }),
  });

  return (
    <form onSubmit={form.handleSubmit} noValidate className="grid gap-2.5">
      <ErrorSummary errors={form.summary} />

      <Field name="fullName" label="Full name" error={form.errorFor("fullName")}>
        <input {...form.bind("fullName")} autoComplete="off" className={inputCls(Boolean(form.errorFor("fullName")))} />
      </Field>

      <Field name="email" label="School email" hint="This is how the staff member signs in" error={form.errorFor("email")}>
        <input {...form.bind("email")} type="email" autoComplete="off" className={inputCls(Boolean(form.errorFor("email")))} />
      </Field>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <Field name="phone" label="Phone" optional hint="07… / +2547…" error={form.errorFor("phone")}>
          <input {...form.bind("phone")} type="tel" autoComplete="off" className={inputCls(Boolean(form.errorFor("phone")))} />
        </Field>

        <Field name="role" label="Role" error={form.errorFor("role")}>
          <select {...form.bind("role")} className={inputCls(Boolean(form.errorFor("role")))}>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field
        name="classes"
        label="Classes taught"
        optional
        hint={classCodes.length > 0 ? `Codes: ${classCodes.map((c) => c.code).join(", ")}` : "Leave empty for non-teaching roles"}
        error={form.errorFor("classes")}
      >
        <input {...form.bind("classes")} autoComplete="off" className={inputCls(Boolean(form.errorFor("classes")))} />
      </Field>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <Field name="tscNo" label="TSC number" optional error={form.errorFor("tscNo")}>
          <input {...form.bind("tscNo")} autoComplete="off" className={inputCls(Boolean(form.errorFor("tscNo")))} />
        </Field>
        <Field name="nationalId" label="National ID" optional error={form.errorFor("nationalId")}>
          <input {...form.bind("nationalId")} autoComplete="off" className={inputCls(Boolean(form.errorFor("nationalId")))} />
        </Field>
      </div>

      {msg ? (
        <p role="status" className={`text-[12.5px] font-semibold ${msg.endsWith("register.") ? "text-ok" : "text-danger"}`}>
          {msg}
        </p>
      ) : null}

      <Button variant="primary" size="sm" className="h-10 rounded-[12px]" type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add to register"}
      </Button>
    </form>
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
