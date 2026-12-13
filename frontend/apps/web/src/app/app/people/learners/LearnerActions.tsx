"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Download, Plus, Search } from "lucide-react";
import { Button, Card, CardHead, StatusPill } from "@mandela/ui";
import { upsertLearnerAction, type LearnerRow, type ClassRow } from "@/lib/api";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";

const DEFAULT_PAGE_SIZE = 25;

export type LearnerFilters = {
  query?: string;
  className?: string;
  status?: "all" | "active" | "inactive";
  gender?: "all" | "M" | "F";
};

type FilterableLearner = Pick<LearnerRow, "id" | "name" | "admission_no" | "class" | "gender" | "status">;

/** Filters only rows the page already received; RLS remains authoritative. */
export function filterLearners<T extends FilterableLearner>(rows: T[], filters: LearnerFilters): T[] {
  const term = filters.query?.trim().toLowerCase() ?? "";
  return rows.filter((learner) => {
    if (filters.className && learner.class !== filters.className) return false;
    if (filters.status === "active" && learner.status !== "active") return false;
    if (filters.status === "inactive" && learner.status === "active") return false;
    if (filters.gender && filters.gender !== "all" && learner.gender !== filters.gender) return false;
    return (
      !term ||
      learner.name.toLowerCase().includes(term) ||
      learner.admission_no.toLowerCase().includes(term) ||
      (learner.class ?? "").toLowerCase().includes(term)
    );
  });
}

