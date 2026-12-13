"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Search, Trash2, UsersRound } from "lucide-react";
import { Button, StatusPill } from "@mandela/ui";
import { FilteredLearnerSelect } from "@/components/FilteredLearnerSelect";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { upsertExamEntryAction, deleteExamEntryAction, type ExamEntriesData } from "@/lib/api";

const CURRICULA = [
  { code: "cbc", label: "CBC (Kenya)" },
  { code: "8-4-4", label: "8-4-4 (Kenya)" },
  { code: "cambridge", label: "Cambridge" },
  { code: "edexcel", label: "Edexcel" },
];

const EXAMS_BY_CURRICULUM: Record<string, string[]> = {
  cbc: ["KPSEA", "KJSEA", "KLEA"],
  "8-4-4": ["KCSE", "KCPE"],
  cambridge: ["Primary Checkpoint", "Lower Secondary Checkpoint", "IGCSE", "A Level"],
  edexcel: ["iPrimary", "iLowerSecondary", "IGCSE", "IAL"],
};

const STATUS_TONES: Record<string, "ok" | "warn" | "neutral" | "danger"> = {
  planned: "neutral",
  registered: "warn",
  entered: "ok",
  withdrawn: "danger",
};

const INPUT_CLS =
  "h-10 rounded-[10px] border border-paper-300 bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-pine-700";

