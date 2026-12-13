"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, HeartPulse, Plus, Search, ShieldAlert, UserCheck, Users } from "lucide-react";
import { Button, Card, CardHead, StatusPill } from "@mandela/ui";
import {
  addHealthRecordAction,
  linkGuardianAction,
  setGuardianRelationshipAction,
  upsertGuardianAction,
  upsertLearnerAction,
  type ClassRow,
  type LearnerRow,
} from "@/lib/api";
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

export type SimpleGuardian = { id: string; full_name: string; phone: string };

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

function normalizeKeDigits(raw: string): string {
  const d = raw.replace(/[^\d]/g, "");
  if (/^0[17]\d{8}$/.test(d)) return `254${d.slice(1)}`;
  if (/^[17]\d{8}$/.test(d)) return `254${d}`;
  return d;
}

function splitClassGradeAndStream(c: ClassRow): { grade: string; stream: string } {
  if (c.grade_name && c.name.toLowerCase().startsWith(c.grade_name.toLowerCase())) {
    const rest = c.name.slice(c.grade_name.length).replace(/^[\s\-–]+/, "").trim();
    return { grade: c.grade_name, stream: rest || c.code };
  }
  const match = c.name.match(/^((?:Grade|Form|Class|Std|PP|Year)\s*\d+)\s*[-–]?\s*(.*)$/i);
  if (match) {
    return {
      grade: match[1]!.trim(),
      stream: match[2]?.trim() || c.code,
    };
  }
  const parts = c.name.trim().split(/\s+/);
  if (parts.length > 1) {
    return { grade: parts.slice(0, -1).join(" "), stream: parts[parts.length - 1]! };
  }
  return { grade: c.grade_name ?? c.name, stream: c.code };
}

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function LearnerRoster({
  rows,
  classes,
  existingGuardians = [],
  canEdit,
}: {
  rows: LearnerRow[];
  classes: ClassRow[];
  existingGuardians?: SimpleGuardian[];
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
    const body = filtered.map((l) => [l.admission_no, l.name, l.class ?? "", l.gender ?? "", l.status]);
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
          existingGuardians={existingGuardians}
          onClose={() => setAdding(false)}
          onSaved={(text) => {
            notifyToast({ tone: "ok", title: "Learner enrolled", body: text });
            setAdding(false);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

function ClassPlacementPicker({
  classes,
  classId,
  onChange,
  emptyLabel = "Not assigned yet",
}: {
  classes: ClassRow[];
  classId: string;
  onChange: (id: string) => void;
  emptyLabel?: string;
}) {
  const enriched = useMemo(
    () => classes.map((c) => ({ ...c, ...splitClassGradeAndStream(c) })),
    [classes],
  );
  const selectedClass = useMemo(
    () => enriched.find((c) => String(c.id) === classId) ?? null,
    [enriched, classId],
  );
  const [grade, setGrade] = useState(selectedClass?.grade ?? "");
  const [stream, setStream] = useState(selectedClass?.stream ?? "");

  const grades = useMemo(() => [...new Set(enriched.map((c) => c.grade))], [enriched]);
  const streams = useMemo(
    () => [...new Set(enriched.filter((c) => !grade || c.grade === grade).map((c) => c.stream))],
    [enriched, grade],
  );
  const matchingClasses = useMemo(
    () =>
      enriched.filter((c) => {
        if (grade && c.grade !== grade) return false;
        if (stream && c.stream !== stream) return false;
        return true;
      }),
    [enriched, grade, stream],
  );

  return (
    <div className="grid gap-2 rounded-[12px] border border-border bg-paper-50 p-3">
      <p className="microlabel">Class placement (Grade · Stream · Class)</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="grid gap-1 text-[11.5px] font-semibold text-ink-700">
          Grade / Level
          <select
            value={grade}
            onChange={(e) => {
              const nextGrade = e.target.value;
              setGrade(nextGrade);
              setStream("");
              const gradeMatches = enriched.filter((c) => !nextGrade || c.grade === nextGrade);
              if (gradeMatches.length === 1) {
                onChange(String(gradeMatches[0]!.id));
                setStream(gradeMatches[0]!.stream);
              } else if (classId && !gradeMatches.some((c) => String(c.id) === classId)) {
                onChange("");
              }
            }}
            className={INPUT_CLS}
          >
            <option value="">All grades</option>
            {grades.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1 text-[11.5px] font-semibold text-ink-700">
          Stream
          <select
            value={stream}
            onChange={(e) => {
              const nextStream = e.target.value;
              setStream(nextStream);
              const matches = enriched.filter(
                (c) => (!grade || c.grade === grade) && (!nextStream || c.stream === nextStream),
              );
              if (matches.length === 1) {
                onChange(String(matches[0]!.id));
              } else if (classId && !matches.some((c) => String(c.id) === classId)) {
                onChange("");
              }
            }}
            className={INPUT_CLS}
          >
            <option value="">All streams</option>
            {streams.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1 text-[11.5px] font-semibold text-ink-700">
          Class
          <select
            value={classId}
            onChange={(e) => {
              const nextId = e.target.value;
              onChange(nextId);
              const picked = enriched.find((c) => String(c.id) === nextId);
              if (picked) {
                setGrade(picked.grade);
                setStream(picked.stream);
              }
            }}
            className={INPUT_CLS}
          >
            <option value="">{emptyLabel}</option>
            {matchingClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

/**
 * 3-step Enrolment Wizard:
 * 1) Learner identity (First, Second, Last name), Admission No (Auto/Manual), Grade/Stream/Class, KEMIS
 * 2) Primary Guardian + Second Guardian + SOS Emergency Contact (linked to Guardians & Parents)
 * 3) Health & Welfare (Allergies, Chronic conditions, Immunization/Blood group -> Infirmary & Care)
 */
function AddLearnerDialog({
  classes,
  existingGuardians,
  onClose,
  onSaved,
}: {
  classes: ClassRow[];
  existingGuardians: SimpleGuardian[];
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  // Step 1: Learner
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState<"M" | "F" | "">("");
  const [dob, setDob] = useState("");
  const [admMode, setAdmMode] = useState<"auto" | "manual">("auto");
  const [adm, setAdm] = useState("");
  const [classId, setClassId] = useState("");
  const [boarding, setBoarding] = useState(false);
  const [upi, setUpi] = useState("");
  const [birthCertNo, setBirthCertNo] = useState("");

  // Step 2: Primary Guardian, Second Guardian, SOS Contact
  const [g1Name, setG1Name] = useState("");
  const [g1Phone, setG1Phone] = useState("");
  const [g1Email, setG1Email] = useState("");
  const [g1Rel, setG1Rel] = useState<"mother" | "father" | "guardian">("mother");
  const [g1Wa, setG1Wa] = useState(true);

  const [g2Name, setG2Name] = useState("");
  const [g2Phone, setG2Phone] = useState("");
  const [g2Rel, setG2Rel] = useState<"mother" | "father" | "guardian">("father");

  const [sosName, setSosName] = useState("");
  const [sosPhone, setSosPhone] = useState("");
  const [sosRel, setSosRel] = useState("");

  // Step 3: Health & Welfare (Infirmary)
  const [allergies, setAllergies] = useState("");
  const [chronic, setChronic] = useState("");
  const [immunization, setImmunization] = useState("");
  const [healthNote, setHealthNote] = useState("");
  const [parentDeclared, setParentDeclared] = useState(true);

  function validateStep1(): string | null {
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      return "First and last name are required (2+ letters each).";
    }
    if (admMode === "manual" && adm.trim().length < 2) {
      return "Enter an admission number or switch to Auto-generate.";
    }
    return null;
  }

  function isValidKePhone(raw: string): boolean {
    const d = raw.replace(/[^\d]/g, "");
    return /^(?:254|0)?[17]\d{8}$/.test(d);
  }

  function validateStep2(): string | null {
    if ((g1Name.trim() && !g1Phone.trim()) || (!g1Name.trim() && g1Phone.trim())) {
      return "Primary guardian needs both full name and phone number (or leave both blank).";
    }
    if (g1Phone.trim() && !isValidKePhone(g1Phone)) {
      return "Primary guardian phone must be a Kenyan number (07…, 01… or +2547…).";
    }
    if ((g2Name.trim() && !g2Phone.trim()) || (!g2Name.trim() && g2Phone.trim())) {
      return "Second guardian needs both full name and phone number (or leave both blank).";
    }
    if (g2Phone.trim() && !isValidKePhone(g2Phone)) {
      return "Second guardian phone must be a Kenyan number (07…, 01… or +2547…).";
    }
    if ((sosName.trim() && !sosPhone.trim()) || (!sosName.trim() && sosPhone.trim())) {
      return "SOS emergency contact needs both name and phone number (or leave both blank).";
    }
    if (sosPhone.trim() && !isValidKePhone(sosPhone)) {
      return "SOS emergency phone must be a Kenyan number (07…, 01… or +2547…).";
    }
    return null;
  }

  async function upsertAndLinkGuardian(
    learnerId: string,
    g: { fullName: string; phone: string; email?: string; relationship: string; waOptIn?: boolean; isPrimary: boolean },
  ): Promise<{ ok: boolean; error?: string }> {
    const norm = normalizeKeDigits(g.phone);
    let guardianId = existingGuardians.find((eg) => normalizeKeDigits(eg.phone) === norm)?.id;
    if (!guardianId) {
      const res = await upsertGuardianAction({
        fullName: g.fullName.trim(),
        phone: g.phone.trim(),
        email: g.email?.trim() || undefined,
        relationship: g.relationship,
        waOptIn: g.waOptIn,
      });
      if (!res.ok) return { ok: false, error: res.error ?? "Could not save guardian." };
      const d = (res.data ?? {}) as { id?: string };
      guardianId = d.id;
    }
    if (!guardianId) return { ok: false, error: "Guardian ID was not returned." };
    const linkRes = await linkGuardianAction({
      learnerId,
      guardianId,
      relationship: g.relationship,
    });
    if (!linkRes.ok) return { ok: false, error: linkRes.error ?? "Could not link guardian to learner." };
    if (g.isPrimary) {
      await setGuardianRelationshipAction({
        learnerId,
        guardianId,
        relationship: g.relationship,
        isPrimary: true,
      });
    }
    return { ok: true };
  }

  const saveAll = () => {
    setErr(null);
    const s1Err = validateStep1();
    if (s1Err) {
      setStep(1);
      return setErr(s1Err);
    }
    const s2Err = validateStep2();
    if (s2Err) {
      setStep(2);
      return setErr(s2Err);
    }

    start(async () => {
      const r = await upsertLearnerAction({
        firstName: firstName.trim(),
        middleName: middleName.trim() || null,
        lastName: lastName.trim(),
        gender: gender || null,
        dob: dob || null,
        classId: classId ? Number(classId) : null,
        admissionNo: admMode === "manual" ? adm.trim() || undefined : undefined,
        boarding: boarding || undefined,
        upi: upi.trim() || null,
        birthCertNo: birthCertNo.trim() || null,
      });
      if (!r.ok) {
        setErr(r.error ?? "Could not save learner.");
        return;
      }
      const resData = (r.data ?? {}) as { id?: string; admissionNo?: string };
      const learnerId = resData.id;
      const admissionNo = resData.admissionNo ?? (adm.trim() || "new learner");
      const summaryParts: string[] = [];
      const warnings: string[] = [];

      if (learnerId) {
        let linkedGuardians = 0;
        if (g1Name.trim() && g1Phone.trim()) {
          const res = await upsertAndLinkGuardian(learnerId, {
            fullName: g1Name,
            phone: g1Phone,
            email: g1Email,
            relationship: g1Rel,
            waOptIn: g1Wa,
            isPrimary: true,
          });
          if (res.ok) linkedGuardians++;
          else if (res.error) warnings.push(`Primary guardian: ${res.error}`);
        }
        if (g2Name.trim() && g2Phone.trim()) {
          const res = await upsertAndLinkGuardian(learnerId, {
            fullName: g2Name,
            phone: g2Phone,
            relationship: g2Rel,
            isPrimary: false,
          });
          if (res.ok) linkedGuardians++;
          else if (res.error) warnings.push(`Second guardian: ${res.error}`);
        }
        if (linkedGuardians > 0) summaryParts.push(`${linkedGuardians} guardian(s) linked`);

        const healthItems: { kind: string; detail: string }[] = [];
        if (sosName.trim() && sosPhone.trim()) {
          healthItems.push({
            kind: "note",
            detail: `SOS Emergency Contact: ${sosName.trim()} (${sosRel.trim() || "Emergency"}) — ${sosPhone.trim()}`,
          });
        }
        if (allergies.trim()) healthItems.push({ kind: "allergy", detail: allergies.trim() });
        if (chronic.trim()) healthItems.push({ kind: "chronic", detail: chronic.trim() });
        if (immunization.trim()) healthItems.push({ kind: "immunization", detail: immunization.trim() });
        if (healthNote.trim()) healthItems.push({ kind: "note", detail: healthNote.trim() });

        let healthSaved = 0;
        for (const item of healthItems) {
          if (item.detail.length >= 2) {
            const hr = await addHealthRecordAction({
              learnerId,
              kind: item.kind,
              detail: item.detail.slice(0, 300),
              parentDeclared,
            });
            if (hr.ok) healthSaved++;
            else if (hr.error) warnings.push(`Health note: ${hr.error}`);
          }
        }
        if (healthSaved > 0) summaryParts.push(`${healthSaved} health/SOS note(s) sent to Infirmary`);
      }

      if (warnings.length > 0) {
        notifyToast({ tone: "warn", title: "Saved with notices", body: warnings.join(" ") });
      }
      const fullName = [firstName.trim(), middleName.trim(), lastName.trim()].filter(Boolean).join(" ");
      onSaved(
        `${fullName} enrolled as ${admissionNo}${summaryParts.length ? ` (${summaryParts.join(" · ")})` : ""}.`,
      );
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Enroll learner"
    >
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[660px] overflow-y-auto rounded-[16px] border border-border bg-surface p-4 shadow-2 sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Learner enrolment · Step {step} of 3</p>
            <p className="font-display text-xl font-bold text-ink-950">Add &amp; enrol learner</p>
            <p className="text-[12px] text-muted">
              Connects directly to the Roll, Guardians &amp; Parents, Exam Entries, and Infirmary.
            </p>
          </div>
          <Button className="min-h-[36px] sm:min-h-[32px]" variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>

        {/* Stepper */}
        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-[12px] border border-border bg-paper-50 p-1">
          {(
            [
              { n: 1, label: "1. Learner & Class", icon: <UserCheck size={13} /> },
              { n: 2, label: "2. Parents & SOS", icon: <Users size={13} /> },
              { n: 3, label: "3. Health & Enrol", icon: <HeartPulse size={13} /> },
            ] as const
          ).map((s) => (
            <button
              key={s.n}
              type="button"
              onClick={() => {
                if (s.n > 1) {
                  const e1 = validateStep1();
                  if (e1) {
                    setErr(e1);
                    return;
                  }
                }
                setErr(null);
                setStep(s.n);
              }}
              className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-[9px] px-2 text-[12px] font-semibold transition-colors ${
                step === s.n ? "bg-pine-700 text-white" : "text-ink-600 hover:bg-surface"
              }`}
            >
              {s.icon}
              <span className="truncate">{s.label}</span>
            </button>
          ))}
        </div>

        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (step < 3) {
              if (step === 1) {
                const e1 = validateStep1();
                if (e1) return setErr(e1);
              }
              if (step === 2) {
                const e2 = validateStep2();
                if (e2) return setErr(e2);
              }
              setErr(null);
              setStep((s) => (s === 1 ? 2 : 3));
            } else {
              saveAll();
            }
          }}
          noValidate
        >
          {step === 1 ? (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="af">
                    First name *
                  </label>
                  <input id="af" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={INPUT_CLS} />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="am">
                    Second name
                  </label>
                  <input
                    id="am"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    placeholder="Middle / other name"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="al">
                    Last name *
                  </label>
                  <input id="al" value={lastName} onChange={(e) => setLastName(e.target.value)} className={INPUT_CLS} />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1 block text-[12px] font-semibold text-ink-700">Gender</span>
                  <div className="flex gap-1.5">
                    {[
                      { v: "", l: "Not set" },
                      { v: "F", l: "Female" },
                      { v: "M", l: "Male" },
                    ].map((o) => (
                      <button
                        key={o.v}
                        type="button"
                        onClick={() => setGender(o.v as "M" | "F" | "")}
                        className={`min-h-[38px] flex-1 rounded-[10px] px-3 text-[12.5px] font-semibold transition-colors ${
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
                  <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="adob">
                    Date of birth
                  </label>
                  <input id="adob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={INPUT_CLS} />
                </div>
              </div>

              <div className="grid gap-2 rounded-[12px] border border-border bg-paper-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-ink-700">Admission number</span>
                  <div className="flex gap-1.5">
                    {(
                      [
                        { id: "auto", label: "Auto-generate" },
                        { id: "manual", label: "Enter manually" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAdmMode(m.id)}
                        className={`min-h-[30px] rounded-full px-3 text-[11.5px] font-semibold transition-colors ${
                          admMode === m.id
                            ? "bg-pine-700 text-white"
                            : "border border-border bg-surface text-ink-600 hover:bg-paper-100"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                {admMode === "auto" ? (
                  <p className="text-[12px] text-muted">System will automatically mint the next sequential ADM number on save.</p>
                ) : (
                  <input
                    id="aa"
                    value={adm}
                    onChange={(e) => setAdm(e.target.value)}
                    placeholder="e.g. ADM-045"
                    className={`${INPUT_CLS} font-mono`}
                  />
                )}
              </div>

              <ClassPlacementPicker classes={classes} classId={classId} onChange={setClassId} />

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="aupi">
                    UPI <span className="font-normal text-muted">(KEMIS exam ID, optional)</span>
                  </label>
                  <input
                    id="aupi"
                    value={upi}
                    onChange={(e) => setUpi(e.target.value)}
                    placeholder="Optional"
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="abc">
                    Birth cert entry no <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id="abc"
                    value={birthCertNo}
                    onChange={(e) => setBirthCertNo(e.target.value)}
                    placeholder="Entry no, not serial"
                    className={`${INPUT_CLS} font-mono`}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-[13px] text-ink-700">
                <input
                  type="checkbox"
                  checked={boarding}
                  onChange={(e) => setBoarding(e.target.checked)}
                  className="h-4 w-4"
                />
                Boarder (hostel / dorm placement)
              </label>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <div className="grid gap-2.5 rounded-[12px] border border-border bg-paper-50 p-3">
                <p className="microlabel">Primary parent / guardian (saved to Guardians &amp; Parents)</p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Full name
                    <input
                      value={g1Name}
                      onChange={(e) => setG1Name(e.target.value)}
                      placeholder="e.g. Grace Wanjiru"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Phone (07… / 01… / +254…)
                    <input
                      type="tel"
                      value={g1Phone}
                      onChange={(e) => setG1Phone(e.target.value)}
                      placeholder="0712 345 678"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Email (optional)
                    <input
                      type="email"
                      value={g1Email}
                      onChange={(e) => setG1Email(e.target.value)}
                      placeholder="parent@example.com"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Relationship
                    <select
                      value={g1Rel}
                      onChange={(e) => setG1Rel(e.target.value as typeof g1Rel)}
                      className={INPUT_CLS}
                    >
                      <option value="mother">Mother</option>
                      <option value="father">Father</option>
                      <option value="guardian">Guardian</option>
                    </select>
                  </label>
                </div>
                <label className="flex items-center gap-2 text-[12.5px] text-ink-700">
                  <input type="checkbox" checked={g1Wa} onChange={(e) => setG1Wa(e.target.checked)} className="h-4 w-4" />
                  WhatsApp fee &amp; attendance alerts opt-in
                </label>
              </div>

              <div className="grid gap-2.5 rounded-[12px] border border-border bg-paper-50 p-3">
                <p className="microlabel">Second guardian (optional)</p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Full name
                    <input
                      value={g2Name}
                      onChange={(e) => setG2Name(e.target.value)}
                      placeholder="Optional"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Phone
                    <input
                      type="tel"
                      value={g2Phone}
                      onChange={(e) => setG2Phone(e.target.value)}
                      placeholder="07…"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Relationship
                    <select
                      value={g2Rel}
                      onChange={(e) => setG2Rel(e.target.value as typeof g2Rel)}
                      className={INPUT_CLS}
                    >
                      <option value="father">Father</option>
                      <option value="mother">Mother</option>
                      <option value="guardian">Guardian</option>
                    </select>
                  </label>
                </div>
              </div>

              <div className="grid gap-2.5 rounded-[12px] border border-border bg-paper-50 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-warn">
                  <ShieldAlert size={13} />
                  SOS / Emergency contact (if different from above)
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Contact name
                    <input
                      value={sosName}
                      onChange={(e) => setSosName(e.target.value)}
                      placeholder="e.g. Aunt Mary"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Emergency phone
                    <input
                      type="tel"
                      value={sosPhone}
                      onChange={(e) => setSosPhone(e.target.value)}
                      placeholder="07…"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Relation / Note
                    <input
                      value={sosRel}
                      onChange={(e) => setSosRel(e.target.value)}
                      placeholder="e.g. Aunt / Neighbor"
                      className={INPUT_CLS}
                    />
                  </label>
                </div>
              </div>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <div className="grid gap-3 rounded-[12px] border border-border bg-paper-50 p-3">
                <p className="microlabel">Health &amp; medical intake (saved directly to Infirmary &amp; Care)</p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Known allergies
                    <input
                      value={allergies}
                      onChange={(e) => setAllergies(e.target.value)}
                      placeholder="e.g. Peanuts, Penicillin (leave blank if none)"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Chronic / medical conditions
                    <input
                      value={chronic}
                      onChange={(e) => setChronic(e.target.value)}
                      placeholder="e.g. Asthma — carries inhaler"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Immunizations / Blood group
                    <input
                      value={immunization}
                      onChange={(e) => setImmunization(e.target.value)}
                      placeholder="e.g. Blood group O+, Tetanus 2025"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Doctor / dietary / clinic note
                    <input
                      value={healthNote}
                      onChange={(e) => setHealthNote(e.target.value)}
                      placeholder="Optional medical or dietary instruction"
                      className={INPUT_CLS}
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-[12.5px] text-ink-700">
                  <input
                    type="checkbox"
                    checked={parentDeclared}
                    onChange={(e) => setParentDeclared(e.target.checked)}
                    className="h-4 w-4"
                  />
                  Parent / guardian declared on admission form
                </label>
              </div>

              <div className="rounded-[12px] border border-border bg-surface p-3 text-[12.5px] text-ink-700">
                <p className="font-semibold text-ink-950">Ready to enrol</p>
                <p className="mt-1">
                  Learner:{" "}
                  <strong>{[firstName.trim(), middleName.trim(), lastName.trim()].filter(Boolean).join(" ") || "—"}</strong>{" "}
                  · Admission: <strong>{admMode === "auto" ? "Auto-generated" : adm || "—"}</strong>
                </p>
                <p className="mt-0.5 text-muted">
                  {g1Name ? `Primary guardian: ${g1Name}` : "No primary guardian entered"}
                  {g2Name ? ` · Second: ${g2Name}` : ""}
                  {sosName ? ` · SOS: ${sosName}` : ""}
                </p>
              </div>
            </>
          ) : null}

          {err ? (
            <p className="text-[12.5px] font-semibold text-danger" role="alert">
              {err}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex items-center gap-2">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-[38px]"
                  onClick={() => {
                    setErr(null);
                    setStep((s) => (s === 3 ? 2 : 1));
                  }}
                >
                  <ChevronLeft size={14} className="mr-1" />
                  Back
                </Button>
              ) : (
                <Button type="button" variant="ghost" className="min-h-[38px]" onClick={onClose}>
                  Cancel
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {step < 3 ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-[38px]"
                    disabled={pending}
                    onClick={saveAll}
                  >
                    {pending ? "Saving…" : "Quick save now"}
                  </Button>
                  <Button type="submit" variant="primary" className="min-h-[38px]">
                    Next: {step === 1 ? "Parents & SOS" : "Health & Enrol"}
                    <ChevronRight size={14} className="ml-1" />
                  </Button>
                </>
              ) : (
                <Button type="submit" variant="primary" className="min-h-[38px]" disabled={pending}>
                  {pending ? "Enrolling…" : "Save & enrol learner"}
                </Button>
              )}
            </div>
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
  const nameParts = learner.name.trim().split(/\s+/);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [firstName, setFirstName] = useState(nameParts[0] ?? "");
  const [middleName, setMiddleName] = useState(nameParts.length > 2 ? nameParts.slice(1, -1).join(" ") : "");
  const [lastName, setLastName] = useState(nameParts.length > 1 ? nameParts[nameParts.length - 1]! : "");
  const [gender, setGender] = useState<"M" | "F" | "">(
    learner.gender === "M" || learner.gender === "F" ? learner.gender : "",
  );
  const [dob, setDob] = useState("");
  const matchedClass = classes.find((c) => c.name === learner.class);
  const [classId, setClassId] = useState(matchedClass ? String(matchedClass.id) : "");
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
        middleName: middleName.trim() || null,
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
      <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[560px] overflow-y-auto rounded-[16px] border border-border bg-surface p-4 shadow-2 sm:max-h-[calc(100dvh-2rem)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Edit learner</p>
            <p className="font-display text-xl font-bold text-ink-950">{learner.name}</p>
            <p className="font-mono text-[11.5px] text-muted">{learner.admission_no} · admission number never changes</p>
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
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="lf">
                First name *
              </label>
              <input id="lf" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="lm">
                Second name
              </label>
              <input id="lm" value={middleName} onChange={(e) => setMiddleName(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="ll">
                Last name *
              </label>
              <input id="ll" value={lastName} onChange={(e) => setLastName(e.target.value)} className={INPUT_CLS} />
            </div>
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

          <ClassPlacementPicker
            classes={classes}
            classId={classId}
            onChange={setClassId}
            emptyLabel={`Leave as-is (${learner.class ?? "none"})`}
          />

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
