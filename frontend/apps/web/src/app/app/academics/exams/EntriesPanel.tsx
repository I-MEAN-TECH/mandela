"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, IdCard, Search, Trash2, UserPlus, UsersRound } from "lucide-react";
import { Button, Card, CardHead, EmptyState, KpiCard, Meter, StatusPill } from "@mandela/ui";
import { FilteredLearnerSelect } from "@/components/FilteredLearnerSelect";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import {
  deleteExamEntryAction,
  upsertExamEntryAction,
  upsertLearnerAction,
  type ExamEntriesData,
  type KemisReadinessData,
} from "@/lib/api";

export interface EntriesBundle {
  kemis: KemisReadinessData | null;
  entries: ExamEntriesData | null;
}

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";
const SELECT_CLS =
  "h-10 rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950 outline-none focus:border-ink-950";
const LABEL_CLS = "text-[12px] font-semibold text-ink-700";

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

function pct(part: number, total: number) {
  return total === 0 ? 100 : Math.round((part / total) * 100);
}

/**
 * Exam entries — the identity work behind a national exam. Two jobs live
 * here: make every active learner exam-ready (UPI, birth certificate entry
 * number, guardian), and keep the per-curriculum candidate register. Both
 * filter by class and stream, because a school works in classes, not one
 * undifferentiated roll.
 */
export function EntriesPanel({ bundle, canManage }: { bundle: EntriesBundle; canManage: boolean }) {
  if (!bundle.kemis && !bundle.entries) {
    return (
      <EmptyState
        title="Exam entries unavailable"
        body="The school database did not respond. Reload the page to try again."
      />
    );
  }
  return (
    <div className="grid min-w-0 gap-3.5">
      {bundle.kemis ? <KemisPanel data={bundle.kemis} /> : null}
      {bundle.entries ? <CandidatesPanel data={bundle.entries} canManage={canManage} /> : null}
    </div>
  );
}