export function paginateRows<T>(rows: T[], page: number, pageSize = DEFAULT_PAGE_SIZE): T[] {
  return rows.slice(Math.max(0, page) * pageSize, Math.max(0, page + 1) * pageSize);
}

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function LearnerRoster({
  rows,
  classes,
  canEdit,
}: {
  rows: LearnerRow[];
  classes: ClassRow[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [className, setClassName] = useState("");
  const [gender, setGender] = useState<"all" | "M" | "F">("all");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [editing, setEditing] = useState<LearnerRow | null>(null);
  const [adding, setAdding] = useState(false);

  const filtered = useMemo(
    () => filterLearners(rows, { query: q, status, className, gender }),
    [rows, q, status, className, gender],
  );
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visibleRows = useMemo(() => paginateRows(filtered, safePage, pageSize), [filtered, safePage, pageSize]);
  const classNames = useMemo(
    () => [...new Set(rows.map((row) => row.class).filter((value): value is string => Boolean(value)))].sort(),
    [rows],
  );

  function resetPage() {
    setPage(0);
  }

  function exportCsv() {
    const header = ["Admission No", "Name", "Class", "Gender", "Status"];
    const body = filtered.map((l) => [
      l.admission_no,
      l.name,
      l.class ?? "",
      l.gender ?? "",
      l.status,
    ]);
    const csv = [header, ...body].map((row) => row.map((v) => csvCell(String(v))).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `learners-roll-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "Learners CSV exported", body: `${filtered.length} learner record(s) exported.` });
  }

  const activeCount = useMemo(() => rows.filter((r) => r.status === "active").length, [rows]);
  const inactiveCount = rows.length - activeCount;

  return (
    <>
      <Card className="min-w-0">
        <CardHead
          title="Learner register"
          sub={`${filtered.length} of ${rows.length} shown${canEdit ? " · click Edit to update a record" : ""}`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={exportCsv}
                disabled={filtered.length === 0}
                className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
              >
                <Download size={14} className="mr-1.5" />
                Export CSV
              </Button>
              {canEdit ? (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => setAdding(true)}
                  className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
                >
                  <Plus size={14} className="mr-1.5" />
                  Add learner
                </Button>
              ) : null}
            </div>
          }
        />

        {/* Filters */}
        <div className="mb-3 grid gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: `All (${rows.length})` },
                  { id: "active", label: `Active (${activeCount})` },
                  { id: "inactive", label: `Inactive (${inactiveCount})` },
                ] as const
              ).map((chip) => {
                const active = status === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      setStatus(chip.id);
                      resetPage();
                    }}
                    className={`min-h-[34px] rounded-full px-3 text-[12px] font-semibold transition-colors ${
                      active
                        ? "bg-pine-700 text-white"
                        : "border border-border bg-surface text-ink-600 hover:bg-paper-100"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  resetPage();
                }}
                placeholder="Search name, adm no or class…"
                aria-label="Filter the roll"
                className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
              />
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2" aria-label="Learner filters">
            <label className="text-[11.5px] font-semibold text-ink-700">
              Class
              <select
                value={className}
                onChange={(e) => {
                  setClassName(e.target.value);
                  resetPage();
                }}
                className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
              >
                <option value="">All classes</option>
                {classNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[11.5px] font-semibold text-ink-700">
              Gender
              <select
                value={gender}
                onChange={(e) => {
                  setGender(e.target.value as typeof gender);
                  resetPage();
                }}
                className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
              >
                <option value="all">All genders</option>
                <option value="F">Female</option>
                <option value="M">Male</option>
              </select>
            </label>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted">
            {rows.length === 0
              ? "No learners yet — enrol from Admissions or import a CSV below."
              : "No learner matches that filter."}
          </p>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="grid gap-2.5 sm:hidden">
              {visibleRows.map((learner) => (
                <article key={learner.id} className="rounded-[12px] border border-border bg-paper-50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/app/people/learners/${learner.id}`}
                        className="block truncate text-[13.5px] font-semibold text-ink-950 underline decoration-paper-300 underline-offset-4"
                      >
                        {learner.name}
                      </Link>
                      <p className="mt-0.5 font-mono text-[11px] text-muted">{learner.admission_no}</p>
                      <p className="mt-1 text-[12px] text-ink-600">
                        {learner.class ?? "No class assigned"} · {learner.gender ?? "Gender not recorded"}
                      </p>
                    </div>
                    <StatusPill tone={learner.status === "active" ? "ok" : "neutral"}>{learner.status}</StatusPill>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border pt-2.5">
                    <Link
                      href={`/app/people/learners/${learner.id}`}
                      className="inline-flex min-h-[36px] items-center rounded-[8px] border border-border bg-surface px-2.5 text-[12px] font-semibold text-pine-700"
                    >
                      360° profile
                    </Link>
                    {canEdit ? (
                      <Button
                        className="min-h-[36px] whitespace-nowrap"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditing(learner)}
                      >
                        Edit
                      </Button>
                    ) : null}
                    {canEdit ? (
                      <LearnerStatusToggle
                        learnerId={learner.id}
                        name={learner.name}
                        status={learner.status}
                        compact
                        onDone={(ok, text) => {
                          notifyToast({
                            tone: ok ? "ok" : "danger",
                            title: ok ? "Learner updated" : "Could not update learner",
                            body: text,
                          });
                          if (ok) router.refresh();
                        }}
                      />
                    ) : null}
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border text-left">
                    {["Adm no", "Name", "Class", "Gender", "Status", "Actions"].map((h) => (
                      <th
                        key={h}
                        className={`microlabel px-2.5 pb-2 pt-1 ${h === "Actions" ? "text-right" : "text-left"}`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((l) => (
                    <tr key={l.id} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                      <td className="px-2.5 py-2.5 font-mono text-[12px] text-ink-600">{l.admission_no}</td>
                      <td className="px-2.5 py-2.5">
                        <Link
                          href={`/app/people/learners/${l.id}`}
                          className="font-semibold text-ink-950 underline decoration-paper-300 underline-offset-4 hover:decoration-primary"
                        >
                          {l.name}
                        </Link>
                      </td>
                      <td className="px-2.5 py-2.5 text-ink-700">{l.class ?? "—"}</td>
                      <td className="px-2.5 py-2.5 text-ink-700">{l.gender ?? "—"}</td>
                      <td className="px-2.5 py-2.5">
                        <StatusPill tone={l.status === "active" ? "ok" : "neutral"}>{l.status}</StatusPill>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <div className="flex justify-end gap-1.5 whitespace-nowrap">
                          <Link
                            href={`/app/people/learners/${l.id}`}
                            className="inline-flex min-h-[32px] items-center rounded-[8px] px-2.5 text-[12px] font-semibold text-pine-700 hover:bg-paper-100"
                          >
                            View
                          </Link>
                          {canEdit ? (
                            <Button
                              className="min-h-[32px] whitespace-nowrap"
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditing(l)}
                            >
                              Edit
                            </Button>
                          ) : null}
                          {canEdit ? (
                            <LearnerStatusToggle
                              learnerId={l.id}
                              name={l.name}
                              status={l.status}
                              compact
                              onDone={(ok, text) => {
                                notifyToast({
                                  tone: ok ? "ok" : "danger",
                                  title: ok ? "Learner updated" : "Could not update learner",
                                  body: text,
                                });
                                if (ok) router.refresh();
                              }}
                            />
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePaginationBar
              total={filtered.length}
              page={safePage}
              pageSize={pageSize}
              noun="learners"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(0);
              }}
            />
          </>
        )}
      </Card>

      {editing ? (
        <EditLearnerDialog
          learner={editing}
          classes={classes}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            notifyToast({ tone: "ok", title: "Learner saved", body: text });
            setEditing(null);
            router.refresh();
          }}
        />
      ) : null}
      {adding ? (
        <AddLearnerDialog
          classes={classes}
          onClose={() => setAdding(false)}
          onSaved={(text) => {
            notifyToast({ tone: "ok", title: "Learner added", body: text });
            setAdding(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

/**
 * Add-learner — the walk-in path. The server mints the admission number
 * (ADM-n+1) when none is typed; enrolment can start here, CSV stays for
 * bulk, Admissions for the funnel.
 */
function AddLearnerDialog({
  classes,
  onClose,
  onSaved,
}: {
  classes: ClassRow[];
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState<"M" | "F" | "">("");
  const [classId, setClassId] = useState("");
  const [adm, setAdm] = useState("");
  const [boarding, setBoarding] = useState(false);

  const save = () => {
    setErr(null);
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      return setErr("First and last name are required (2+ letters each).");
    }
    start(async () => {
      const r = await upsertLearnerAction({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender: gender || null,
        classId: classId ? Number(classId) : null,
        admissionNo: adm.trim() || undefined,
        boarding: boarding || undefined,
      });
      if (!r.ok) {
        setErr(r.error ?? "Could not save.");
        return;
      }
      onSaved(`${firstName.trim()} ${lastName.trim()} added to the roll as ${"admissionNo" in r ? r.admissionNo : "a learner"}.`);
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add learner"
    >
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-border bg-surface p-4 shadow-2 sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Add learner</p>
            <p className="font-display text-xl font-bold text-ink-950">New on the roll</p>
            <p className="text-[12px] text-muted">Leave the admission number empty and the system mints the next one.</p>
          </div>
          <Button className="min-h-[36px] sm:min-h-[32px]" variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          noValidate
        >
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="af">
              First name *
            </label>
            <input id="af" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="al">
              Last name *
            </label>
            <input id="al" value={lastName} onChange={(e) => setLastName(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <span className="mb-1 block text-[12px] font-semibold text-ink-700">Gender</span>
            <div className="flex gap-2">
              {[
                { v: "", l: "Not set" },
                { v: "F", l: "Female" },
                { v: "M", l: "Male" },
              ].map((o) => (
                <button
                  key={o.v}
                  type="button"
                  onClick={() => setGender(o.v as "M" | "F" | "")}
                  className={`min-h-[36px] rounded-full px-4 text-[12.5px] font-semibold transition-colors ${
                    gender === o.v
                      ? "bg-pine-700 text-white"
                      : "border border-border bg-surface text-ink-600 hover:bg-paper-100"
                  }`}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="ac">
              Class
            </label>
            <select id="ac" value={classId} onChange={(e) => setClassId(e.target.value)} className={INPUT_CLS}>
              <option value="">Not assigned yet</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="aa">
              Admission number <span className="font-normal text-muted">(optional — auto-minted)</span>
            </label>
            <input
              id="aa"
              value={adm}
              onChange={(e) => setAdm(e.target.value)}
              placeholder="e.g. ADM-010"
              className={`${INPUT_CLS} font-mono`}
            />
          </div>
          <label className="flex items-center gap-2 text-[13px] text-ink-700">
            <input type="checkbox" checked={boarding} onChange={(e) => setBoarding(e.target.checked)} className="h-4 w-4" />
            Boarder
          </label>
          {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
          <div className="flex items-center gap-2 pt-1">
            <Button className="min-h-[38px]" type="submit" variant="primary" disabled={pending}>
              {pending ? "Adding…" : "Add to roll"}
            </Button>
            <Button className="min-h-[38px]" type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditLearnerDialog({
  learner,
  classes,
  onClose,
  onSaved,
}: {
  learner: LearnerRow;
  classes: ClassRow[];
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [firstName, setFirstName] = useState(learner.name.split(" ")[0] ?? "");
  const [lastName, setLastName] = useState(learner.name.split(" ").slice(-1)[0] ?? "");
  const [gender, setGender] = useState<"M" | "F" | "">(
    learner.gender === "M" || learner.gender === "F" ? learner.gender : "",
  );
  const [dob, setDob] = useState("");
  const [classId, setClassId] = useState("");
  const [boarding, setBoarding] = useState(false);
  const [upi, setUpi] = useState("");
  const [birthCertNo, setBirthCertNo] = useState("");

  const save = () => {
    setErr(null);
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      return setErr("First and last name are required (2+ letters each).");
    }
    start(async () => {
      const r = await upsertLearnerAction({
        id: learner.id,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender: gender || null,
        dob: dob || null,
        classId: classId ? Number(classId) : null,
        boarding: boarding || undefined,
        upi: upi.trim() || null,
        birthCertNo: birthCertNo.trim() || null,
      });
      if (!r.ok) {
        setErr(r.error ?? "Could not save.");
        return;
      }
      onSaved(`${learner.name} updated — the change is on the audit trail.`);
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Edit ${learner.name}`}
    >
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[520px] overflow-y-auto rounded-[16px] border border-border bg-surface p-4 shadow-2 sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Edit learner</p>
            <p className="font-display text-xl font-bold text-ink-950">{learner.name}</p>
            <p className="font-mono text-[11.5px] text-muted">
              {learner.admission_no} · admission number never changes
            </p>
          </div>
          <Button className="min-h-[36px] sm:min-h-[32px]" variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          noValidate
        >
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="lf">
              First name *
            </label>
            <input id="lf" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="ll">
              Last name *
            </label>
            <input id="ll" value={lastName} onChange={(e) => setLastName(e.target.value)} className={INPUT_CLS} />
          </div>
          <div>
            <span className="mb-1 block text-[12px] font-semibold text-ink-700">Gender</span>
            <div className="flex gap-2">
              {[
                { v: "", l: "Not set" },
                { v: "F", l: "Female" },
                { v: "M", l: "Male" },
              ].map((o) => (
                <button
                  key={o.v}
                  type="button"
                  onClick={() => setGender(o.v as "M" | "F" | "")}
                  className={`min-h-[36px] rounded-full px-4 text-[12.5px] font-semibold transition-colors ${
                    gender === o.v
                      ? "bg-pine-700 text-white"
                      : "border border-border bg-surface text-ink-600 hover:bg-paper-100"
                  }`}
                >
                  {o.l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="lc">
              Class
            </label>
            <select id="lc" value={classId} onChange={(e) => setClassId(e.target.value)} className={INPUT_CLS}>
              <option value="">Leave as-is ({learner.class ?? "none"})</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="ld">
              Date of birth
            </label>
            <input id="ld" type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={INPUT_CLS} />
          </div>
          <label className="flex items-center gap-2 text-[13px] text-ink-700">
            <input type="checkbox" checked={boarding} onChange={(e) => setBoarding(e.target.checked)} className="h-4 w-4" />
            Boarder
          </label>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="lu">
              UPI <span className="font-normal text-muted">(KEMIS — required for national exam entry)</span>
            </label>
            <input
              id="lu"
              value={upi}
              onChange={(e) => setUpi(e.target.value)}
              placeholder="Leave empty to keep current"
              className={`${INPUT_CLS} font-mono`}
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="lb">
              Birth certificate entry no <span className="font-normal text-muted">(entry number, not serial)</span>
            </label>
            <input
              id="lb"
              value={birthCertNo}
              onChange={(e) => setBirthCertNo(e.target.value)}
              className={`${INPUT_CLS} font-mono`}
              placeholder="Leave empty to keep current"
            />
          </div>

          {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
          <div className="flex items-center gap-2 pt-1">
            <Button className="min-h-[38px]" type="submit" variant="primary" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
            <Button className="min-h-[38px]" type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Status toggle on the roster & 360 page — active ↔ transferred.
 */
export function LearnerStatusToggle({
  learnerId,
  name,
  status,
  compact = false,
  onDone,
}: {
  learnerId: string;
  name: string;
  status: string;
  compact?: boolean;
  onDone?: (ok: boolean, text: string) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const next = status === "active" ? "transferred" : "active";
  const [first = "", ...rest] = name.split(" ");
  return (
    <div className={compact ? "contents" : "flex flex-col gap-1"}>
      <Button
        className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
        size="sm"
        variant={status === "active" ? "ghost" : "secondary"}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await upsertLearnerAction({
              id: learnerId,
              firstName: first,
              lastName: rest.join(" ") || first,
              status: next,
            });
            const text = r.ok ? `${name} status set to ${next}.` : r.error ?? "Could not update.";
            setMsg(text);
            onDone?.(r.ok, text);
            if (r.ok && !onDone) router.refresh();
          })
        }
      >
        {pending ? "Updating…" : status === "active" ? (compact ? "Archive" : "Mark transferred") : "Restore"}
      </Button>
      {msg && !compact ? (
        <p role="status" className="text-[11.5px] font-semibold text-ink-600">
          {msg}
        </p>
      ) : null}
    </div>
  );
}
