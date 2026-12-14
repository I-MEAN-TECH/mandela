"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Coffee, Copy, Dumbbell, Home, Pencil, Plus, Trash2, UserRound, UtensilsCrossed } from "lucide-react";
import { Button, Card, CardHead, EmptyState, StatusPill } from "@mandela/ui";
import { FilteredStaffSelect } from "@/components/FilteredStaffSelect";
import {
  autolayoutTimetableAction,
  clearSlotAction,
  copyTimetableWeekAction,
  deleteTimetablePatternAction,
  saveTimetablePatternAction,
  upsertSlotAction,
  type TimetableData,
  type TimetablePattern,
} from "@/lib/api";

/**
 * Timetable client ⑲ — pick a class, see its week (days × periods), click a
 * cell to fill it. Cells hold either a teaching period (area, teacher, room)
 * or day-structure entries: tea break, lunch, games, home time — no teacher
 * needed, no clash guard, excluded from coverage.
 *
 * Two views for the people who use it: the class week (leaders fill it) and
 * the teacher week (any staff member can see where a colleague is, and the
 * picker filters by role and department). Subject suggestions come from the
 * school's curriculum pack.
 */

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Non-teaching day structure — whole-school rhythm, not a subject. */
const KIND_PRESETS = [
  { kind: "tea", label: "Tea break", icon: Coffee },
  { kind: "lunch", label: "Lunch", icon: UtensilsCrossed },
  { kind: "games", label: "Games", icon: Dumbbell },
  { kind: "home", label: "Home time", icon: Home },
] as const;