function KemisPanel({ data }: { data: KemisReadinessData }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("");
  const [stream, setStream] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const L = data.learners;
  const S = data.staff;

  const classes = useMemo(
    () => [...new Set(data.missing_learners.map((l) => l.class).filter((n): n is string => !!n))].sort(),
    [data.missing_learners],
  );
  const streams = useMemo(
    () => [...new Set(data.missing_learners.map((l) => l.stream).filter((s): s is string => !!s))].sort(),
    [data.missing_learners],
  );

  const needle = q.trim().toLowerCase();
  const filtered = data.missing_learners.filter(
    (l) =>
      (!cls || l.class === cls) &&
      (!stream || l.stream === stream) &&
      (!needle ||
        `${l.name} ${l.admission_no} ${l.class ?? ""} ${l.stream ?? ""} ${l.missing.join(" ")}`
          .toLowerCase()
          .includes(needle)),
  );
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const shown = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function exportCsv() {
    const esc = (v: string | null) => `"${(v ?? "").replaceAll('"', '""')}"`;
    const head = "Admission No,UPI,First Name,Last Name,Gender,Date of Birth,Birth Cert Entry No,Class,Stream";
    const lines = filtered.map((r) => {
      const [first = "", ...rest] = r.name.split(" ");
      return [
        esc(r.admission_no),
        esc(r.upi),
        esc(first),
        esc(rest.join(" ")),
        esc(r.gender),
        esc(r.date_of_birth?.slice(0, 10) ?? ""),
        esc(r.birth_cert_no),
        esc(r.class),
        esc(r.stream),
      ].join(",");
    });
    const csv = `\uFEFF${[head, ...lines].join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `kemis-entries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "KEMIS CSV exported", body: `${filtered.length} learner row(s).` });
  }

  return (
    <div className="grid min-w-0 gap-3.5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          ink
          label="UPI assigned"
          value={`${pct(L.with_upi, L.total)}%`}
          note={`${L.with_upi} of ${L.total} learners`}
          tone={L.with_upi >= L.total ? "ok" : "warn"}
          icon={<IdCard size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Birth cert entry no"
          value={`${pct(L.with_birth_cert, L.total)}%`}
          note="Required on every exam entry"
          tone={L.with_birth_cert >= L.total ? "ok" : "warn"}
          icon={<UserPlus size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Guardian on file"
          value={`${pct(L.with_guardian, L.total)}%`}
          note="Contact for results day"
          tone={L.with_guardian >= L.total ? "ok" : "warn"}
          icon={<UsersRound size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Staff National ID"
          value={`${pct(S.with_national_id, S.total)}%`}
          note={`${S.with_national_id} of ${S.total} staff`}
          tone={S.with_national_id >= S.total ? "ok" : "warn"}
          icon={<IdCard size={18} strokeWidth={1.9} />}
        />
      </div>

      <Card className="min-w-0">
        <CardHead
          title="Learners missing exam data"
          sub="No UPI means no national exam entry and no licence renewal. Fix a learner here."
          action={
            <Button variant="secondary" size="sm" className="min-h-[34px]" disabled={filtered.length === 0} onClick={exportCsv}>
              <Download size={13} className="mr-1.5" aria-hidden />
              Export KEMIS CSV
            </Button>
          }
        />

        <div className="grid gap-2.5 border-b border-paper-200 pb-3 sm:grid-cols-2 lg:grid-cols-4">
          <MeterBlock label="UPI" done={L.with_upi} total={L.total} />
          <MeterBlock label="Birth certificate" done={L.with_birth_cert} total={L.total} />
          <MeterBlock label="Guardian" done={L.with_guardian} total={L.total} />
          <MeterBlock label="Date of birth" done={L.with_dob} total={L.total} />
        </div>

        <div className="my-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(0); }}
              placeholder="Search learner or missing field…"
              aria-label="Search learners missing exam data"
              className="h-10 w-full rounded-[10px] border border-border bg-surface pl-9 pr-3 text-[13px] text-ink-950 outline-none focus:border-ink-950"
            />
          </div>
          <select value={cls} onChange={(e) => { setCls(e.target.value); setPage(0); }} aria-label="Filter by class" className={SELECT_CLS}>
            <option value="">All classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          {streams.length > 0 ? (
            <select value={stream} onChange={(e) => { setStream(e.target.value); setPage(0); }} aria-label="Filter by stream" className={SELECT_CLS}>
              <option value="">All streams</option>
              {streams.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          ) : null}
          <span className="numeral text-[11.5px] text-muted">{filtered.length} of {data.missing_learners.length}</span>
        </div>

        {data.missing_learners.length === 0 ? (
          <p className="rounded-[10px] border border-ok/30 bg-ok/15 px-3 py-2.5 text-[12.5px] font-semibold text-ok">
            Every active learner is exam-ready.
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-5 text-center text-[13px] text-muted">No learner matches those filters.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-border">
                    {["Learner", "Class", "Missing", ""].map((h, i) => (
                      <th key={h || i} className={`py-2 pr-3 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted ${i === 3 ? "text-right" : ""}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((l) => (
                    <tr key={l.id} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-ink-950">{l.name}</p>
                        <p className="font-mono text-[10.5px] text-muted">{l.admission_no}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-ink-700">
                        {l.class ?? "—"}
                        {l.stream ? <span className="ml-1.5 rounded-full bg-paper-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted">{l.stream}</span> : null}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="flex flex-wrap gap-1">
                          {l.missing.map((m) => (
                            <span key={m} className="rounded-full bg-warn-bg px-2 py-0.5 text-[10.5px] font-semibold text-warn">{m}</span>
                          ))}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <FixLearnerButton learner={l} onDone={() => router.refresh()} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pt-3">
              <TablePaginationBar
                total={filtered.length}
                page={safePage}
                pageSize={pageSize}
                noun="learners"
                onPageChange={setPage}
                onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
              />
            </div>
          </>
        )}
      </Card>

      <Card className="min-w-0">
        <CardHead
          title="Staff missing register fields"
          sub="TSC requires registered teachers. The National ID and TSC number protect the school licence."
          action={<StatusPill tone={data.missing_staff.length === 0 ? "ok" : "warn"}>{data.missing_staff.length} staff</StatusPill>}
        />
        {data.missing_staff.length === 0 ? (
          <p className="rounded-[10px] border border-ok/30 bg-ok/15 px-3 py-2.5 text-[12.5px] font-semibold text-ok">
            Staff register complete.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {data.missing_staff.map((s) => (
              <div key={s.id} className="rounded-[10px] border border-border bg-paper-50 p-3">
                <p className="text-[13px] font-semibold text-ink-950">
                  {s.name}
                  <span className="ml-2 text-[10.5px] font-normal uppercase tracking-wide text-muted">{s.role}</span>
                </p>
                <span className="mt-1.5 flex flex-wrap gap-1">
                  {s.missing.map((m) => (
                    <span key={m} className="rounded-full bg-warn-bg px-2 py-0.5 text-[10.5px] font-semibold text-warn">{m}</span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function MeterBlock({ label, done, total }: { label: string; done: number; total: number }) {
  const p = pct(done, total);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-semibold text-ink-950">{label}</span>
        <span className="numeral text-[11.5px] text-muted">{done}/{total}</span>
      </div>
      <div className="mt-1.5">
        <Meter value={p} ok={p >= 95} />
      </div>
    </div>
  );
}

function FixLearnerButton({
  learner,
  onDone,
}: {
  learner: KemisReadinessData["missing_learners"][number];
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [upi, setUpi] = useState(learner.upi ?? "");
  const [birthCertNo, setBirthCertNo] = useState(learner.birth_cert_no ?? "");

  const needsName = learner.missing.some((m) => /name/i.test(m));
  const [first = "", ...rest] = learner.name.split(" ");
  const [firstName, setFirstName] = useState(needsName ? first : "");
  const [lastName, setLastName] = useState(needsName ? rest.join(" ") : "");

  function save() {
    setErr(null);
    if (!upi.trim() && !birthCertNo.trim() && !needsName) {
      setErr("Type the UPI or the birth-cert entry number.");
      return;
    }
    start(async () => {
      const r = await upsertLearnerAction({
        id: learner.id,
        firstName: firstName.trim() || first,
        lastName: lastName.trim() || rest.join(" ") || first,
        upi: upi.trim() || null,
        birthCertNo: birthCertNo.trim() || null,
      });
      if (!r.ok) {
        setErr(r.error ?? "Could not save.");
        return;
      }
      notifyToast({ tone: "ok", title: "Exam data saved", body: `${learner.name} updated on the audit trail.` });
      setOpen(false);
      onDone();
    });
  }

  if (!open) {
    return (
      <Button size="sm" variant="secondary" className="min-h-[32px]" onClick={() => setOpen(true)}>
        Fix
      </Button>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-4 text-left" role="dialog" aria-modal="true" aria-label={`Fix exam data for ${learner.name}`}>
      <div className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5 shadow-2">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Exam data</p>
        <p className="font-display text-xl font-bold text-ink-950">{learner.name}</p>
        <p className="text-[12px] text-muted">{learner.admission_no} · {learner.class ?? "no class"}{learner.stream ? ` · ${learner.stream}` : ""}</p>
        <div className="mt-4 grid gap-3">
          {needsName ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1">
                <span className={LABEL_CLS}>First name *</span>
                <input value={firstName} onChange={(e) => setFirstName(e.target.value)} className={INPUT_CLS} />
              </label>
              <label className="grid gap-1">
                <span className={LABEL_CLS}>Last name *</span>
                <input value={lastName} onChange={(e) => setLastName(e.target.value)} className={INPUT_CLS} />
              </label>
            </div>
          ) : null}
          <label className="grid gap-1">
            <span className={LABEL_CLS}>UPI</span>
            <input value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="e.g. 2024A0012345" className={`${INPUT_CLS} font-mono`} />
          </label>
          <label className="grid gap-1">
            <span className={LABEL_CLS}>Birth certificate entry no</span>
            <input value={birthCertNo} onChange={(e) => setBirthCertNo(e.target.value)} placeholder="Entry number, not the serial" className={`${INPUT_CLS} font-mono`} />
          </label>
          {err ? <p className="text-[12.5px] font-semibold text-danger" role="alert">{err}</p> : null}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" size="sm" className="min-h-[36px]" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="primary" size="sm" className="min-h-[36px]" disabled={pending} onClick={save}>
            {pending ? "Saving…" : "Save exam data"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function CandidatesPanel({ data, canManage }: { data: ExamEntriesData; canManage: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("");
  const [stream, setStream] = useState("");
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
  const [regClass, setRegClass] = useState("");
  const [regLearner, setRegLearner] = useState("");
  const [regCurriculum, setRegCurriculum] = useState("cbc");
  const [regExam, setRegExam] = useState("KPSEA");
  const [regYear, setRegYear] = useState(String(new Date().getFullYear() + 1));
  const [regCandNo, setRegCandNo] = useState("");
  const [regStatus, setRegStatus] = useState("planned");
  const [regErr, setRegErr] = useState<string | null>(null);

  const classes = useMemo(
    () => [...new Set(data.rows.map((r) => r.class_name).filter((n): n is string => !!n))].sort(),
    [data.rows],
  );
  const streams = useMemo(
    () => [...new Set(data.rows.map((r) => r.stream).filter((s): s is string => !!s))].sort(),
    [data.rows],
  );
  const curriculaOnFile = useMemo(() => [...new Set(data.rows.map((r) => r.curriculum))], [data.rows]);
  const examsOnFile = useMemo(() => [...new Set(data.rows.map((r) => r.exam_name))], [data.rows]);
  const yearsOnFile = useMemo(
    () => [...new Set(data.rows.map((r) => r.exam_year))].sort((a, b) => b - a),
    [data.rows],
  );

  // Picker pools — a class picker first, then the learner list inside it.
  const pickerClasses = useMemo(() => {
    const names = [...new Set(data.learners.map((l) => l.class_name).filter((n): n is string => !!n))].sort();
    return names;
  }, [data.learners]);
  const learnersInRegClass = data.learners.filter((l) => l.class_name === regClass);

  const needle = q.trim().toLowerCase();
  const filtered = data.rows.filter((r) => {
    if (statusFilter && r.status !== statusFilter) return false;
    if (curriculumFilter && r.curriculum !== curriculumFilter) return false;
    if (examFilter && r.exam_name !== examFilter) return false;
    if (yearFilter && String(r.exam_year) !== yearFilter) return false;
    if (cls && r.class_name !== cls) return false;
    if (stream && r.stream !== stream) return false;
    if (needle) {
      const hay = `${r.learner} ${r.admission_no} ${r.class_name ?? ""} ${r.stream ?? ""} ${r.exam_name} ${r.curriculum} ${r.candidate_no ?? ""}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const shown = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function openRegisterDialog() {
    setRegErr(null);
    setRegLearner("");
    setRegClass("");
    setOpenRegister(true);
  }

  function register() {
    setRegErr(null);
    if (!regClass) return setRegErr("Choose the learner's class first.");
    if (!regLearner) return setRegErr("Choose the learner.");
    if (!regCurriculum || !regExam || !regYear) return setRegErr("Curriculum, exam and year are required.");
    start(async () => {
      const r = await upsertExamEntryAction({
        learnerId: regLearner,
        curriculum: regCurriculum,
        examName: regExam,
        examYear: Number(regYear),
        candidateNo: regCandNo.trim() || undefined,
        status: regStatus,
      });
      if (!r.ok) {
        setRegErr(r.error ?? "Registration failed");
        return;
      }
      notifyToast({ tone: "ok", title: "Candidate registered", body: `${regExam} ${regYear} entry saved.` });
      setOpenRegister(false);
      router.refresh();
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
      if (!r.ok) {
        notifyToast({ tone: "danger", title: "Update failed", body: r.error ?? "Failed" });
        return;
      }
      notifyToast({ tone: "ok", title: "Candidate entry updated", body: `${editing.learner} · ${editing.exam_name}` });
      setEditing(null);
      router.refresh();
    });
  }

  function remove(id: string) {
    if (!window.confirm("Remove this candidate entry?")) return;
    start(async () => {
      const r = await deleteExamEntryAction(id);
      if (!r.ok) {
        notifyToast({ tone: "danger", title: "Remove failed", body: r.error ?? "Failed" });
        return;
      }
      notifyToast({ tone: "ok", title: "Entry removed" });
      router.refresh();
    });
  }

  function exportCsv() {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const head = ["Admission No", "Learner", "Class", "Stream", "Curriculum", "Exam", "Year", "Candidate No", "Status"];
    const body = filtered.map((r) => [
      r.admission_no, r.learner, r.class_name ?? "", r.stream ?? "", r.curriculum,
      r.exam_name, String(r.exam_year), r.candidate_no ?? "", r.status,
    ]);
    const csv = `\uFEFF${[head, ...body].map((row) => row.map(esc).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `exam-candidates-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "Candidates CSV exported", body: `${filtered.length} row(s).` });
  }

  return (
    <Card className="min-w-0">
      <CardHead
        title="Candidate register"
        sub="One entry per learner, exam and year — candidate numbers and status per curriculum."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" className="min-h-[34px]" disabled={filtered.length === 0} onClick={exportCsv}>
              <Download size={13} className="mr-1.5" aria-hidden />
              Export CSV
            </Button>
            {canManage ? (
              <Button variant="primary" size="sm" className="min-h-[34px]" onClick={openRegisterDialog}>
                <UserPlus size={13} className="mr-1.5" aria-hidden />
                Register candidate
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-1.5">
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
            onClick={() => { setStatusFilter(chip.key); setPage(0); }}
            className={`min-h-[32px] rounded-full border px-3 text-[12px] font-semibold transition-colors ${
              statusFilter === chip.key ? "border-ink-950 bg-ink-950 text-white" : "border-border bg-surface text-ink-700 hover:bg-paper-100"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[170px] flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(0); }}
            placeholder="Search learner, candidate no…"
            aria-label="Search candidate entries"
            className="h-10 w-full rounded-[10px] border border-border bg-surface pl-9 pr-3 text-[13px] text-ink-950 outline-none focus:border-ink-950"
          />
        </div>
        <select value={cls} onChange={(e) => { setCls(e.target.value); setPage(0); }} aria-label="Filter by class" className={SELECT_CLS}>
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        {streams.length > 0 ? (
          <select value={stream} onChange={(e) => { setStream(e.target.value); setPage(0); }} aria-label="Filter by stream" className={SELECT_CLS}>
            <option value="">All streams</option>
            {streams.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        ) : null}
        <select value={curriculumFilter} onChange={(e) => { setCurriculumFilter(e.target.value); setPage(0); }} aria-label="Filter by curriculum" className={SELECT_CLS}>
          <option value="">All curricula</option>
          {curriculaOnFile.map((c) => (
            <option key={c} value={c}>{c.toUpperCase()}</option>
          ))}
        </select>
        <select value={examFilter} onChange={(e) => { setExamFilter(e.target.value); setPage(0); }} aria-label="Filter by exam" className={SELECT_CLS}>
          <option value="">All exams</option>
          {examsOnFile.map((e) => (
            <option key={e} value={e}>{e}</option>
          ))}
        </select>
        <select value={yearFilter} onChange={(e) => { setYearFilter(e.target.value); setPage(0); }} aria-label="Filter by year" className={SELECT_CLS}>
          <option value="">All years</option>
          {yearsOnFile.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <span className="numeral text-[11.5px] text-muted">{filtered.length} of {data.rows.length}</span>
      </div>

      {data.rows.length === 0 ? (
        <EmptyState title="No entries yet" body="Register the first candidate with the button above." />
      ) : filtered.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-muted">No candidate entry matches those filters.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-border">
                  {["Learner", "Exam", "Class", "Candidate no", "Status", ""].map((h, i) => (
                    <th key={h || i} className={`py-2 pr-3 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted ${i === 5 ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                    <td className="py-2.5 pr-3">
                      <a href={`/app/people/learners/${r.learner_id}`} className="font-semibold text-ink-950 hover:underline">
                        {r.learner}
                      </a>
                      <p className="font-mono text-[10.5px] text-muted">{r.admission_no}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="text-ink-950">{r.exam_name}</p>
                      <p className="text-[11px] text-muted">{r.curriculum.toUpperCase()} · {r.exam_year}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-[12.5px] text-ink-700">
                      {r.class_name ?? "—"}
                      {r.stream ? <span className="ml-1.5 rounded-full bg-paper-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted">{r.stream}</span> : null}
                    </td>
                    <td className="py-2.5 pr-3">
                      {r.candidate_no ? (
                        <span className="font-mono text-[12.5px] text-ink-950">{r.candidate_no}</span>
                      ) : (
                        <span className="text-muted">Not assigned</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusPill tone={STATUS_TONES[r.status] ?? "neutral"}>{r.status}</StatusPill>
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="min-h-[32px]"
                          disabled={pending}
                          onClick={() => { setEditing(r); setEditCandNo(r.candidate_no ?? ""); setEditStatus(r.status); }}
                        >
                          Edit
                        </Button>
                        {canManage ? (
                          <button
                            type="button"
                            aria-label={`Remove entry for ${r.learner}`}
                            disabled={pending}
                            onClick={() => remove(r.id)}
                            className="grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:bg-paper-100 hover:text-danger disabled:opacity-40"
                          >
                            <Trash2 size={13} aria-hidden />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pt-3">
            <TablePaginationBar
              total={filtered.length}
              page={safePage}
              pageSize={pageSize}
              noun="entries"
              onPageChange={setPage}
              onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
            />
          </div>
        </>
      )}

      {openRegister ? (
        <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-4" role="dialog" aria-modal="true" aria-label="Register a candidate">
          <div className="w-full max-w-lg rounded-[var(--radius)] border border-border bg-surface p-5 shadow-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Candidate registration</p>
            <p className="font-display text-xl font-bold text-ink-950">Register a candidate</p>
            <p className="text-[12px] text-muted">One entry per learner, exam and year. Re-saving updates the candidate number and status.</p>

            <div className="mt-4 grid gap-3">
              <label className="grid gap-1">
                <span className={LABEL_CLS}>Class *</span>
                <select value={regClass} onChange={(e) => { setRegClass(e.target.value); setRegLearner(""); }} className={INPUT_CLS}>
                  <option value="">Choose the learner&apos;s class…</option>
                  {pickerClasses.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              {regClass ? (
                <div className="grid gap-1">
                  <span className={LABEL_CLS}>Learner *</span>
                  <FilteredLearnerSelect
                    learners={learnersInRegClass.map((l) => ({ id: l.id, name: l.label, class: l.class_name, stream: l.stream }))}
                    value={regLearner}
                    onChange={setRegLearner}
                    lockedClass={regClass}
                    placeholder="Choose a learner…"
                  />
                </div>
              ) : (
                <p className="rounded-[10px] border border-border bg-paper-50 px-3 py-2.5 text-[12px] text-muted">
                  Pick the class first. The learner list then shows only that class.
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1">
                  <span className={LABEL_CLS}>Curriculum *</span>
                  <select
                    value={regCurriculum}
                    onChange={(e) => { setRegCurriculum(e.target.value); setRegExam(EXAMS_BY_CURRICULUM[e.target.value]?.[0] ?? ""); }}
                    className={INPUT_CLS}
                  >
                    {CURRICULA.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1">
                  <span className={LABEL_CLS}>Exam *</span>
                  <select value={regExam} onChange={(e) => setRegExam(e.target.value)} className={INPUT_CLS}>
                    {(EXAMS_BY_CURRICULUM[regCurriculum] ?? []).map((e) => (
                      <option key={e} value={e}>{e}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1">
                  <span className={LABEL_CLS}>Year *</span>
                  <input type="number" min={2020} max={2100} value={regYear} onChange={(e) => setRegYear(e.target.value)} className={INPUT_CLS} />
                </label>
                <label className="grid gap-1">
                  <span className={LABEL_CLS}>Candidate no</span>
                  <input value={regCandNo} onChange={(e) => setRegCandNo(e.target.value)} placeholder="42501201001" className={`${INPUT_CLS} font-mono`} />
                </label>
                <label className="grid gap-1">
                  <span className={LABEL_CLS}>Status</span>
                  <select value={regStatus} onChange={(e) => setRegStatus(e.target.value)} className={INPUT_CLS}>
                    <option value="planned">planned</option>
                    <option value="registered">registered</option>
                    <option value="entered">entered</option>
                    <option value="withdrawn">withdrawn</option>
                  </select>
                </label>
              </div>
              {regErr ? <p className="text-[12.5px] font-semibold text-danger" role="alert">{regErr}</p> : null}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" size="sm" className="min-h-[36px]" onClick={() => setOpenRegister(false)}>Cancel</Button>
              <Button variant="primary" size="sm" className="min-h-[36px]" disabled={pending} onClick={register}>
                {pending ? "Registering…" : "Register"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {editing ? (
        <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-4" role="dialog" aria-modal="true" aria-label={`Edit entry for ${editing.learner}`}>
          <div className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5 shadow-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Candidate entry</p>
            <p className="font-display text-xl font-bold text-ink-950">{editing.learner}</p>
            <p className="text-[12px] text-muted">{editing.exam_name} · {editing.curriculum.toUpperCase()} {editing.exam_year}</p>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1">
                <span className={LABEL_CLS}>Candidate number</span>
                <input value={editCandNo} onChange={(e) => setEditCandNo(e.target.value)} placeholder="42501201001" className={`${INPUT_CLS} font-mono`} />
              </label>
              <label className="grid gap-1">
                <span className={LABEL_CLS}>Status</span>
                <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className={INPUT_CLS}>
                  <option value="planned">planned</option>
                  <option value="registered">registered</option>
                  <option value="entered">entered</option>
                  <option value="withdrawn">withdrawn</option>
                </select>
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" size="sm" className="min-h-[36px]" onClick={() => setEditing(null)}>Cancel</Button>
              <Button variant="primary" size="sm" className="min-h-[36px]" disabled={pending} onClick={saveCandidateEdit}>
                {pending ? "Saving…" : "Save entry"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