export function CandidatesPanel({ data }: { data: ExamEntriesData }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [curriculumFilter, setCurriculumFilter] = useState("");
  const [examFilter, setExamFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [editing, setEditing] = useState<ExamEntriesData["rows"][number] | null>(null);
  const [editCandNo, setEditCandNo] = useState("");
  const [editStatus, setEditStatus] = useState("planned");
  const [openRegister, setOpenRegister] = useState(false);
  const [regLearner, setRegLearner] = useState("");
  const [regCurriculum, setRegCurriculum] = useState("cbc");
  const [regExam, setRegExam] = useState("KPSEA");
  const [regYear, setRegYear] = useState(String(new Date().getFullYear() + 1));
  const [regCandNo, setRegCandNo] = useState("");
  const [regStatus, setRegStatus] = useState("planned");

  const curriculaOnFile = useMemo(() => [...new Set(data.rows.map((r) => r.curriculum))], [data.rows]);
  const examsOnFile = useMemo(() => [...new Set(data.rows.map((r) => r.exam_name))], [data.rows]);
  const yearsOnFile = useMemo(() => [...new Set(data.rows.map((r) => r.exam_year))].sort((a, b) => b - a), [data.rows]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.rows.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (curriculumFilter && r.curriculum !== curriculumFilter) return false;
      if (examFilter && r.exam_name !== examFilter) return false;
      if (yearFilter && String(r.exam_year) !== yearFilter) return false;
      if (term) {
        const hay = `${r.learner} ${r.admission_no} ${r.class_name ?? ""} ${r.exam_name} ${r.curriculum} ${r.candidate_no ?? ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [data.rows, q, statusFilter, curriculumFilter, examFilter, yearFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function register() {
    if (!regLearner || !regCurriculum || !regExam || !regYear) {
      notifyToast({ tone: "danger", title: "Missing fields", body: "Learner, curriculum, exam and year are required." });
      return;
    }
    start(async () => {
      const r = await upsertExamEntryAction({
        learnerId: regLearner,
        curriculum: regCurriculum,
        examName: regExam,
        examYear: Number(regYear),
        candidateNo: regCandNo.trim() || undefined,
        status: regStatus,
      });
      if (r.ok) {
        notifyToast({ tone: "ok", title: "Candidate registered", body: `${regExam} ${regYear} entry saved.` });
        setRegLearner("");
        setRegCandNo("");
        setOpenRegister(false);
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Registration failed", body: r.error ?? "Failed" });
      }
    });
  }

  function saveCandidateEdit() {
    if (!editing) return;
    start(async () => {
      const r = await upsertExamEntryAction({
        id: editing.id,
        learnerId: "",
        curriculum: editing.curriculum,
        examName: editing.exam_name,
        examYear: editing.exam_year,
        candidateNo: editCandNo.trim() || undefined,
        status: editStatus,
      });
      if (r.ok) {
        notifyToast({ tone: "ok", title: "Candidate entry updated", body: `${editing.learner} · ${editing.exam_name} saved.` });
        setEditing(null);
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Update failed", body: r.error ?? "Failed" });
      }
    });
  }

  function remove(id: string) {
    if (!confirm("Remove this candidate entry?")) return;
    start(async () => {
      const r = await deleteExamEntryAction(id);
      if (r.ok) {
        notifyToast({ tone: "ok", title: "Entry removed" });
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Remove failed", body: r.error ?? "Failed" });
      }
    });
  }

  function exportCsv() {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const head = ["Admission No", "Learner", "Class", "Curriculum", "Exam", "Year", "Candidate No", "Status"];
    const body = filtered.map((r) => [
      r.admission_no,
      r.learner,
      r.class_name ?? "",
      r.curriculum,
      r.exam_name,
      String(r.exam_year),
      r.candidate_no ?? "",
      r.status,
    ]);
    const csv = `\uFEFF${[head, ...body].map((row) => row.map(esc).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `exam-candidates-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "Candidates CSV exported", body: `${filtered.length} entry row(s) exported.` });
  }

  return (
    <>
      <div className="rounded-[14px] border border-paper-200 bg-surface shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-paper-200 px-s5 py-s4">
          <div>
            <p className="microlabel">Candidate numbers</p>
            <p className="mt-1 text-[13px] text-ink-600">
              Per-curriculum exam entries with year, candidate number, and status
              {curriculaOnFile.length ? ` · ${curriculaOnFile.map((c) => c.toUpperCase()).join(" · ")}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone={data.rows.length > 0 ? "ok" : "neutral"}>{data.rows.length} entries</StatusPill>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={filtered.length === 0}
              onClick={exportCsv}
              className="min-h-[32px] whitespace-nowrap"
            >
              <Download size={13} className="mr-1.5" />
              Export CSV
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              className="min-h-[32px] whitespace-nowrap"
              onClick={() => setOpenRegister(true)}
            >
              <UsersRound size={13} className="mr-1.5" />
              Register a candidate
            </Button>
          </div>
        </div>

        {data.rows.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper-200 px-s5 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "", label: `All (${data.rows.length})` },
                { key: "planned", label: "Planned" },
                { key: "registered", label: "Registered" },
                { key: "entered", label: "Entered" },
                { key: "withdrawn", label: "Withdrawn" },
              ].map((chip) => (
                <button
                  key={chip.key || "all"}
                  type="button"
                  onClick={() => {
                    setStatusFilter(chip.key);
                    setPage(0);
                  }}
                  className={`min-h-[32px] rounded-full px-3 text-[12px] font-semibold transition-colors ${
                    statusFilter === chip.key
                      ? "bg-pine-700 text-white"
                      : "border border-paper-300 bg-surface text-ink-600 hover:bg-paper-100"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={curriculumFilter}
                onChange={(e) => {
                  setCurriculumFilter(e.target.value);
                  setPage(0);
                }}
                className="h-9 rounded-[10px] border border-paper-300 bg-surface px-2 text-[12px] text-ink-950 outline-none"
                aria-label="Filter by curriculum"
              >
                <option value="">All curricula</option>
                {curriculaOnFile.map((c) => (
                  <option key={c} value={c}>
                    {c.toUpperCase()}
                  </option>
                ))}
              </select>
              <select
                value={examFilter}
                onChange={(e) => {
                  setExamFilter(e.target.value);
                  setPage(0);
                }}
                className="h-9 rounded-[10px] border border-paper-300 bg-surface px-2 text-[12px] text-ink-950 outline-none"
                aria-label="Filter by exam"
              >
                <option value="">All exams</option>
                {examsOnFile.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
              <select
                value={yearFilter}
                onChange={(e) => {
                  setYearFilter(e.target.value);
                  setPage(0);
                }}
                className="h-9 rounded-[10px] border border-paper-300 bg-surface px-2 text-[12px] text-ink-950 outline-none"
                aria-label="Filter by year"
              >
                <option value="">All years</option>
                {yearsOnFile.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
              <div className="relative w-full sm:w-56">
                <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search learner or candidate no…"
                  aria-label="Search candidate entries"
                  className="h-9 w-full rounded-[10px] border border-paper-300 bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-pine-700"
                />
              </div>
            </div>
          </div>
        ) : null}

        {filtered.length === 0 ? (
          <p className="px-s5 py-4 text-[13px] text-muted">
            {data.rows.length === 0
              ? "No entries yet — register the first candidate with the button above."
              : "No candidate entry matches that filter."}
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-paper-200">
                    {["Learner", "Exam", "Class", "Candidate no", "Status", ""].map((h, idx) => (
                      <th
                        key={h || idx}
                        className={`microlabel px-2.5 pb-2 pt-3 ${idx === 5 ? "text-right" : "text-left"}`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.id} className="border-b border-paper-200 last:border-0 hover:bg-paper-100">
                      <td className="px-2.5 py-2.5">
                        <a
                          href={`/app/people/learners/${r.learner_id}`}
                          className="font-semibold text-ink-950 hover:text-pine-700 hover:underline"
                        >
                          {r.learner}
                        </a>
                        <p className="font-mono text-[11px] text-muted">{r.admission_no}</p>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <p className="text-ink-900">{r.exam_name}</p>
                        <p className="text-[11.5px] text-muted">
                          {r.curriculum.toUpperCase()} · {r.exam_year}
                        </p>
                      </td>
                      <td className="px-2.5 py-2.5 text-muted">{r.class_name ?? "—"}</td>
                      <td className="px-2.5 py-2.5">
                        {r.candidate_no ? (
                          <span className="font-mono text-[12.5px] text-ink-950">{r.candidate_no}</span>
                        ) : (
                          <span className="text-ink-400">Not assigned</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2.5">
                        <StatusPill tone={STATUS_TONES[r.status] ?? "neutral"}>{r.status}</StatusPill>
                      </td>
                      <td className="px-2.5 py-2.5 text-right">
                        <span className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="min-h-[32px] whitespace-nowrap"
                            disabled={pending}
                            onClick={() => {
                              setEditing(r);
                              setEditCandNo(r.candidate_no ?? "");
                              setEditStatus(r.status);
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="min-h-[32px] whitespace-nowrap text-danger"
                            disabled={pending}
                            onClick={() => remove(r.id)}
                          >
                            <Trash2 size={12} />
                          </Button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-s5 py-3">
              <TablePaginationBar
                total={filtered.length}
                page={safePage}
                pageSize={pageSize}
                noun="entries"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(0);
                }}
              />
            </div>
          </>
        )}
      </div>

      {/* Register dialog */}
      {openRegister ? (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-ink-950/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Register a candidate"
        >
          <div className="w-full max-w-lg rounded-[16px] border border-paper-200 bg-surface p-5 shadow-2">
            <p className="microlabel">Candidate registration</p>
            <p className="font-display text-lg font-bold text-ink-950">Register a candidate</p>
            <p className="text-[12px] text-muted">One exam entry per learner, exam and year. Re-saving updates the candidate number and status.</p>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1">
                <span className="microlabel">Learner *</span>
                <FilteredLearnerSelect
                  learners={data.learners.map((l) => ({ id: l.id, name: l.label, class: (l as { class_name?: string | null }).class_name ?? null }))}
                  value={regLearner}
                  onChange={setRegLearner}
                  placeholder="Select learner…"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1">
                  <span className="microlabel">Curriculum *</span>
                  <select
                    value={regCurriculum}
                    onChange={(e) => {
                      setRegCurriculum(e.target.value);
                      setRegExam(EXAMS_BY_CURRICULUM[e.target.value]?.[0] ?? "");
                    }}
                    className={INPUT_CLS}
                  >
                    {CURRICULA.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1">
                  <span className="microlabel">Exam *</span>
                  <select value={regExam} onChange={(e) => setRegExam(e.target.value)} className={INPUT_CLS}>
                    {(EXAMS_BY_CURRICULUM[regCurriculum] ?? []).map((e) => (
                      <option key={e} value={e}>
                        {e}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1">
                  <span className="microlabel">Year *</span>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    value={regYear}
                    onChange={(e) => setRegYear(e.target.value)}
                    className={INPUT_CLS}
                  />
                </label>
                <label className="grid gap-1">
                  <span className="microlabel">Candidate no</span>
                  <input
                    value={regCandNo}
                    onChange={(e) => setRegCandNo(e.target.value)}
                    placeholder="e.g. 42501201001"
                    className={`${INPUT_CLS} font-mono`}
                  />
                </label>
                <label className="grid gap-1">
                  <span className="microlabel">Status</span>
                  <select value={regStatus} onChange={(e) => setRegStatus(e.target.value)} className={INPUT_CLS}>
                    <option value="planned">planned</option>
                    <option value="registered">registered</option>
                    <option value="entered">entered</option>
                    <option value="withdrawn">withdrawn</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" size="sm" className="min-h-[36px]" onClick={() => setOpenRegister(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" className="min-h-[36px]" disabled={pending} onClick={register}>
                {pending ? "Registering…" : "Register"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {editing ? (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-ink-950/40 p-4" role="dialog" aria-modal>
          <div className="w-full max-w-md rounded-[16px] border border-paper-200 bg-surface p-5 shadow-2">
            <p className="microlabel">Candidate entry</p>
            <p className="font-display text-lg font-bold text-ink-950">{editing.learner}</p>
            <p className="text-[12px] text-muted">
              {editing.exam_name} · {editing.curriculum.toUpperCase()} {editing.exam_year}
            </p>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1">
                <span className="microlabel">Candidate number</span>
                <input
                  value={editCandNo}
                  onChange={(e) => setEditCandNo(e.target.value)}
                  placeholder="e.g. 42501201001"
                  className={`${INPUT_CLS} font-mono`}
                />
              </label>
              <label className="grid gap-1">
                <span className="microlabel">Status</span>
                <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className={INPUT_CLS}>
                  <option value="planned">planned</option>
                  <option value="registered">registered</option>
                  <option value="entered">entered</option>
                  <option value="withdrawn">withdrawn</option>
                </select>
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" size="sm" className="min-h-[36px]" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" className="min-h-[36px]" disabled={pending} onClick={saveCandidateEdit}>
                {pending ? "Saving…" : "Save entry"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
