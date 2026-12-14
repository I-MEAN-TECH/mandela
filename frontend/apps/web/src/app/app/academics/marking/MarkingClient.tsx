"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle, CalendarDays, Check, Clock3, Download, Search, Users,
} from "lucide-react";

import { Button, Card, CardHead, EmptyState, KpiCard, SerifHeader, StatusPill } from "@mandela/ui";
import {
  getAttendanceRegister,
  getRoster,
  markAttendanceAction,
  type AttendanceDayStatsData,
  type AttendanceRegisterData,
  type ClassRow,
  type LearnerRow,
  type RosterRow,
} from "@/lib/api";
import { FilteredLearnerSelect, type LearnerOption } from "@/components/FilteredLearnerSelect";
import { FilteredStaffSelect, type StaffOption } from "@/components/FilteredStaffSelect";
import { AppLiveBar } from "../../LiveBar";
import { queueOfflineOp } from "@/components/SyncBanner";

const CHOICES = ["present", "late", "absent", "excused"] as const;
type Mark = (typeof CHOICES)[number];

const LABEL: Record<Mark, string> = {
  present: "Present",
  late: "Late",
  absent: "Absent",
  excused: "Excused",
};

const SELECT_CLASS =
  "h-9 rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950 outline-none focus:border-ink-950";

function niceDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
  }).format(d);
}