const KIND_META: Record<string, { label: string; cell: string; chip: string; icon: typeof Coffee }> = {
  tea: { label: "Tea break", cell: "border-accent/40 bg-accent/10 hover:border-accent", chip: "bg-accent/15 text-ink-950", icon: Coffee },
  lunch: { label: "Lunch", cell: "border-warn/40 bg-warn-bg hover:border-warn", chip: "bg-warn-bg text-warn", icon: UtensilsCrossed },
  games: { label: "Games", cell: "border-border bg-paper-100 hover:border-ink-400", chip: "bg-paper-200 text-ink-700", icon: Dumbbell },
  home: { label: "Home time", cell: "border-border bg-paper-50 hover:border-ink-400", chip: "bg-paper-200 text-ink-700", icon: Home },
};

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function TimetableClient({ data, canEdit }: { data: TimetableData; canEdit: boolean }) {
  const router = useRouter();
  const [view, setView] = useState<"class" | "teacher">("class");
  const [classId, setClassId] = useState<number | null>(data.classes[0]?.id ?? null);
  const [teacherId, setTeacherId] = useState<string>("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState<{ day: number; period: number; slot?: TimetableData["slots"][number] } | null>(null);
  const [autoPending, startAuto] = useTransition();
  const [copyOpen, setCopyOpen] = useState(false);
  const [patternEditing, setPatternEditing] = useState<TimetablePattern | "new" | null>(null);
  const patterns = data.patterns ?? [];

  const cls = data.classes.find((c) => c.id === classId) ?? null;
  const areas = classId != null ? data.areasByClass?.[String(classId)] ?? [] : [];
  const activeSlots = useMemo(() => data.slots.filter((s) => s.active), [data.slots]);

  // C12 — one-tap gap-fill: places existing area rows into free (day, period)
  // cells with a clash-free teacher. Never moves a placed slot or a break.
  const autolayout = () =>
    startAuto(async () => {
      const r = await autolayoutTimetableAction();
      if (!r.ok) setMsg({ ok: false, text: r.error ?? "Could not auto-layout" });
      else {
        setMsg({ ok: true, text: `Auto-layout placed ${r.placed ?? 0} period${(r.placed ?? 0) === 1 ? "" : "s"}${r.skipped ? ` · ${r.skipped} skipped (no free teacher)` : ""} — audited.` });
        router.refresh();
      }
    });

  const grid = useMemo(() => {
    const m = new Map<string, TimetableData["slots"][number]>();
    for (const s of activeSlots) {
      if (s.class_id === classId) m.set(`${s.day_of_week}-${s.period}`, s);
    }
    return m;
  }, [activeSlots, classId]);

  const teacherGrid = useMemo(() => {
    const m = new Map<string, TimetableData["slots"][number]>();
    if (!teacherId) return m;
    for (const s of activeSlots) {
      if (s.teacher_id === teacherId && s.slot_kind === "lesson") m.set(`${s.day_of_week}-${s.period}`, s);
    }
    return m;
  }, [activeSlots, teacherId]);

  const teacherSlots = useMemo(
    () => (teacherId ? activeSlots.filter((s) => s.teacher_id === teacherId && s.slot_kind === "lesson") : []),
    [activeSlots, teacherId],
  );
  const teacherClasses = useMemo(() => new Set(teacherSlots.map((s) => s.class_id)).size, [teacherSlots]);

  if (data.classes.length === 0) {
    return (
      <Card>
        <EmptyState title="No classes yet" body="Create classes first — the grid hangs off them." />
      </Card>
    );
  }

  const openTeacherSlot = (slot: TimetableData["slots"][number]) => {
    if (!canEdit) return;
    setView("class");
    setClassId(slot.class_id);
    setEditing({ day: slot.day_of_week, period: slot.period, slot });
  };

  return (
    <>
      {msg ? (
        <p role="status" className={`text-[12.5px] font-semibold ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.text}</p>
      ) : null}

      <Card>
        <CardHead
          title="The week"
          sub={
            view === "class"
              ? canEdit
                ? "Pick a class, then click any cell to fill or edit that period."
                : "Pick a class to read its week. Leaders edit the grid."
              : "Check where any teacher is during the week. Pick a teacher to see their periods."
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full border border-border bg-paper-50 p-0.5" role="tablist" aria-label="Timetable view">
                {(["class", "teacher"] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={view === v}
                    onClick={() => setView(v)}
                    className={`min-h-[32px] rounded-full px-3 text-[12px] font-semibold transition-colors ${
                      view === v ? "bg-ink-950 text-white" : "text-ink-600 hover:text-ink-950"
                    }`}
                  >
                    {v === "class" ? "By class" : "By teacher"}
                  </button>
                ))}
              </div>
              {view === "class" ? (
                <select
                  aria-label="Pick a class"
                  value={classId ?? ""}
                  onChange={(e) => setClassId(Number(e.target.value))}
                  className="h-9 rounded-full border border-border bg-surface px-3.5 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                >
                  {data.classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              ) : (
                <TeacherPicker teachers={data.teachers} value={teacherId} onChange={setTeacherId} />
              )}
            </div>
          }
        />

        {view === "class" && canEdit ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
            <Button variant="secondary" size="sm" onClick={autolayout} disabled={autoPending}>
              {autoPending ? "Laying out…" : "Auto-fill gaps"}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setCopyOpen(true)} disabled={!cls}>
              <Copy size={13} className="mr-1.5" aria-hidden />
              Copy week to classes
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setPatternEditing("new")}>
              <Coffee size={13} className="mr-1.5" aria-hidden />
              Break &amp; lunch pattern
            </Button>
            <span className="text-[12px] text-muted">Auto-fill never moves a placed slot or a break.</span>
          </div>
        ) : null}

        {view === "class" ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
            <span className="text-[12px] font-semibold text-ink-700">Print for the classroom</span>
            <a
              href={`/print/timetable?classId=${classId}&orientation=portrait`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[32px] items-center rounded-full border border-border px-3.5 text-[12px] font-semibold text-ink-950 hover:border-ink-400 hover:bg-paper-50"
            >
              Portrait A4
            </a>
            <a
              href={`/print/timetable?classId=${classId}&orientation=landscape`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[32px] items-center rounded-full border border-border px-3.5 text-[12px] font-semibold text-ink-950 hover:border-ink-400 hover:bg-paper-50"
            >
              Landscape A4
            </a>
            <span className="text-[12px] text-muted">Opens the print view — print or save as PDF.</span>
          </div>
        ) : teacherId ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border px-4 py-3 text-[12px] text-muted">
            <span className="font-semibold text-ink-950">{data.teachers.find((t) => t.id === teacherId)?.name}</span>
            <span><strong className="text-ink-950">{teacherSlots.length}</strong> teaching period{teacherSlots.length === 1 ? "" : "s"} a week</span>
            <span><strong className="text-ink-950">{teacherClasses}</strong> class{teacherClasses === 1 ? "" : "es"}</span>
            <span>{canEdit ? "Click a period to open its class grid." : "Read-only."}</span>
          </div>
        ) : null}

        {view === "class" && !cls ? (
          <EmptyState title="No class selected" body="Pick a class above to see its week." />
        ) : view === "teacher" && !teacherId ? (
          <EmptyState title="No teacher selected" body="Search or pick a teacher. Use the role and department filters to find them faster." />
        ) : view === "teacher" && teacherSlots.length === 0 ? (
          <EmptyState title="No lessons on the timetable" body={`${data.teachers.find((t) => t.id === teacherId)?.name ?? "This teacher"} has no teaching periods yet. Switch to By class to add them.`} />
        ) : (
          <>
            {view === "teacher" ? <UpNext slots={teacherSlots} /> : null}
            <div className="overflow-x-auto px-4 pb-4">
              <table className="w-full min-w-[680px] border-collapse">
                <thead>
                  <tr>
                    <th className="w-[70px] pb-2 text-left text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Period</th>
                    {DAYS.slice(0, 5).map((d) => (
                      <th key={d} className="pb-2 text-left text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 9 }, (_, p) => p + 1).map((period) => (
                    <tr key={period} className="border-t border-paper-200">
                      <td className="py-1.5 pr-2 font-mono text-[12px] text-muted">{period}</td>
                      {DAYS.slice(0, 5).map((_, di) => {
                        const day = di + 1;
                        const slot = view === "class" ? grid.get(`${day}-${period}`) : teacherGrid.get(`${day}-${period}`);
                        const isBreak = !!slot && slot.slot_kind !== "lesson";
                        const meta = isBreak ? KIND_META[slot.slot_kind] : undefined;
                        const Icon = meta?.icon;
                        return (
                          <td key={day} className="py-1 pr-1">
                            {slot ? (
                              <button
                                type="button"
                                disabled={!canEdit}
                                onClick={() =>
                                  canEdit
                                    ? view === "class"
                                      ? setEditing({ day, period, slot })
                                      : openTeacherSlot(slot)
                                    : undefined
                                }
                                className={`w-full rounded-[10px] border px-2.5 py-2 text-left transition-colors ${
                                  meta
                                    ? meta.cell
                                    : view === "class"
                                      ? canEdit
                                        ? "border-border bg-surface hover:border-ink-400 hover:bg-paper-50"
                                        : "border-border bg-surface"
                                      : "border-border bg-surface hover:border-ink-400"
                                }`}
                              >
                                {isBreak ? (
                                  <>
                                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${meta?.chip ?? ""}`}>
                                      {Icon ? <Icon size={11} strokeWidth={2} aria-hidden /> : null}
                                      {meta?.label ?? slot.area_name ?? "Break"}
                                    </span>
                                    {slot.starts_at ? (
                                      <span className="mt-1 block truncate font-mono text-[10.5px] text-muted">
                                        {slot.starts_at}{slot.ends_at ? `–${slot.ends_at}` : ""}
                                      </span>
                                    ) : null}
                                  </>
                                ) : (
                                  <>
                                    {view === "teacher" ? (
                                      <span className="block truncate text-[12.5px] font-semibold text-ink-950">{slot.class_name}</span>
                                    ) : null}
                                    <span className={`block truncate ${view === "teacher" ? "text-[12.5px] text-ink-950" : "text-[12.5px] font-semibold text-ink-950"}`}>
                                      {slot.area_name ?? "—"}
                                    </span>
                                    {slot.starts_at ? (
                                      <span className="block truncate font-mono text-[10.5px] text-accent-2">
                                        {slot.starts_at}{slot.ends_at ? `–${slot.ends_at}` : ""}
                                      </span>
                                    ) : null}
                                    <span className="block truncate text-[11px] text-muted">
                                      {view === "class" ? `${slot.teacher_name ?? "no teacher"}${slot.room ? ` · ${slot.room}` : ""}` : slot.room ?? slot.class_code}
                                    </span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!canEdit || view === "teacher"}
                                onClick={() => canEdit && view === "class" && setEditing({ day, period })}
                                className={`grid h-[52px] w-full place-items-center rounded-[10px] border border-dashed border-border text-[12px] text-muted ${
                                  canEdit && view === "class" ? "hover:border-ink-400 hover:text-ink-700" : ""
                                }`}
                              >
                                {canEdit && view === "class" ? "+ fill" : "—"}
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      <DayPatternCard
        patterns={patterns}
        canEdit={canEdit}
        onAdd={() => setPatternEditing("new")}
        onEdit={(p) => setPatternEditing(p)}
        onMessage={setMsg}
        onChanged={() => router.refresh()}
      />

      {copyOpen && cls ? (
        <CopyWeekDialog
          classes={data.classes}
          fromClassId={cls.id}
          onClose={() => setCopyOpen(false)}
          onDone={(text, ok) => {
            setCopyOpen(false);
            setMsg({ ok, text });
            if (ok) router.refresh();
          }}
        />
      ) : null}

      {patternEditing ? (
        <PatternDialog
          pattern={patternEditing === "new" ? null : patternEditing}
          onClose={() => setPatternEditing(null)}
          onDone={(text, ok) => {
            setPatternEditing(null);
            setMsg({ ok, text });
            if (ok) router.refresh();
          }}
        />
      ) : null}

      {editing && cls ? (
        <SlotDialog
          cls={cls}
          cell={editing}
          teachers={data.teachers}
          areas={areas}
          onClose={() => setEditing(null)}
          onDone={(text) => { setMsg({ ok: true, text }); setEditing(null); router.refresh(); }}
          onCleared={(text) => { setMsg({ ok: true, text }); setEditing(null); router.refresh(); }}
        />
      ) : null}
    </>
  );
}

/** The teacher control, shaped like the class select. Opening it reveals the
 *  shared advanced picker (search, role, department) without changing the
 *  card's layout between views. */
function TeacherPicker({
  teachers,
  value,
  onChange,
}: {
  teachers: TimetableData["teachers"];
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = teachers.find((t) => t.id === value);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-[12.5px] text-ink-950 outline-none transition-colors hover:border-ink-400 focus-visible:border-ink-950"
      >
        <UserRound size={13} aria-hidden className="shrink-0 text-muted" />
        <span className="max-w-[130px] truncate">{selected?.name ?? "Pick a teacher"}</span>
        <ChevronDown size={13} aria-hidden className="shrink-0 text-muted" />
      </button>
      {open ? (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close teacher picker"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-30 cursor-default"
          />
          <div
            className="absolute right-0 z-40 mt-2 w-[320px] max-w-[calc(100vw-2rem)] rounded-[10px] border border-border bg-surface p-3 shadow-2"
            role="dialog"
            aria-label="Pick a teacher"
          >
            <FilteredStaffSelect
              staff={teachers.map((t) => ({ id: t.id, name: t.name, role: t.role, department: t.department }))}
              value={value}
              onChange={(v) => {
                onChange(v);
                setOpen(false);
              }}
              placeholder="— pick a teacher —"
            />
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Where a teacher is now, and which class comes next. Clock runs client-side
 *  only after mount, so the server HTML and the browser cannot disagree. */
function UpNext({ slots }: { slots: TimetableData["slots"] }) {
  const [clock, setClock] = useState<{ day: number; mins: number } | null>(null);

  useEffect(() => {
    const tick = () => {
      const t = new Date();
      const d = t.getDay();
      setClock({ day: d === 0 ? 7 : d, mins: t.getHours() * 60 + t.getMinutes() });
    };
    tick();
    const i = setInterval(tick, 60_000);
    return () => clearInterval(i);
  }, []);

  if (!clock) return null;
  const toMins = (s: string | null) => {
    if (!s) return null;
    const parts = s.split(":");
    const h = Number(parts[0]);
    const m = Number(parts[1] ?? 0);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  };
  const today = slots
    .filter((s) => s.day_of_week === clock.day)
    .sort((a, b) => (toMins(a.starts_at) ?? 0) - (toMins(b.starts_at) ?? 0));
  const now = today.find((s) => {
    const a = toMins(s.starts_at);
    const b = toMins(s.ends_at);
    return a !== null && b !== null && a <= clock.mins && clock.mins < b;
  });
  const next = today.find((s) => {
    const a = toMins(s.starts_at);
    return a !== null && a > clock.mins;
  });

  const line = (label: string, s?: TimetableData["slots"][number]) =>
    s ? (
      <p className="text-[12.5px] text-ink-700">
        <span className="font-semibold uppercase tracking-[0.08em] text-muted">{label}: </span>
        <strong className="font-semibold text-ink-950">{s.class_name}</strong> · {s.area_name ?? "—"}
        {s.room ? ` · ${s.room}` : ""} · {s.starts_at ?? "—"}–{s.ends_at ?? "—"}
      </p>
    ) : null;

  return (
    <div className="grid gap-1 border-b border-border bg-paper-50 px-4 py-3">
      {now ? line("Now", now) : <p className="text-[12.5px] text-muted">Not in a lesson right now.</p>}
      {next ? line("Up next", next) : <p className="text-[12.5px] text-muted">No more lessons today.</p>}
    </div>
  );
}

/** The school-wide rhythm: named patterns of breaks and activities. */
function DayPatternCard({
  patterns,
  canEdit,
  onAdd,
  onEdit,
  onMessage,
  onChanged,
}: {
  patterns: TimetablePattern[];
  canEdit: boolean;
  onAdd: () => void;
  onEdit: (p: TimetablePattern) => void;
  onMessage: (m: { ok: boolean; text: string }) => void;
  onChanged: () => void;
}) {
  const [pending, start] = useTransition();

  const remove = (p: TimetablePattern) => {
    if (!confirm(`Delete the pattern “${p.name}”? Break slots already placed on class weeks stay.`)) return;
    start(async () => {
      const r = await deleteTimetablePatternAction({ id: p.id });
      onMessage(r.ok ? { ok: true, text: `Pattern “${p.name}” deleted.` } : { ok: false, text: r.error ?? "Could not delete the pattern" });
      if (r.ok) onChanged();
    });
  };

  return (
    <Card>
      <CardHead
        title="Break & lunch pattern"
        sub="The shared school rhythm. Apply a pattern to every class week so all streams break at the same time."
        action={
          canEdit ? (
            <Button variant="secondary" size="sm" onClick={onAdd}>
              <Plus size={13} className="mr-1.5" aria-hidden />
              Add pattern
            </Button>
          ) : undefined
        }
      />
      {patterns.length === 0 ? (
        <EmptyState
          title="No pattern yet"
          body="Create one with the tea break, lunch and games times. Apply it to every class in one step."
        />
      ) : (
        <div className="flex flex-col divide-y divide-paper-200">
          {patterns.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-[180px] flex-1">
                <p className="flex items-center gap-2 text-[13.5px] font-semibold text-ink-950">
                  {p.name}
                  {!p.active ? <StatusPill tone="neutral">Off</StatusPill> : null}
                </p>
                <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-muted">
                  {p.items.length === 0 ? "No items" : null}
                  {p.items.map((it) => (
                    <span key={it.id}>
                      {it.label} · after P{it.after_period}
                      {it.starts_at ? ` · ${it.starts_at}–${it.ends_at ?? ""}` : ""}
                    </span>
                  ))}
                </p>
              </div>
              {canEdit ? (
                <div className="flex items-center gap-1.5">
                  <Button variant="ghost" size="sm" className="min-h-[32px]" onClick={() => onEdit(p)} disabled={pending}>
                    <Pencil size={13} className="mr-1.5" aria-hidden />
                    Edit
                  </Button>
                  <button
                    type="button"
                    aria-label={`Delete pattern ${p.name}`}
                    disabled={pending}
                    onClick={() => remove(p)}
                    className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-paper-100 hover:text-danger disabled:opacity-40"
                  >
                    <Trash2 size={14} aria-hidden />
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

const PATTERN_KINDS = [
  { kind: "tea", label: "Tea break" },
  { kind: "lunch", label: "Lunch" },
  { kind: "games", label: "Games / sports" },
  { kind: "home", label: "Home time" },
  { kind: "other", label: "Other" },
] as const;

function PatternDialog({
  pattern,
  onClose,
  onDone,
}: {
  pattern: TimetablePattern | null;
  onClose: () => void;
  onDone: (text: string, ok: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const [name, setName] = useState(pattern?.name ?? "School day");
  const [apply, setApply] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [items, setItems] = useState(
    pattern && pattern.items.length > 0
      ? pattern.items.map((i) => ({
          kind: i.kind,
          label: i.label,
          afterPeriod: String(i.after_period),
          startsAt: i.starts_at ?? "",
          endsAt: i.ends_at ?? "",
        }))
      : [
          { kind: "tea", label: "Tea break", afterPeriod: "2", startsAt: "10:00", endsAt: "10:20" },
          { kind: "lunch", label: "Lunch", afterPeriod: "5", startsAt: "12:40", endsAt: "13:20" },
        ],
  );

  const set = (i: number, patch: Partial<(typeof items)[number]>) =>
    setItems((prev) => prev.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  const save = () => {
    setErr(null);
    if (name.trim().length < 2) return setErr("Give the pattern a name.");
    if (items.some((i) => i.label.trim().length === 0)) return setErr("Every row needs a label.");
    start(async () => {
      const r = await saveTimetablePatternAction({
        id: pattern?.id,
        name: name.trim(),
        apply,
        items: items.map((i) => ({
          kind: i.kind,
          label: i.label.trim(),
          afterPeriod: Number(i.afterPeriod),
          startsAt: i.startsAt || null,
          endsAt: i.endsAt || null,
        })),
      });
      if (!r.ok) {
        setErr(r.error ?? "Could not save the pattern");
        return;
      }
      const applied = r.data?.applied ?? 0;
      onDone(`${name.trim()} saved${apply ? ` — ${applied} break slot${applied === 1 ? "" : "s"} placed on class weeks.` : "."}`, true);
    });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4" role="dialog" aria-modal="true" aria-label="Day pattern">
      <div className="w-full max-w-[620px] rounded-[var(--radius)] border border-border bg-surface p-5 shadow-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">School rhythm</p>
            <p className="font-display text-xl font-bold text-ink-950">{pattern ? "Edit pattern" : "New day pattern"}</p>
            <p className="mt-1 text-[12.5px] text-muted">Break, lunch and activities at the same time for every class.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>
        <form className="mt-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
          <label className="grid gap-1">
            <span className="text-[12px] font-semibold text-ink-700">Pattern name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} />
          </label>
          <div className="grid gap-2">
            {items.map((it, i) => (
              <div key={i} className="grid gap-2 rounded-[10px] border border-border p-2.5 sm:grid-cols-[1.1fr_1fr_0.6fr_0.9fr_0.9fr_auto]">
                <label className="grid gap-0.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Type</span>
                  <select value={it.kind} onChange={(e) => set(i, { kind: e.target.value })} className="h-9 w-full min-w-0 rounded-[10px] border border-border bg-surface px-2 text-[12.5px]">
                    {PATTERN_KINDS.map((k) => (
                      <option key={k.kind} value={k.kind}>{k.label}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-0.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Label</span>
                  <input value={it.label} onChange={(e) => set(i, { label: e.target.value })} className="h-9 w-full min-w-0 rounded-[10px] border border-border bg-surface px-2 text-[12.5px]" />
                </label>
                <label className="grid gap-0.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">After</span>
                  <select value={it.afterPeriod} onChange={(e) => set(i, { afterPeriod: e.target.value })} className="h-9 w-full min-w-0 rounded-[10px] border border-border bg-surface px-2 text-[12.5px]" aria-label="Break after period">
                    {Array.from({ length: 9 }, (_, n) => n + 1).map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-0.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Starts</span>
                  <input value={it.startsAt} onChange={(e) => set(i, { startsAt: e.target.value })} placeholder="10:00" className="h-9 w-full min-w-0 rounded-[10px] border border-border bg-surface px-2 font-mono text-[12.5px]" />
                </label>
                <label className="grid gap-0.5">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">Ends</span>
                  <input value={it.endsAt} onChange={(e) => set(i, { endsAt: e.target.value })} placeholder="10:20" className="h-9 w-full min-w-0 rounded-[10px] border border-border bg-surface px-2 font-mono text-[12.5px]" />
                </label>
                <button
                  type="button"
                  aria-label="Remove row"
                  disabled={items.length === 1}
                  onClick={() => setItems((prev) => prev.filter((_, k) => k !== i))}
                  className="mt-4 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-paper-100 hover:text-danger disabled:opacity-30"
                >
                  <Trash2 size={13} aria-hidden />
                </button>
              </div>
            ))}
            <div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setItems((prev) => [...prev, { kind: "games", label: "Games", afterPeriod: "7", startsAt: "15:00", endsAt: "15:40" }])}>
                <Plus size={13} className="mr-1.5" aria-hidden />
                Add a row
              </Button>
            </div>
          </div>
          <label className="flex items-start gap-2 rounded-[10px] border border-border bg-paper-50 p-3 text-[12.5px] text-ink-700">
            <input type="checkbox" checked={apply} onChange={(e) => setApply(e.target.checked)} className="mt-0.5 h-4 w-4" />
            <span>Place these breaks on every class timetable now (Mon–Fri). A teaching period is never overwritten.</span>
          </label>
          {err ? <p className="text-[12.5px] font-semibold text-danger" role="alert">{err}</p> : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" disabled={pending}>{pending ? "Saving…" : pattern ? "Save pattern" : "Create pattern"}</Button>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CopyWeekDialog({
  classes,
  fromClassId,
  onClose,
  onDone,
}: {
  classes: TimetableData["classes"];
  fromClassId: number;
  onClose: () => void;
  onDone: (text: string, ok: boolean) => void;
}) {
  const [pending, start] = useTransition();
  const [targets, setTargets] = useState<number[]>([]);
  const [replace, setReplace] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const others = classes.filter((c) => c.id !== fromClassId);
  const source = classes.find((c) => c.id === fromClassId);

  const toggle = (id: number) =>
    setTargets((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const submit = () => {
    setErr(null);
    if (targets.length === 0) return setErr("Pick at least one class.");
    start(async () => {
      const r = await copyTimetableWeekAction({ fromClassId, toClassIds: targets, replace });
      if (!r.ok) {
        setErr(r.error ?? "Could not copy the week");
        return;
      }
      const copied = r.data?.copied ?? 0;
      const skipped = r.data?.skipped ?? 0;
      onDone(`Copied ${copied} period${copied === 1 ? "" : "s"}${skipped ? ` · ${skipped} skipped (teacher already booked)` : ""}.`, true);
    });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4" role="dialog" aria-modal="true" aria-label="Copy week">
      <div className="w-full max-w-[520px] rounded-[var(--radius)] border border-border bg-surface p-5 shadow-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Reuse a week</p>
            <p className="font-display text-xl font-bold text-ink-950">Copy {source?.name}&apos;s week</p>
            <p className="mt-1 text-[12.5px] text-muted">Pick the classes that should follow this timetable.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>
        <div className="mt-4 grid gap-3">
          <div className="max-h-[240px] overflow-y-auto rounded-[10px] border border-border">
            {others.length === 0 ? (
              <p className="p-3 text-[13px] text-muted">There are no other classes yet.</p>
            ) : (
              others.map((c) => (
                <label key={c.id} className="flex cursor-pointer items-center gap-2 border-b border-paper-200 px-3 py-2 text-[13px] last:border-b-0 hover:bg-paper-50">
                  <input type="checkbox" checked={targets.includes(c.id)} onChange={() => toggle(c.id)} className="h-4 w-4" />
                  <span className="min-w-0 flex-1 truncate font-semibold text-ink-950">{c.name}</span>
                  <span className="font-mono text-[11px] text-muted">{c.code}</span>
                </label>
              ))
            )}
          </div>
          <label className="flex items-start gap-2 text-[12.5px] text-ink-700">
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} className="mt-0.5 h-4 w-4" />
            <span>Replace what those classes already have in the same periods.</span>
          </label>
          {err ? <p className="text-[12.5px] font-semibold text-danger" role="alert">{err}</p> : null}
          <div className="flex items-center gap-2">
            <Button type="button" variant="primary" disabled={pending || targets.length === 0} onClick={submit}>
              {pending ? "Copying…" : `Copy to ${targets.length || "…"} class${targets.length === 1 ? "" : "es"}`}
            </Button>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

const kindOf = (s?: TimetableData["slots"][number]) =>
  s && s.slot_kind !== "lesson" ? s.slot_kind : "lesson";

function SlotDialog({ cls, cell, teachers, areas, onClose, onDone, onCleared }: {
  cls: { id: number; code: string; name: string };
  cell: { day: number; period: number; slot?: TimetableData["slots"][number] };
  teachers: TimetableData["teachers"];
  areas: { code: string; name: string }[];
  onClose: () => void;
  onDone: (text: string) => void;
  onCleared: (text: string) => void;
}) {
  const s = cell.slot;
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [kind, setKind] = useState<string>(kindOf(s));
  const [areaCode, setAreaCode] = useState(s?.area_code ?? "");
  const [areaName, setAreaName] = useState(s?.area_name ?? "");
  const [teacherId, setTeacherId] = useState(s?.teacher_id ?? "");
  const [room, setRoom] = useState(s?.room ?? "");
  const [startsAt, setStartsAt] = useState(s?.starts_at ?? "");
  const [endsAt, setEndsAt] = useState(s?.ends_at ?? "");

  const isLesson = kind === "lesson";

  const pickKind = (k: string, label?: string) => {
    setKind(k);
    if (k !== "lesson") {
      setAreaCode(k.toUpperCase());
      setAreaName(label ?? KIND_META[k]?.label ?? "");
      setTeacherId("");
    } else {
      setAreaCode("");
      setAreaName("");
    }
  };

  const save = () => {
    setErr(null);
    start(async () => {
      const r = await upsertSlotAction({
        id: s?.id,
        classId: cls.id,
        dayOfWeek: cell.day,
        period: cell.period,
        areaCode: areaCode || null,
        areaName: areaName || null,
        teacherId: isLesson ? teacherId || null : null,
        room: room || null,
        startsAt: startsAt || null,
        endsAt: endsAt || null,
        slotKind: kind,
      });
      if (r && "error" in r && r.error) { setErr(r.error); return; }
      onDone(`${cls.name} · ${DAYS[cell.day - 1]} P${cell.period} saved — audited.`);
    });
  };

  const clear = () => {
    if (!s) return;
    setErr(null);
    start(async () => {
      const r = await clearSlotAction({ id: s.id });
      if (r && "error" in r && r.error) { setErr(r.error); return; }
      onCleared(`${DAYS[cell.day - 1]} P${cell.period} cleared — the slot's history stays on the trail.`);
    });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4" role="dialog" aria-modal="true" aria-label="Edit period">
      <div className="w-full max-w-[560px] rounded-[var(--radius)] border border-border bg-surface p-5 shadow-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">{s ? "Edit period" : "Fill period"}</p>
            <p className="font-display text-xl font-bold text-ink-950">{cls.name} · {DAYS[cell.day - 1]} · P{cell.period}</p>
            <p className="mt-1 text-[12.5px] text-muted">Lessons get a teacher — a double booking is refused. Breaks and home time are day structure; they need no teacher.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>

        <form className="mt-4 grid gap-3" onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
          <div>
            <span className="mb-1 block text-[12px] font-semibold text-ink-700">Slot type</span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => pickKind("lesson")}
                className={`min-h-[32px] rounded-full px-3 text-[12px] font-semibold ${
                  isLesson ? "bg-ink-950 text-white" : "border border-border text-ink-600 hover:bg-paper-100"
                }`}
              >
                Lesson
              </button>
              {KIND_PRESETS.map((k) => {
                const Icon = k.icon;
                return (
                  <button
                    key={k.kind}
                    type="button"
                    onClick={() => pickKind(k.kind, k.label)}
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold ${
                      kind === k.kind ? "bg-ink-950 text-white" : "border border-border text-ink-600 hover:bg-paper-100"
                    }`}
                  >
                    <Icon size={12} strokeWidth={2} aria-hidden />
                    {k.label}
                  </button>
                );
              })}
            </div>
          </div>

          {isLesson ? (
            <div>
              <span className="mb-1 block text-[12px] font-semibold text-ink-700">
                Learning area {areas.length ? <span className="font-normal text-muted">— {cls.name}'s curriculum</span> : null}
              </span>
              <div className="mb-2 max-h-[132px] overflow-y-auto rounded-[10px] border border-border p-2">
                <div className="flex flex-wrap gap-1.5">
                  {areas.length ? areas.map((a) => (
                    <button
                      key={a.code}
                      type="button"
                      onClick={() => { setAreaCode(a.code); setAreaName(a.name); }}
                      className={`min-h-[32px] rounded-full px-3 text-[12px] font-semibold ${
                        areaCode === a.code ? "bg-ink-950 text-white" : "border border-border text-ink-600 hover:bg-paper-100"
                      }`}
                    >
                      {a.name}
                    </button>
                  )) : (
                    <span className="px-1 text-[12px] text-muted">No curriculum areas linked to this class yet — type a code and name below.</span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={areaCode} onChange={(e) => setAreaCode(e.target.value)} placeholder="Code (ENG)" aria-label="Area code" className={`${INPUT_CLS} font-mono`} />
                <input value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="Name (English)" aria-label="Area name" className={INPUT_CLS} />
              </div>
            </div>
          ) : null}

          {isLesson ? (
            <div className="grid gap-2">
              <span className="text-[12px] font-semibold text-ink-700">Teacher</span>
              <FilteredStaffSelect
                staff={teachers.map((t) => ({ id: t.id, name: t.name, role: t.role, department: t.department }))}
                value={teacherId}
                onChange={setTeacherId}
                placeholder="— not assigned —"
              />
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="tt-room">
                Room {isLesson ? "" : <span className="font-normal text-muted">(optional — field, hall)</span>}
              </label>
              <input id="tt-room" value={room} onChange={(e) => setRoom(e.target.value)} placeholder={isLesson ? "e.g. Room 4" : "e.g. Hall"} className={INPUT_CLS} />
            </div>
            <div>
              <span className="mb-1 block text-[12px] font-semibold text-ink-700">Time</span>
              <div className="flex items-center gap-1">
                <input id="tt-start" aria-label="Starts at" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} placeholder="08:00" className={`${INPUT_CLS} font-mono`} />
                <span className="text-muted">–</span>
                <input aria-label="Ends at" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} placeholder="08:40" className={`${INPUT_CLS} font-mono`} />
              </div>
            </div>
          </div>

          {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" disabled={pending}>{pending ? "Saving…" : "Save period"}</Button>
            {s ? (
              <Button type="button" variant="ghost" disabled={pending} onClick={clear}>Clear slot</Button>
            ) : null}
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
