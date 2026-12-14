"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FilteredLearnerSelect, type LearnerOption } from "@/components/FilteredLearnerSelect";
import { AlertTriangle, Award, CalendarClock, Download, HeartHandshake, Scale, Search, Trash2 } from "lucide-react";
import { Button, Card, CardHead, EmptyState, KpiCard, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import {
  getDiscipline,
  recordIncidentAction,
  deleteIncidentAction,
  editIncidentAction,
  getCounselling,
  openCaseAction,
  appendCaseNoteAction,
  closeCaseAction,
  deleteCounsellingCaseAction,
  type DisciplineOverview,
  type CounsellingData,
} from "@/lib/api";

const CATEGORIES = ["punctuality", "uniform", "bullying", "academic-excellence", "respect", "chores", "other"];

export const DEFAULT_CARE_TASK = "conduct" as const;
export type CareTask = typeof DEFAULT_CARE_TASK | "counselling";

export function CareTaskSwitcher({
  selected,
  onSelect,
}: {
  selected: CareTask;
  onSelect: (task: CareTask) => void;
}) {
  return (
    <div role="group" aria-label="Care tasks" className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant={selected === "conduct" ? "primary" : "secondary"}
        aria-pressed={selected === "conduct"}
        className="min-h-[48px] flex-1 sm:flex-none"
        onClick={() => onSelect("conduct")}
      >
        Conduct
      </Button>
      <Button
        type="button"
        variant={selected === "counselling" ? "primary" : "secondary"}
        aria-pressed={selected === "counselling"}
        className="min-h-[48px] flex-1 sm:flex-none"
        onClick={() => onSelect("counselling")}
      >
        Counselling
      </Button>
    </div>
  );
}

export function getCounsellingView(data: CounsellingData) {
  if (!data.canOpen) return { kind: "restricted" as const, stats: data.stats };
  if (data.cases.length === 0) return { kind: "empty" as const, cases: [] as CounsellingData["cases"] };
  return { kind: "cases" as const, cases: data.cases };
}

const INPUT_CLS =
  "min-h-[48px] w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus-visible:ring-2 focus-visible:ring-ink-700";

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-[12px] border border-danger/30 bg-danger-bg p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-[13px] font-medium text-danger">{message}</p>
      <Button type="button" variant="secondary" className="min-h-[48px]" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function ConductClient({ learners, canManage = false }: { learners: LearnerOption[]; canManage?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [disc, setDisc] = useState<DisciplineOverview | null>(null);
  const [couns, setCouns] = useState<CounsellingData | null>(null);
  const [activeTask, setActiveTask] = useState<CareTask>(DEFAULT_CARE_TASK);
  const [disciplineError, setDisciplineError] = useState(false);
  const [counsellingError, setCounsellingError] = useState(false);

  const [learnerId, setLearnerId] = useState("");
  const [kind, setKind] = useState<"merit" | "demerit">("demerit");
  const [category, setCategory] = useState("punctuality");
  const [points, setPoints] = useState(1);
  const [description, setDescription] = useState("");
  const [action, setAction] = useState("");
  const [notify, setNotify] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [kindFilter, setKindFilter] = useState<"" | "merit" | "demerit">("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const load = () => {
    setDisciplineError(false);
    setCounsellingError(false);
    start(async () => {
      const [disciplineResult, counsellingResult] = await Promise.allSettled([
        getDiscipline(),
        getCounselling(),
      ]);

      if (disciplineResult.status === "fulfilled" && "kpis" in disciplineResult.value) {
        setDisc(disciplineResult.value);
      } else {
        setDisciplineError(true);
      }

      if (counsellingResult.status === "fulfilled" && "stats" in counsellingResult.value) {
        setCouns(counsellingResult.value);
      } else {
        setCounsellingError(true);
      }
    });
  };

  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  const record = () => {
    setErr(null);
    if (!learnerId) return setErr("Pick a learner.");
    if (description.trim().length < 3) return setErr("Describe what happened (3+ characters).");
    start(async () => {
      const r = await recordIncidentAction({
        learnerId,
        kind,
        category,
        points,
        description: description.trim(),
        action: action.trim() || null,
        notifyParent: notify,
      });
      if (!r.ok) {
        const msg = r.error ?? "Could not record";
        setErr(msg);
        notifyToast({ tone: "danger", title: "Could not record incident", body: msg });
        return;
      }
      notifyToast({
        tone: "ok",
        title: kind === "merit" ? "Merit recorded" : "Incident recorded",
        body: notify ? "Saved and parent notified." : "Saved to the conduct register.",
      });
      setDescription("");
      setAction("");
      const d = await getDiscipline();
      if (d && "kpis" in d) setDisc(d);
      router.refresh();
    });
  };

  const filteredRows = useMemo(() => {
    const rows = disc?.rows ?? [];
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (kindFilter && r.kind !== kindFilter) return false;
      if (categoryFilter && r.category !== categoryFilter) return false;
      if (fromDate && r.occurred_on < fromDate) return false;
      if (toDate && r.occurred_on > toDate) return false;
      if (term) {
        const hay = `${r.learner} ${r.class_name ?? ""} ${r.category} ${r.action ?? ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [disc?.rows, q, kindFilter, categoryFilter, fromDate, toDate]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filteredRows.length / pageSize) - 1));
  const visibleRows = filteredRows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function exportCsv() {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const head = ["Date", "Kind", "Learner", "Class", "Category", "Points", "Action", "Parent Notified"];
    const body = filteredRows.map((r) => [
      r.occurred_on,
      r.kind,
      r.learner,
      r.class_name ?? "",
      r.category,
      String(r.points),
      r.action ?? "",
      r.parent_notified ? "Yes" : "No",
    ]);
    const csv = `\uFEFF${[head, ...body].map((row) => row.map(esc).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `conduct-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "Conduct CSV exported", body: `${filteredRows.length} record(s) exported.` });
  }

  return (
    <div className="grid gap-3.5">
      <CareTaskSwitcher selected={activeTask} onSelect={setActiveTask} />
      {activeTask === "conduct" ? (
        <section aria-labelledby="conduct-panel-title" className="grid gap-3.5">
          <h2 id="conduct-panel-title" className="sr-only">Conduct</h2>
          {disciplineError ? (
            <LoadError message="Could not load the conduct register. Try again to refresh it." onRetry={load} />
          ) : null}
          {disc ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            hot
            icon={<Scale size={18} strokeWidth={1.9} />}
            label="Incidents this term"
            value={disc.kpis.incidents_term}
            note={`${learners.length} learners on roll`}
            tone="neutral"
          />
          <KpiCard
            icon={<Award size={18} strokeWidth={1.9} />}
            label="Merits"
            value={disc.kpis.merits}
            note="Positive recognitions"
            tone="ok"
          />
          <KpiCard
            icon={<AlertTriangle size={18} strokeWidth={1.9} />}
            label="Demerits"
            value={disc.kpis.demerits}
            note="Conduct entries"
            tone={disc.kpis.demerits > 0 ? "danger" : "neutral"}
          />
          <KpiCard
            icon={<CalendarClock size={18} strokeWidth={1.9} />}
            label="Detentions scheduled"
            value={disc.kpis.detentions}
            note="Assigned actions"
            tone={disc.kpis.detentions > 0 ? "warn" : "ok"}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.8fr)]">
        <div className="grid gap-3.5">
          <Card>
            <CardHead
              title="Conduct register"
              sub="Newest first · parents see their own child's record only"
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={filteredRows.length === 0}
                  onClick={exportCsv}
                  className="min-h-[48px] whitespace-nowrap"
                >
                  <Download size={13} className="mr-1.5" />
                  Export CSV
                </Button>
              }
            />

            {!disc ? (
              disciplineError ? (
                <p className="py-4 text-[13px] text-muted">The conduct register is unavailable until it loads.</p>
              ) : (
                <p role="status" className="py-4 text-[13px] text-muted">Loading the conduct register.</p>
              )
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div role="group" aria-label="Filter by entry type" className="flex flex-wrap items-center gap-1.5">
                    {[
                      { key: "" as const, label: `All (${disc.rows.length})` },
                      { key: "merit" as const, label: "Merits" },
                      { key: "demerit" as const, label: "Demerits" },
                    ].map((chip) => (
                      <button
                        key={chip.key || "all"}
                        type="button"
                        aria-pressed={kindFilter === chip.key}
                        onClick={() => {
                          setKindFilter(chip.key);
                          setPage(0);
                        }}
                        className={`min-h-[48px] rounded-[10px] px-3 text-[12px] font-semibold ${
                          kindFilter === chip.key
                            ? "bg-ink-950 text-bg"
                            : "border border-border bg-surface text-ink-600 hover:bg-paper-100"
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <label className="grid w-full gap-1 text-[12px] font-semibold text-ink-700 sm:w-56">
                    Search conduct register
                    <span className="relative">
                      <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
                      <input
                        type="search"
                        value={q}
                        onChange={(e) => {
                          setQ(e.target.value);
                          setPage(0);
                        }}
                        placeholder="Learner or class"
                        className="min-h-[48px] w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus-visible:ring-2 focus-visible:ring-ink-700"
                      />
                    </span>
                  </label>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    Category
                    <select
                      value={categoryFilter}
                      onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
                      className="min-h-[48px] rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus-visible:ring-2 focus-visible:ring-ink-700"
                    >
                      <option value="">All categories</option>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c.replaceAll("-", " ")}</option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    From date
                    <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(0); }} className="min-h-[48px] rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus-visible:ring-2 focus-visible:ring-ink-700" />
                  </label>
                  <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                    To date
                    <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(0); }} className="min-h-[48px] rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus-visible:ring-2 focus-visible:ring-ink-700" />
                  </label>
                </div>

                {filteredRows.length === 0 ? (
                  <EmptyState
                    title={disc.rows.length === 0 ? "No conduct entries yet" : "No matching entries"}
                    body={disc.rows.length === 0 ? "Record a merit or demerit to start this register." : "Change the filters above to see other conduct entries."}
                    action={disc.rows.length === 0 ? (
                      <Button
                        type="button"
                        variant="secondary"
                        className="min-h-[48px]"
                        onClick={() => document.getElementById("incident-entry")?.scrollIntoView({ block: "start" })}
                      >
                        Record first entry
                      </Button>
                    ) : undefined}
                  />
                ) : (
                  <>
                    <div className="flex flex-col divide-y divide-paper-200">
                      {visibleRows.map((r) => (
                        <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                          <div className="flex flex-wrap items-center gap-2 text-[13px]">
                            <StatusPill tone={r.kind === "merit" ? "ok" : "danger"}>{r.kind}</StatusPill>
                            <Link href={`/app/people/learners/${r.learner_id}`} className="font-semibold text-ink-950 underline-offset-4 hover:underline">
                              {r.learner}
                            </Link>
                            <span className="text-muted">{r.class_name ?? "—"}</span>
                            <span className="text-muted">
                              · {r.category} · {r.points}pt · {r.occurred_on}
                            </span>
                            {r.action ? <span className="text-ink-700">· {r.action}</span> : null}
                          </div>
                          <div className="flex items-center gap-2">
                            {r.parent_notified ? (
                              <span className="rounded-full bg-ok-bg px-2 py-0.5 text-[11px] font-semibold text-ok">
                                Parent notified
                              </span>
                            ) : null}
                            {canManage ? (
                              <button
                                type="button"
                                aria-label="Delete incident"
                                onClick={() => {
                                  if (!confirm("Delete this conduct entry?")) return;
                                  deleteIncidentAction({ id: r.id }).then((res) => {
                                    if (res && "error" in res && res.error) {
                                      notifyToast({ tone: "danger", title: "Could not delete", body: res.error });
                                      return;
                                    }
                                    notifyToast({ tone: "ok", title: "Entry deleted" });
                                    getDiscipline().then((d) => { if (d && "kpis" in d) setDisc(d); });
                                    router.refresh();
                                  });
                                }}
                                className="min-h-[48px] min-w-[48px] rounded-full p-1 text-muted hover:bg-paper-100 hover:text-danger"
                              >
                                <Trash2 size={13} />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                    <TablePaginationBar
                      total={filteredRows.length}
                      page={safePage}
                      pageSize={pageSize}
                      noun="entries"
                      onPageChange={setPage}
                      onPageSizeChange={(size) => {
                        setPageSize(size);
                        setPage(0);
                      }}
                    />
                  </>
                )}
              </>
            )}
          </Card>

          {disc && disc.byClass.length > 0 ? (
            <Card>
              <CardHead title="Incidents by class" sub="Term breakdown across streams" />
              <div className="flex flex-col divide-y divide-paper-200">
                {disc.byClass.map((c) => (
                  <div key={c.class_name} className="flex items-center justify-between py-2 text-[13px]">
                    <span className="font-semibold text-ink-950">{c.class_name}</span>
                    <span className="text-muted">
                      {c.incidents} incidents · {c.merit_points} merits · {c.demerit_points} demerits
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>

        <div id="incident-entry" className="self-start">
          <Card>
            <CardHead title="Record an incident" sub="Merits and demerits share one ladder" />
            <div className="grid gap-3">
              <div className="grid gap-1 text-[12px] font-semibold text-ink-700">
                <span>Learner</span>
                <FilteredLearnerSelect
                  learners={learners}
                  value={learnerId}
                  onChange={setLearnerId}
                  size="touch"
                />
              </div>
              <div className="grid gap-3">
              <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                Type
                <select
                  className={INPUT_CLS}
                  value={kind}
                  onChange={(e) => setKind(e.target.value as "merit" | "demerit")}
                >
                  <option value="demerit">Demerit</option>
                  <option value="merit">Merit</option>
                </select>
              </label>
              <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                Points
                <input
                  type="number"
                  min={1}
                  max={100}
                  className={INPUT_CLS}
                  value={points}
                  onChange={(e) => setPoints(Math.max(1, Number(e.target.value) || 1))}
                />
              </label>
            </div>
              <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                Category
                <select className={INPUT_CLS} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c.replaceAll("-", " ")}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                What happened *
              <input
                className={INPUT_CLS}
                placeholder="Late four mornings this week"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
              <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
                Action / award (optional)
              <input
                className={INPUT_CLS}
                placeholder="Detention Friday · Certificate"
                value={action}
                onChange={(e) => setAction(e.target.value)}
              />
            </label>
              <label className="flex min-h-[48px] items-center gap-3 text-[13px] text-ink-700">
                <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="size-5" />
                <span>Notify parent</span>
              </label>
              {err ? <p role="alert" className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
              <Button variant="primary" className="min-h-[48px]" disabled={pending} onClick={record}>
              {pending ? "Recording…" : "Record entry"}
            </Button>
          </div>
          </Card>
        </div>
      </div>
        </section>
      ) : (
        <section aria-labelledby="counselling-panel-title" className="grid gap-3.5">
          <h2 id="counselling-panel-title" className="sr-only">Counselling</h2>
          <CounsellingBlock
            data={couns}
            error={counsellingError}
            onRetry={load}
            learners={learners}
            onChange={load}
            canManage={canManage}
          />
        </section>
      )}
    </div>
  );
}

function CounsellingBlock({
  data,
  error,
  onRetry,
  learners,
  onChange,
  canManage = false,
}: {
  data: CounsellingData | null;
  error: boolean;
  onRetry: () => void;
  learners: LearnerOption[];
  onChange: () => void;
  canManage?: boolean;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [learnerId, setLearnerId] = useState("");
  const [summary, setSummary] = useState("");
  const [referral, setReferral] = useState("");
  const [severity, setSeverity] = useState<"low" | "medium" | "high" | "critical">("low");
  const [followUpOn, setFollowUpOn] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [noteCase, setNoteCase] = useState<{ id: string; learner: string } | null>(null);
  const [noteText, setNoteText] = useState("");
  const noteDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = noteDialog.current;
    if (!dialog) return;
    if (noteCase && !dialog.open) dialog.showModal();
    else if (!noteCase && dialog.open) dialog.close();
  }, [noteCase]);

  if (!data) {
    return (
      <Card>
        <CardHead title="Counselling register" sub="Restricted case information stays protected." />
        {error ? (
          <LoadError message="Could not load the counselling register. Try again to refresh it." onRetry={onRetry} />
        ) : (
          <p role="status" className="py-3 text-[13px] text-muted">Loading counselling access.</p>
        )}
      </Card>
    );
  }

  const view = getCounsellingView(data);

  const submit = () => {
    setErr(null);
    if (!learnerId) return setErr("Pick a learner.");
    if (summary.trim().length < 4) return setErr("Summarise the case (4+ characters).");
    start(async () => {
      const r = await openCaseAction({ learnerId, summary: summary.trim(), referral: referral.trim() || null, severity, followUpOn: followUpOn || null });
      if (!r.ok) {
        setErr(r.error ?? "Could not open the case");
        return;
      }
      notifyToast({ tone: "ok", title: "Case opened", body: "Added to confidential counselling register." });
      setSummary("");
      setReferral("");
      setSeverity("low");
      setFollowUpOn("");
      setOpen(false);
      onChange();
    });
  };

  const submitNote = () => {
    if (!noteCase || noteText.trim().length < 2) return;
    start(async () => {
      await appendCaseNoteAction({ id: noteCase.id, note: noteText.trim() });
      notifyToast({ tone: "ok", title: "Case note added", body: `Confidential note appended for ${noteCase.learner}.` });
      setNoteCase(null);
      setNoteText("");
      onChange();
    });
  };

  const close = (id: string, status: "referred" | "closed") => {
    start(async () => {
      await closeCaseAction({ id, status });
      notifyToast({ tone: "ok", title: "Case updated", body: `Case marked ${status}.` });
      onChange();
    });
  };

  return (
    <div className="grid gap-3.5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          icon={<HeartHandshake size={18} strokeWidth={1.9} />}
          label="Open cases"
          value={data.stats.open_ct}
          tone={data.stats.open_ct > 0 ? "warn" : "ok"}
        />
        <KpiCard label="Referred out" value={data.stats.referred_ct} />
        <KpiCard label="Closed" value={data.stats.closed_ct} tone="ok" />
      </div>

      <Card>
        <CardHead
          title="Counselling register"
          sub={
            view.kind === "restricted"
              ? "Counts only. Case notes remain protected by current access rules."
              : "Confidential case details are available only to permitted staff."
          }
          action={
            data.canOpen ? (
              <Button variant="primary" size="sm" className="min-h-[48px]" onClick={() => setOpen((v) => !v)}>
                {open ? "Close form" : "Open case"}
              </Button>
            ) : undefined
          }
        />
        {error ? <LoadError message="The counselling register could not refresh." onRetry={onRetry} /> : null}
        {view.kind === "restricted" ? (
          <p className="py-2 text-[13px] text-muted">
            Counts above are visible for welfare oversight; case notes are protected by row-level security.
          </p>
        ) : open ? (
          <div className="grid gap-3">
            <div className="grid gap-1 text-[12px] font-semibold text-ink-700">
              <span>Learner</span>
              <FilteredLearnerSelect
                learners={learners}
                value={learnerId}
                onChange={setLearnerId}
                size="touch"
              />
            </div>
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Case summary
              <input
                className={INPUT_CLS}
                placeholder="Case summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Referral (optional)
              <input
                className={INPUT_CLS}
                placeholder="Referral details"
                value={referral}
                onChange={(e) => setReferral(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Severity
              <select className={INPUT_CLS} value={severity} onChange={(e) => setSeverity(e.target.value as "low" | "medium" | "high" | "critical")}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Follow-up date (optional)
              <input type="date" className={INPUT_CLS} value={followUpOn} onChange={(e) => setFollowUpOn(e.target.value)} />
            </label>
            {err ? <p role="alert" className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
            <div>
              <Button variant="primary" size="sm" className="min-h-[48px]" disabled={pending} onClick={submit}>
                {pending ? "Opening…" : "Open case"}
              </Button>
            </div>
          </div>
        ) : view.kind === "empty" ? (
          <EmptyState
            title="No counselling cases yet"
            body="Cases opened here stay within the current counselling access rules."
            action={data.canOpen ? (
              <Button type="button" variant="secondary" className="min-h-[48px]" onClick={() => setOpen(true)}>
                Open a case
              </Button>
            ) : undefined}
          />
        ) : (
          <div className="flex flex-col divide-y divide-paper-200">
            {view.cases.map((c) => (
              <div key={c.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <StatusPill tone={c.status === "open" ? "warn" : c.status === "referred" ? "neutral" : "ok"}>
                    {c.status}
                  </StatusPill>
                  <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                    c.severity === "critical" ? "bg-danger/15 text-danger" :
                    c.severity === "high" ? "bg-warn-bg text-warn" :
                    c.severity === "medium" ? "bg-paper-200 text-ink-700" :
                    "bg-surface text-muted border border-border"
                  }`}>
                    {c.severity}
                  </span>
                  <span className="font-semibold text-ink-950">{c.learner}</span>
                  <span className="text-muted">
                    {c.class_name ?? "—"} · opened {c.opened_on}
                    {c.follow_up_on ? ` · follow-up ${c.follow_up_on}` : ""}
                    {c.closed_on ? ` · closed ${c.closed_on}` : ""}
                  </span>
                </div>
                <p className="text-[13px] text-ink-700">{c.summary}</p>
                {c.referral ? <p className="text-[12px] text-muted">Referral: {c.referral}</p> : null}
                {c.notes.length > 0 ? (
                  <p className="text-[11.5px] text-muted">
                    {c.notes.length} note{c.notes.length > 1 ? "s" : ""} on file
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="min-h-[48px]"
                    onClick={() => {
                      setNoteCase({ id: c.id, learner: c.learner });
                      setNoteText("");
                    }}
                  >
                    + Add note
                  </Button>
                  {canManage ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="min-h-[48px] text-danger"
                      onClick={() => {
                        if (!confirm("Delete this counselling case?")) return;
                        deleteCounsellingCaseAction({ id: c.id }).then((res) => {
                          if (res && "error" in res && res.error) {
                            notifyToast({ tone: "danger", title: "Could not delete", body: res.error });
                            return;
                          }
                          notifyToast({ tone: "ok", title: "Case deleted" });
                          onChange();
                        });
                      }}
                    >
                      <Trash2 size={12} className="mr-1" /> Delete
                    </Button>
                  ) : null}
                  {c.status === "open" ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-[48px]"
                        onClick={() => close(c.id, "referred")}
                      >
                        Refer out
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-[48px]"
                        onClick={() => close(c.id, "closed")}
                      >
                        Close case
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {noteCase ? (
        <dialog
          ref={noteDialog}
          aria-labelledby="case-note-title"
          onCancel={(event) => {
            event.preventDefault();
            setNoteCase(null);
          }}
          className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-[16px] border border-border bg-surface p-5 text-ink-950 backdrop:bg-ink-950/40"
        >
          <h2 id="case-note-title" className="text-lg font-bold text-ink-950">Confidential case note</h2>
          <p className="mt-1 text-[13px] text-muted">{noteCase.learner}</p>
          <label className="mt-3 grid gap-1 text-[12px] font-semibold text-ink-700">
            Follow-up note
            <textarea
              autoFocus
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write a confidential follow-up note"
              className="min-h-[96px] w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-[13px] text-ink-950 outline-none focus-visible:ring-2 focus-visible:ring-ink-700"
            />
          </label>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" className="min-h-[48px]" onClick={() => setNoteCase(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="min-h-[48px]"
              disabled={pending || noteText.trim().length < 2}
              onClick={submitNote}
            >
              {pending ? "Saving…" : "Save note"}
            </Button>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
