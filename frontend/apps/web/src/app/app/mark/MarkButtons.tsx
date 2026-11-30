"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Button } from "@mandela/ui";
import type { RosterRow } from "@/lib/api";
import { OUTBOX_SYNC_EVENT, queueOfflineOp, type OutboxSyncDetail } from "@/components/SyncBanner";

const CHOICES = ["present", "late", "absent", "excused"] as const;
type AttendanceMark = (typeof CHOICES)[number];
type SaveState = "saved" | "queued" | "synced" | null;

const LABELS: Record<AttendanceMark, string> = {
  present: "Present",
  late: "Late",
  absent: "Absent",
  excused: "Excused",
};

export function MarkButtons({
  roster,
  action,
}: {
  roster: RosterRow[];
  action: (marks: { learnerId: string; mark: string }[]) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [marks, setMarks] = useState<Record<string, string>>(
    Object.fromEntries(roster.map((r) => [r.id, CHOICES.includes(r.mark as AttendanceMark) ? r.mark as AttendanceMark : ""])),
  );
  const [saveState, setSaveState] = useState<SaveState>(null);
  const [queuedClientId, setQueuedClientId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!queuedClientId) return;
    const onOutboxSync = (event: Event) => {
      const detail = (event as CustomEvent<OutboxSyncDetail>).detail;
      const rejected = detail.rejected.find((item) => item.clientId === queuedClientId);
      if (rejected) {
        setSaveState(null);
        setError(rejected.note ?? "Attendance sync was refused. Check the roll and save again.");
        setQueuedClientId(null);
      } else if (detail.applied.includes(queuedClientId)) {
        setSaveState("synced");
        setQueuedClientId(null);
      }
    };
    window.addEventListener(OUTBOX_SYNC_EVENT, onOutboxSync);
    return () => window.removeEventListener(OUTBOX_SYNC_EVENT, onOutboxSync);
  }, [queuedClientId]);

  function set(learnerId: string, mark: string) {
    setMarks((m) => ({ ...m, [learnerId]: mark }));
    setSaveState(null);
    setQueuedClientId(null);
    setError(null);
  }

  function saveAll() {
    setError(null);
    start(async () => {
      try {
        const payload = Object.entries(marks).map(([learnerId, mark]) => ({ learnerId, mark }));
        if (!navigator.onLine) {
          const clientId = queueOfflineOp("attendance.mark", { marks: payload });
          setQueuedClientId(clientId);
          setSaveState("queued");
          return;
        }
        const result = await action(payload);
        if (!result.ok) {
          setSaveState(null);
          setError(result.error || "Attendance could not be saved. Try again.");
          return;
        }
        setSaveState("saved");
      } catch {
        setSaveState(null);
        setError("Attendance could not be saved. Check your connection and try again.");
      }
    });
  }

  const counts = useMemo(() => {
    const totals = Object.fromEntries(CHOICES.map((choice) => [choice, 0])) as Record<AttendanceMark, number>;
    let marked = 0;
    for (const value of Object.values(marks)) {
      if (CHOICES.includes(value as AttendanceMark)) {
        totals[value as AttendanceMark] += 1;
        marked += 1;
      }
    }
    return { totals, marked, remaining: roster.length - marked };
  }, [marks, roster.length]);
  const canSave = roster.length > 0 && counts.remaining === 0 && !pending;

  return (
    <div>
      <section aria-label="Attendance totals" className="mb-s4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {CHOICES.map((choice) => (
          <div key={choice} className="rounded border border-border bg-paper-50 px-s3 py-s2.5">
            <p className="text-xl font-semibold tabular-nums text-ink-950">{counts.totals[choice]}</p>
            <p className="text-xs font-medium text-muted">{LABELS[choice]}</p>
          </div>
        ))}
        <div className={`rounded border px-s3 py-s2.5 ${counts.remaining ? "border-warn bg-warn-bg" : "border-border bg-paper-50"}`}>
          <p className="text-xl font-semibold tabular-nums text-ink-950">{counts.remaining}</p>
          <p className="text-xs font-medium text-muted">Not marked</p>
        </div>
      </section>

      <ul className="divide-y divide-paper-200">
        {roster.map((r) => (
          <li key={r.id} className="grid gap-s2.5 py-s3.5 sm:grid-cols-[minmax(10rem,1fr)_minmax(17rem,auto)] sm:items-center">
            <div className="flex min-w-0 items-center justify-between gap-s2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink-950">{r.name}</p>
                <p className="text-xs text-muted">{r.admission_no}</p>
              </div>
              <span className="shrink-0 text-xs font-medium text-muted" aria-live="polite">
                {marks[r.id] ? LABELS[marks[r.id] as AttendanceMark] : "Not marked"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:flex" role="group" aria-label={`Attendance for ${r.name}`}>
              {CHOICES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => set(r.id, c)}
                  aria-pressed={marks[r.id] === c}
                  className={`min-h-12 min-w-tap rounded px-s3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none sm:flex-1 ${
                    marks[r.id] === c
                      ? c === "present"
                        ? "bg-ok text-white"
                        : c === "absent"
                          ? "bg-danger text-white"
                          : "bg-primary text-on-primary"
                      : "border border-border bg-surface text-muted hover:bg-paper-100 hover:text-text"
                  }`}
                >
                  {LABELS[c]}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-s4 flex flex-col gap-s2.5 border-t border-border pt-s4 sm:flex-row sm:items-center">
        <Button variant="primary" size="lg" onClick={saveAll} disabled={!canSave} aria-describedby="attendance-save-help">
          {pending ? "Saving…" : "Save attendance"}
        </Button>
        <p id="attendance-save-help" className="text-sm text-muted">
          {pending ? "Saving this class roll…" : counts.remaining ? `${counts.remaining} ${counts.remaining === 1 ? "learner" : "learners"} still need a status.` : "Every learner has a status. You can save the roll."}
        </p>
        {error ? <p className="text-sm font-semibold text-danger" role="alert">{error}</p> : null}
        {saveState === "saved" ? <p className="text-sm font-semibold text-ok" role="status">Attendance saved.</p> : null}
        {saveState === "queued" ? <p className="text-sm font-semibold text-warn" role="status">Saved on this device. It will sync when you’re back online.</p> : null}
        {saveState === "synced" ? <p className="text-sm font-semibold text-ok" role="status">Attendance synced.</p> : null}
      </div>
    </div>
  );
}