function pct(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function MarkingClient({
  schoolName,
  day,
  today,
  canEditAnyDay,
  classes,
  learners,
  staff,
  initialClassId,
  initialRoster,
  stats,
  register,
}: {
  schoolName: string;
  day: string;
  today: string;
  canEditAnyDay: boolean;
  classes: ClassRow[];
  learners: LearnerRow[];
  staff: (StaffOption & { id: string })[];
  initialClassId: number | null;
  initialRoster: RosterRow[];
  stats: AttendanceDayStatsData | null;
  register: AttendanceRegisterData | null;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"roll" | "register">("roll");
  const [classId, setClassId] = useState<number | null>(initialClassId);
  const [date, setDate] = useState(day);
  const [roster, setRoster] = useState<RosterRow[]>(initialRoster);
  const [marks, setMarks] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialRoster.map((r) => [r.id, r.mark ?? ""])),
  );
  const [q, setQ] = useState("");
  const [onlyUnmarked, setOnlyUnmarked] = useState(false);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [saving, startSave] = useTransition();
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [stream, setStream] = useState("");
  const [grade, setGrade] = useState("");

  const streams = useMemo(
    () => Array.from(new Set(classes.map((c) => c.stream).filter(Boolean))) as string[],
    [classes],
  );
  const grades = useMemo(
    () => Array.from(new Set(classes.map((c) => c.grade_name).filter(Boolean))) as string[],
    [classes],
  );
  const visibleClasses = classes.filter(
    (c) => (!stream || c.stream === stream) && (!grade || c.grade_name === grade),
  );
  const selected = classes.find((c) => c.id === classId) ?? null;

  const firstLoad = useRef(true);
  useEffect(() => {
    if (!classId) return;
    if (firstLoad.current && classId === initialClassId && date === day) {
      firstLoad.current = false;
      return;
    }
    let live = true;
    setLoadingRoster(true);
    setError(null);
    setSavedAt(null);
    getRoster(classId, date)
      .then((r) => {
        if (!live) return;
        setRoster(r.roster);
        setMarks(Object.fromEntries(r.roster.map((row) => [row.id, row.mark ?? ""])));
      })
      .catch(() => live && setError("The roster could not load. Try again."))
      .finally(() => live && setLoadingRoster(false));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, date]);

  const counts = useMemo(() => {
    const totals: Record<Mark, number> = { present: 0, late: 0, absent: 0, excused: 0 };
    let marked = 0;
    for (const row of roster) {
      const m = marks[row.id];
      if (m && CHOICES.includes(m as Mark)) {
        totals[m as Mark] += 1;
        marked += 1;
      }
    }
    return { totals, marked, remaining: roster.length - marked };
  }, [marks, roster]);

  const needle = q.trim().toLowerCase();
  const shown = roster.filter((r) => {
    if (onlyUnmarked && marks[r.id]) return false;
    if (!needle) return true;
    return `${r.name} ${r.admission_no}`.toLowerCase().includes(needle);
  });

  function setMark(learnerId: string, mark: string) {
    setMarks((m) => ({ ...m, [learnerId]: m[learnerId] === mark ? "" : mark }));
    setSavedAt(null);
    setQueued(false);
  }

  function markAll(mark: Mark | "") {
    setMarks(Object.fromEntries(roster.map((r) => [r.id, mark])));
    setSavedAt(null);
    setQueued(false);
  }

  function save() {
    setError(null);
    startSave(async () => {
      try {
        const payload = roster
          .filter((r) => marks[r.id] && CHOICES.includes(marks[r.id] as Mark))
          .map((r) => ({ learnerId: r.id, mark: marks[r.id]! }));
        if (payload.length === 0) {
          setError("Give at least one learner a status before saving.");
          return;
        }
        if (!navigator.onLine && date === today) {
          // The outbox only replays today's roll; a past day needs a connection.
          queueOfflineOp("attendance.mark", { marks: payload });
          setQueued(true);
          setSavedAt(null);
          return;
        }
        const res = await markAttendanceAction(payload, date === today ? undefined : date);
        if (!res.ok) {
          setError(res.error ?? "The roll could not be saved. Try again.");
          return;
        }
        setSavedAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
        // Refresh the day KPIs and the "no roll yet" strip without losing marks.
        if (date === today) router.refresh();
      } catch {
        setError("The roll could not be saved. Check the connection and try again.");
      }
    });
  }

  // ---- register -----------------------------------------------------------
  const [regFrom, setRegFrom] = useState(register ? shift(day, -13) : day);
  const [regTo, setRegTo] = useState(day);
  const [regClass, setRegClass] = useState("");
  const [regLearner, setRegLearner] = useState("");
  const [regStaff, setRegStaff] = useState("");
  const [regMark, setRegMark] = useState("");
  const [regData, setRegData] = useState<AttendanceRegisterData | null>(register);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const regClassName = useMemo(
    () => classes.find((c) => String(c.id) === regClass)?.name ?? null,
    [classes, regClass],
  );

  const streamByClass = useMemo(
    () => new Map(classes.map((c) => [c.name, c.stream ?? null])),
    [classes],
  );
  const learnerOptions: LearnerOption[] = useMemo(
    () =>
      learners.map((l) => ({
        id: l.id,
        name: `${l.name} · ${l.admission_no}`,
        class: l.class,
        stream: l.class ? streamByClass.get(l.class) ?? null : null,
      })),
    [learners, streamByClass],
  );

  async function loadRegister() {
    setRegLoading(true);
    setRegError(null);
    try {
      const res = await getAttendanceRegister({
        from: regFrom,
        to: regTo,
        classId: regClass ? Number(regClass) : undefined,
        learnerId: regLearner || undefined,
        staffId: regStaff || undefined,
        mark: regMark || undefined,
      });
      if ("error" in res) setRegError(res.error);
      else setRegData(res);
    } catch {
      setRegError("The register could not load. Try again.");
    } finally {
      setRegLoading(false);
    }
  }

  function exportRegister() {
    if (!regData) return;
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const head = ["Day", "Learner", "Admission no", "Class", "Status", "Marked by"];
    const body = regData.rows.map((r) => [
      r.day, r.learner, r.admission_no, r.class_name ?? "", LABEL[r.mark as Mark] ?? r.mark, r.marked_by ?? "",
    ]);
    const csv = `\uFEFF${[head, ...body].map((row) => row.map(esc).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-register-${regFrom}-to-${regTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const classesDone = stats ? stats.classes.filter((c) => c.expected > 0 && c.marked >= c.expected).length : 0;
  const classesWithRoll = stats ? stats.classes.filter((c) => c.expected > 0).length : 0;

  return (
    <div className="grid gap-3.5">
      <SerifHeader
        crumb={`${schoolName} / Academics / Classroom marking`}
        title={<>Take the roll. Keep the record.</>}
        sub="Pick a class, mark each learner, save once. Every mark records who entered it, so oversight can stay read-only."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/app/academics/attendance"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-[12px] font-semibold text-ink-950 transition-colors hover:border-ink-400"
            >
              Attendance oversight
            </Link>
            <AppLiveBar />
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          ink
          label="Present"
          value={`${stats?.pct ?? 0}%`}
          note={`${stats?.present ?? 0} of ${stats?.marked ?? 0} marked`}
          icon={<Users size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Absent"
          value={stats?.absent ?? 0}
          note={`${stats?.late ?? 0} late · ${stats?.excused ?? 0} excused`}
          tone={(stats?.absent ?? 0) > 0 ? "warn" : "neutral"}
          icon={<AlertTriangle size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Roll still open"
          value={Math.max((stats?.expected ?? 0) - (stats?.marked ?? 0), 0)}
          note={`${stats?.marked ?? 0} of ${stats?.expected ?? 0} learners marked`}
          icon={<Clock3 size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Classes complete"
          value={`${classesDone}/${classesWithRoll}`}
          note="A class is complete when every learner has a status"
          icon={<CalendarDays size={20} strokeWidth={1.8} />}
        />
      </div>

      <Card>
        <CardHead
          title="The roll"
          sub={
            tab === "roll"
              ? "One class, one day. Unmarked learners stay unmarked until you choose a status."
              : "Every saved mark, with the person and time behind it."
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div role="tablist" aria-label="Marking view" className="flex items-center gap-1 rounded-full border border-border bg-paper-50 p-0.5">
                {(["roll", "register"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={tab === v}
                    onClick={() => setTab(v)}
                    className={`rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                      tab === v ? "bg-ink-950 text-white" : "text-ink-700 hover:text-ink-950"
                    }`}
                  >
                    {v === "roll" ? "Take the roll" : "Register"}
                  </button>
                ))}
              </div>
            </div>
          }
        />

        {tab === "roll" ? (
          <>
            {stats && stats.classes.some((c) => c.expected > 0 && c.marked === 0) ? (
              <div className="flex flex-wrap items-center gap-2 border-b border-border bg-warn-bg px-4 py-2.5">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink-700">No roll yet</span>
                {stats.classes.filter((c) => c.expected > 0 && c.marked === 0).map((c) => (
                  <button
                    key={c.class_id}
                    type="button"
                    onClick={() => setClassId(c.class_id)}
                    className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11.5px] font-semibold text-ink-950 transition-colors hover:border-ink-400"
                  >
                    {c.class_name}
                  </button>
                ))}
                <span className="text-[11.5px] text-muted">Tap a class to start its roll.</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className={SELECT_CLASS}
                aria-label="Filter classes by grade"
              >
                <option value="">All grades</option>
                {grades.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              {streams.length > 0 ? (
                <select
                  value={stream}
                  onChange={(e) => setStream(e.target.value)}
                  className={SELECT_CLASS}
                  aria-label="Filter classes by stream"
                >
                  <option value="">All streams</option>
                  {streams.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              ) : null}
              <select
                value={classId ?? ""}
                onChange={(e) => setClassId(Number(e.target.value))}
                className={`${SELECT_CLASS} min-w-[150px] font-semibold`}
                aria-label="Pick a class"
              >
                {visibleClasses.length === 0 ? <option value="">No class matches that filter</option> : null}
                {visibleClasses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <div className="flex items-center gap-2 lg:ml-auto">
                <CalendarDays size={13} className="text-muted" aria-hidden />
                <input
                  type="date"
                  value={date}
                  max={today}
                  disabled={!canEditAnyDay && date !== today}
                  onChange={(e) => setDate(e.target.value || today)}
                  className={SELECT_CLASS}
                  aria-label="Marking day"
                />
                <span className="min-w-[74px] text-[11.5px] text-muted">{niceDay(date)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
              <div className="relative min-w-[180px] flex-1">
                <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search learner or admission number…"
                  aria-label="Search the roll"
                  className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                />
              </div>
              <label className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-border bg-surface px-3 text-[12px] text-ink-700">
                <input
                  type="checkbox"
                  checked={onlyUnmarked}
                  onChange={(e) => setOnlyUnmarked(e.target.checked)}
                  className="size-3.5 accent-ink-950"
                />
                Unmarked only
              </label>
              <Button type="button" size="sm" variant="secondary" onClick={() => markAll("present")} disabled={roster.length === 0}>
                <Check size={13} className="mr-1.5" /> All present
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={() => markAll("")} disabled={counts.marked === 0}>
                Clear
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-border px-4 py-3 text-[12px]">
              {CHOICES.map((c) => (
                <span key={c} className="inline-flex items-center gap-1.5">
                  <span
                    className={`size-2 rounded-full ${
                      c === "present" ? "bg-ok" : c === "absent" ? "bg-danger" : c === "late" ? "bg-warn" : "bg-ink-400"
                    }`}
                    aria-hidden
                  />
                  <strong className="tabular-nums text-ink-950">{counts.totals[c]}</strong>
                  <span className="text-muted">{LABEL[c].toLowerCase()}</span>
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full border border-border bg-paper-100" aria-hidden />
                <strong className="tabular-nums text-ink-950">{counts.remaining}</strong>
                <span className="text-muted">unmarked</span>
              </span>
              <span className="ml-auto flex items-center gap-2 text-[11.5px] text-muted">
                <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-paper-100 sm:block" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-ok transition-[width]"
                    style={{ width: `${pct(counts.marked, roster.length)}%` }}
                  />
                </span>
                {selected?.name ? `${selected.name} · ` : ""}{counts.marked} of {roster.length} marked
              </span>
            </div>

            {!selected ? (
              <EmptyState title="No class to mark" body="Add a class in People, then come back to take the roll." />
            ) : roster.length === 0 ? (
              <EmptyState
                title={loadingRoster ? "Loading the roll…" : "No active learners in this class"}
                body="Check the class roster in People. Nothing has been saved."
              />
            ) : shown.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-muted">No learner matches that filter.</p>
            ) : (
              <ul className="divide-y divide-paper-200">
                {shown.map((r) => {
                  const value = marks[r.id] as Mark | "";
                  return (
                    <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <span
                        aria-hidden
                        className="grid size-8 shrink-0 place-items-center rounded-full bg-paper-100 text-[11px] font-semibold text-ink-700"
                      >
                        {initials(r.name)}
                      </span>
                      <div className="min-w-[140px] flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink-950">{r.name}</p>
                        <p className="text-[11.5px] text-muted">
                          {r.admission_no}
                          {r.marked_by ? ` · marked by ${r.marked_by}` : ""}
                        </p>
                      </div>
                      <div
                        className="inline-flex overflow-hidden rounded-full border border-border bg-surface max-sm:w-full"
                        role="group"
                        aria-label={`Attendance for ${r.name}`}
                      >
                        {CHOICES.map((c) => {
                          const active = value === c;
                          return (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setMark(r.id, c)}
                              aria-pressed={active}
                              className={`h-9 min-w-[72px] flex-1 border-l border-border px-3 text-[11.5px] font-semibold transition-colors first:border-l-0 max-sm:min-h-11 ${
                                active
                                  ? c === "present"
                                    ? "bg-ok text-white"
                                    : c === "absent"
                                      ? "bg-danger text-white"
                                      : c === "late"
                                        ? "bg-warn text-ink-950"
                                        : "bg-ink-950 text-white"
                                  : "text-ink-700 hover:bg-paper-50 hover:text-ink-950"
                              }`}
                            >
                              {LABEL[c]}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex flex-col gap-2 border-t border-border px-4 py-3 sm:flex-row sm:items-center">
              <Button type="button" onClick={save} disabled={saving || roster.length === 0}>
                {saving ? "Saving…" : "Save roll"}
              </Button>
              <p className="text-[12.5px] text-muted">
                {counts.remaining > 0
                  ? `${counts.remaining} learner${counts.remaining === 1 ? "" : "s"} still unmarked. You can save a partial roll.`
                  : "Every learner has a status."}
              </p>
              {error ? <p role="alert" className="text-[12.5px] font-semibold text-danger">{error}</p> : null}
              {savedAt ? (
                <p role="status" className="text-[12.5px] font-semibold text-ok">Saved at {savedAt}. {counts.marked} marks recorded.</p>
              ) : null}
              {queued ? (
                <p role="status" className="text-[12.5px] font-semibold text-warn">
                  Saved on this device. It will sync when the connection returns.
                </p>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <div className="grid gap-2 border-b border-border px-4 py-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className="grid gap-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                From
                <input
                  type="date"
                  value={regFrom}
                  max={regTo}
                  onChange={(e) => setRegFrom(e.target.value)}
                  className={SELECT_CLASS}
                />
              </label>
              <label className="grid gap-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                To
                <input
                  type="date"
                  value={regTo}
                  max={today}
                  onChange={(e) => setRegTo(e.target.value)}
                  className={SELECT_CLASS}
                />
              </label>
              <label className="grid gap-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                Class
                <select
                  value={regClass}
                  onChange={(e) => {
                    setRegClass(e.target.value);
                    setRegLearner("");
                  }}
                  className={SELECT_CLASS}
                  aria-label="Filter the register by class"
                >
                  <option value="">All classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                Status
                <select value={regMark} onChange={(e) => setRegMark(e.target.value)} className={SELECT_CLASS}>
                  <option value="">Any status</option>
                  {CHOICES.map((c) => (
                    <option key={c} value={c}>{LABEL[c]}</option>
                  ))}
                </select>
              </label>
              <div className="grid gap-1 sm:col-span-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Learner</span>
                {regClassName ? (
                  <FilteredLearnerSelect
                    learners={learnerOptions}
                    value={regLearner}
                    onChange={setRegLearner}
                    placeholder="— any learner in this class —"
                    lockedClass={regClassName}
                  />
                ) : (
                  <p className="rounded-[10px] border border-dashed border-border bg-paper-50 px-3 py-2.5 text-[11.5px] text-muted">
                    Pick a class first. The learner list then shows only that class, with search by name or admission number.
                  </p>
                )}
              </div>
              <div className="grid gap-1 sm:col-span-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Marked by</span>
                <FilteredStaffSelect
                  staff={staff}
                  value={regStaff}
                  onChange={setRegStaff}
                  placeholder="— anyone —"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
              <Button type="button" size="sm" onClick={loadRegister} disabled={regLoading}>
                {regLoading ? "Loading…" : "Apply filters"}
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={exportRegister} disabled={!regData || regData.rows.length === 0}>
                <Download size={13} className="mr-1.5" /> Export CSV
              </Button>
              {regData ? (
                <p className="text-[12px] text-muted">
                  <strong className="text-ink-950">{regData.totals.marks}</strong> marks · {regData.totals.learners} learners ·{" "}
                  {pct(regData.totals.present, regData.totals.marks)}% present
                </p>
              ) : null}
              {regError ? <p role="alert" className="text-[12.5px] font-semibold text-danger">{regError}</p> : null}
            </div>

            {!regData || regData.rows.length === 0 ? (
              <EmptyState
                title="No marks in this range"
                body="Widen the dates or clear a filter. Saved rolls appear here with the marker's name."
              />
            ) : (
              <div>
                <div className="grid grid-cols-[92px_minmax(0,1fr)_120px_110px_130px] items-center gap-3 border-b border-border px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted max-lg:hidden">
                  <span>Day</span>
                  <span>Learner</span>
                  <span>Class</span>
                  <span>Status</span>
                  <span>Marked by</span>
                </div>
                <ul className="divide-y divide-paper-200">
                  {regData.rows.map((r) => (
                    <li
                      key={`${r.day}-${r.learner_id}`}
                      className="grid gap-1 px-4 py-2.5 text-[12.5px] lg:grid-cols-[92px_minmax(0,1fr)_120px_110px_130px] lg:items-center lg:gap-3"
                    >
                      <span className="text-[11.5px] text-muted">{niceDay(r.day)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-ink-950">{r.learner}</span>
                        <span className="block text-[11px] text-muted">{r.admission_no}</span>
                      </span>
                      <span className="truncate text-ink-700">{r.class_name ?? "—"}{r.stream ? ` · ${r.stream}` : ""}</span>
                      <StatusPill tone={r.mark === "absent" ? "danger" : r.mark === "late" ? "warn" : r.mark === "excused" ? "neutral" : "ok"}>
                        {LABEL[r.mark as Mark] ?? r.mark}
                      </StatusPill>
                      <span className="truncate text-[11.5px] text-muted">{r.marked_by ?? "—"}</span>
                    </li>
                  ))}
                </ul>
                {regData.totals.marks > regData.rows.length ? (
                  <p className="border-t border-border px-4 py-2.5 text-[11.5px] text-muted">
                    Showing the newest {regData.rows.length} of {regData.totals.marks} marks. Narrow the range to see all.
                  </p>
                ) : null}
              </div>
            )}
          </>
        )}
      </Card>

      <p className="text-[11.5px] text-muted">
        Need the school-wide picture or a learner record?{" "}
        <Link href="/app/academics/attendance" className="font-semibold text-ink-950 underline decoration-border underline-offset-2 hover:decoration-ink-950">
          Attendance oversight
        </Link>{" "}
        and{" "}
        <Link href="/app/people/learners" className="font-semibold text-ink-950 underline decoration-border underline-offset-2 hover:decoration-ink-950">
          learner records
        </Link>
        .
      </p>
    </div>
  );
}

function shift(day: string, days: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
