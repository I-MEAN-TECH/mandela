"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FilteredLearnerSelect } from "@/components/FilteredLearnerSelect";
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

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function ConductClient({ learners, canManage = false }: { learners: { id: string; name: string; class: string | null }[]; canManage?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [disc, setDisc] = useState<DisciplineOverview | null>(null);
  const [couns, setCouns] = useState<CounsellingData | null>(null);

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
    start(async () => {
      const d = await getDiscipline();
      if (d && "kpis" in d) setDisc(d);
      const c = await getCounselling();
      if (c && "stats" in c) setCouns(c);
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
                  className="min-h-[32px] whitespace-nowrap"
                >
                  <Download size={13} className="mr-1.5" />
                  Export CSV
                </Button>
              }
            />

            {!disc ? (
              <p className="py-4 text-[13px] text-muted">Loading the register…</p>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { key: "" as const, label: `All (${disc.rows.length})` },
                      { key: "merit" as const, label: "Merits" },
                      { key: "demerit" as const, label: "Demerits" },
                    ].map((chip) => (
                      <button
                        key={chip.key || "all"}
                        type="button"
                        onClick={() => {
                          setKindFilter(chip.key);
                          setPage(0);
                        }}
                        className={`min-h-[32px] rounded-full px-3 text-[12px] font-semibold transition-colors ${
                          kindFilter === chip.key
                            ? "bg-pine-700 text-white"
                            : "border border-border bg-surface text-ink-600 hover:bg-paper-100"
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                    <input
                      type="search"
                      value={q}
                      onChange={(e) => {
                        setQ(e.target.value);
                        setPage(0);
                      }}
                      placeholder="Search learner, class…"
                      aria-label="Search conduct register"
                      className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                    />
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <select
                    value={categoryFilter}
                    onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
                    className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950"
                    aria-label="Filter by category"
                  >
                    <option value="">All categories</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(0); }} className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950" aria-label="From date" />
                  <span className="text-[12px] text-muted">to</span>
                  <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(0); }} className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950" aria-label="To date" />
                </div>

                {filteredRows.length === 0 ? (
                  <p className="py-4 text-center text-[13px] text-muted">
                    {disc.rows.length === 0 ? "Nothing recorded yet this term." : "No conduct entries match that filter."}
                  </p>
                ) : (
                  <>
                    <div className="flex flex-col divide-y divide-paper-200">
                      {visibleRows.map((r) => (
                        <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                          <div className="flex flex-wrap items-center gap-2 text-[13px]">
                            <StatusPill tone={r.kind === "merit" ? "ok" : "danger"}>{r.kind}</StatusPill>
                            <Link href={`/app/people/learners/${r.learner_id}`} className="font-semibold text-pine-700 underline-offset-4 hover:underline">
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
                                className="rounded-full p-1 text-muted hover:bg-paper-100 hover:text-danger"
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

        <Card className="self-start">
          <CardHead title="Record an incident" sub="Merits and demerits share one ladder" />
          <div className="grid gap-3">
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Learner
              <FilteredLearnerSelect
                learners={learners.map((l) => ({ id: l.id, name: l.name, class: l.class }))}
                value={learnerId}
                onChange={setLearnerId}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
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
                  <option key={c} value={c}>
                    {c}
                  </option>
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
            <label className="flex items-center gap-2 text-[13px] text-ink-700">
              <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-4 w-4" />
              <span>Notify parent</span>
            </label>
            {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
            <Button variant="primary" className="min-h-[38px]" disabled={pending} onClick={record}>
              {pending ? "Recording…" : "Record entry"}
            </Button>
          </div>
        </Card>
      </div>

      <CounsellingBlock data={couns} learners={learners} onChange={load} canManage={canManage} />
    </div>
  );
}

function CounsellingBlock({
  data,
  learners,
  onChange,
  canManage = false,
}: {
  data: CounsellingData | null;
  learners: { id: string; name: string; class: string | null }[];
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

  if (!data) {
    return (
      <Card>
        <CardHead title="Guidance & Counselling" sub="Confidential case register" />
        <p className="py-3 text-[13px] text-muted">Checking your access…</p>
      </Card>
    );
  }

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
      <div className="grid grid-cols-3 gap-3">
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
          title="Guidance & Counselling"
          sub={
            data.canOpen
              ? "Confidential case register — contents never leave the counselling circle"
              : "DPA-strict: case contents are visible only to the counsellor and principal"
          }
          action={
            data.canOpen ? (
              <Button variant="primary" size="sm" className="min-h-[32px]" onClick={() => setOpen((v) => !v)}>
                {open ? "Close form" : "Open case"}
              </Button>
            ) : undefined
          }
        />
        {!data.canOpen ? (
          <p className="py-2 text-[13px] text-muted">
            Counts above are visible for welfare oversight; case notes are protected by row-level security.
          </p>
        ) : open ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Learner
              <FilteredLearnerSelect
                learners={learners.map((l) => ({ id: l.id, name: l.name, class: l.class }))}
                value={learnerId}
                onChange={setLearnerId}
              />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700 sm:col-span-2">
              Case summary
              <input
                className={INPUT_CLS}
                placeholder="Grief support after family bereavement"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700 sm:col-span-2">
              Referral (optional)
              <input
                className={INPUT_CLS}
                placeholder="County counsellor, Wednesdays"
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
            {err ? <p className="text-[12.5px] font-semibold text-danger sm:col-span-3">{err}</p> : null}
            <div className="sm:col-span-3">
              <Button variant="primary" size="sm" className="min-h-[36px]" disabled={pending} onClick={submit}>
                {pending ? "Opening…" : "Open case"}
              </Button>
            </div>
          </div>
        ) : data.cases.length === 0 ? (
          <EmptyState
            title="No cases on file"
            body="The register is empty. Cases opened here are visible only to the counsellor and principal."
          />
        ) : (
          <div className="flex flex-col divide-y divide-paper-200">
            {data.cases.map((c) => (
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
                    className="min-h-[30px]"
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
                      className="min-h-[30px] text-danger"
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
                        className="min-h-[30px]"
                        onClick={() => close(c.id, "referred")}
                      >
                        Refer out
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-[30px]"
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
        <div className="fixed inset-0 z-[60] grid place-items-center bg-ink-950/40 p-4" role="dialog" aria-modal>
          <div className="w-full max-w-md rounded-[16px] border border-border bg-surface p-5 shadow-2">
            <p className="microlabel">Confidential case note</p>
            <p className="font-display text-lg font-bold text-ink-950">{noteCase.learner}</p>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write confidential follow-up note…"
              className="mt-3 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-[13px] text-ink-950 outline-none focus:border-ink-950"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" className="min-h-[34px]" onClick={() => setNoteCase(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="min-h-[34px]"
                disabled={pending || noteText.trim().length < 2}
                onClick={submitNote}
              >
                {pending ? "Saving…" : "Save note"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
