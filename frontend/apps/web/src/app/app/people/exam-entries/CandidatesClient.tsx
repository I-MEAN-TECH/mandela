"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Search } from "lucide-react";
import { Button, Card, CardHead, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { upsertExamEntryAction, type ExamEntriesData } from "@/lib/api";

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
  "h-10 rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function CandidatesPanel({ data }: { data: ExamEntriesData }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [editing, setEditing] = useState<ExamEntriesData["rows"][number] | null>(null);
  const [editCandNo, setEditCandNo] = useState("");
  const [editStatus, setEditStatus] = useState("planned");

  const curriculaOnFile = useMemo(() => [...new Set(data.rows.map((r) => r.curriculum))], [data.rows]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.rows.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (term) {
        const hay = `${r.learner} ${r.admission_no} ${r.exam_name} ${r.curriculum} ${r.candidate_no ?? ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [data.rows, q, statusFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function register(fd: FormData) {
    const learnerId = String(fd.get("learnerId") ?? "");
    const curriculum = String(fd.get("curriculum") ?? "");
    const examName = String(fd.get("examName") ?? "");
    const examYear = Number(fd.get("examYear"));
    if (!learnerId || !curriculum || !examName || !Number.isFinite(examYear)) {
      notifyToast({ tone: "danger", title: "Missing fields", body: "Learner, curriculum, exam and year are required." });
      return;
    }
    start(async () => {
      const r = await upsertExamEntryAction({
        learnerId,
        curriculum,
        examName,
        examYear,
        candidateNo: String(fd.get("candidateNo") ?? "") || undefined,
        status: String(fd.get("status") ?? "planned"),
      });
      if (r.ok) {
        notifyToast({ tone: "ok", title: "Candidate registered", body: `${examName} ${examYear} entry saved.` });
        (document.getElementById("candidate-form") as HTMLFormElement | null)?.reset();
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
        notifyToast({
          tone: "ok",
          title: "Candidate entry updated",
          body: `${editing.learner} · ${editing.exam_name} saved.`,
        });
        setEditing(null);
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Update failed", body: r.error ?? "Failed" });
      }
    });
  }

  function exportCsv() {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const head = ["Admission No", "Learner", "Curriculum", "Exam", "Year", "Candidate No", "Status"];
    const body = filtered.map((r) => [
      r.admission_no,
      r.learner,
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
      <Card>
        <CardHead
          title="Candidate numbers"
          sub={`Per-curriculum exam entries with year, candidate number, and status${curriculaOnFile.length ? ` · ${curriculaOnFile.map((c) => c.toUpperCase()).join(" · ")}` : ""}`}
          action={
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
            </div>
          }
        />

        {data.rows.length > 0 ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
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
                placeholder="Search learner or candidate no…"
                aria-label="Search candidate entries"
                className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
              />
            </div>
          </div>
        ) : null}

        {filtered.length === 0 ? (
          <p className="py-4 text-[13px] text-muted">
            {data.rows.length === 0
              ? "No entries yet — register the first candidate below."
              : "No candidate entry matches that filter."}
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border">
                    {["Learner", "Exam", "Candidate no", "Status", ""].map((h, idx) => (
                      <th key={h} className={`microlabel px-2.5 pb-2 pt-1 ${idx === 4 ? "text-right" : "text-left"}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r) => (
                    <tr key={r.id} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                      <td className="px-2.5 py-2.5">
                        <p className="font-semibold text-ink-950">{r.learner}</p>
                        <p className="font-mono text-[11px] text-muted">{r.admission_no}</p>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <p className="text-ink-900">{r.exam_name}</p>
                        <p className="text-[11.5px] text-muted">
                          {r.curriculum.toUpperCase()} · {r.exam_year}
                        </p>
                      </td>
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
                          Edit entry
                        </Button>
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
              noun="entries"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(0);
              }}
            />
          </>
        )}

        <form
          id="candidate-form"
          className="mt-4 grid gap-2.5 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.9fr_1fr_0.6fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            register(new FormData(e.currentTarget));
          }}
        >
          <select name="learnerId" required className={INPUT_CLS}>
            <option value="">Select learner…</option>
            {data.learners.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <select name="curriculum" required defaultValue="cbc" className={INPUT_CLS}>
            {CURRICULA.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
          <select name="examName" required defaultValue="KPSEA" className={INPUT_CLS}>
            {Object.entries(EXAMS_BY_CURRICULUM).flatMap(([k, v]) =>
              v.map((e) => (
                <option key={k + e} value={e} data-curriculum={k}>
                  {e}
                </option>
              )),
            )}
          </select>
          <input
            name="examYear"
            type="number"
            min={2020}
            max={2100}
            defaultValue={new Date().getFullYear() + 1}
            className={INPUT_CLS}
          />
          <Button type="submit" variant="primary" className="min-h-[38px]" disabled={pending}>
            {pending ? "Registering…" : "Register"}
          </Button>
          <input
            name="candidateNo"
            placeholder="Candidate no (optional)"
            className={`${INPUT_CLS} font-mono sm:col-span-2`}
          />
          <select name="status" defaultValue="planned" className={INPUT_CLS}>
            <option value="planned">planned</option>
            <option value="registered">registered</option>
            <option value="entered">entered</option>
            <option value="withdrawn">withdrawn</option>
          </select>
        </form>
      </Card>

      {editing ? (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-ink-950/40 p-4" role="dialog" aria-modal>
          <div className="w-full max-w-md rounded-[16px] border border-border bg-surface p-5 shadow-2">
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
