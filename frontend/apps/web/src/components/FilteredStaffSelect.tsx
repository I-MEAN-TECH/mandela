"use client";

import { useMemo, useState } from "react";

export interface StaffOption {
  id: string;
  name: string;
  role?: string | null;
  department?: string | null;
  classes?: string | null;
}

const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  principal: "Principal",
  teacher: "Teacher",
  staff: "Staff",
  finance: "Finance",
  nurse: "Nurse",
  librarian: "Librarian",
  hostel: "Hostel",
  catering: "Catering",
};

export function FilteredStaffSelect({
  staff,
  value,
  onChange,
  placeholder = "— pick staff —",
  className,
  size = "compact",
}: {
  staff: StaffOption[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  size?: "compact" | "touch";
}) {
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [deptFilter, setDeptFilter] = useState("");
  const controlHeight = size === "touch" ? "min-h-[48px]" : "h-9";
  const focusStyle = size === "touch" ? "focus-visible:ring-2 focus-visible:ring-ink-700" : "";

  const roles = useMemo(
    () => Array.from(new Set(staff.map((s) => s.role).filter(Boolean))) as string[],
    [staff],
  );
  const departments = useMemo(
    () => Array.from(new Set(staff.map((s) => s.department).filter(Boolean))) as string[],
    [staff],
  );

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return staff.filter((s) => {
      if (roleFilter && s.role !== roleFilter) return false;
      if (deptFilter && s.department !== deptFilter) return false;
      if (term) {
        const hay = `${s.name} ${s.role ?? ""} ${s.department ?? ""} ${s.classes ?? ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [staff, q, roleFilter, deptFilter]);

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search staff…"
          className={`${controlHeight} min-w-[140px] flex-1 rounded-[10px] border border-border bg-surface px-2 text-[12.5px] text-ink-950 outline-none focus:border-ink-950 ${focusStyle}`}
        />
        {roles.length > 0 ? (
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={`${controlHeight} rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950 ${focusStyle}`}
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            {roles.map((r) => (
              <option key={r} value={r}>{ROLE_LABEL[r] ?? r}</option>
            ))}
          </select>
        ) : null}
        {departments.length > 0 ? (
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className={`${controlHeight} rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950 ${focusStyle}`}
            aria-label="Filter by department"
          >
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        ) : null}
      </div>
      <select className={className ?? `${controlHeight} w-full rounded-[10px] border border-border bg-surface px-2 text-[12.5px] text-ink-950 outline-none focus:border-ink-950 ${focusStyle}`} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {filtered.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
            {s.role ? ` · ${ROLE_LABEL[s.role] ?? s.role}` : ""}
            {s.department ? ` · ${s.department}` : ""}
          </option>
        ))}
      </select>
      <p className="text-[10.5px] text-muted">
        {filtered.length} of {staff.length} staff
      </p>
    </div>
  );
}
