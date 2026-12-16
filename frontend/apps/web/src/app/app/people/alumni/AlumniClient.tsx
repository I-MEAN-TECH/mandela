"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Download, Pencil, Search, Trash2 } from "lucide-react";
import { Button, Card, CardHead, EmptyState, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { FilteredLearnerSelect } from "@/components/FilteredLearnerSelect";
import { notifyToast } from "@/components/ToastHost";
import { editAlumniAction, deleteAlumniAction } from "@/lib/api";
import type { AlumniRow } from "@/lib/api";

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function AlumniClient({
  learners,
  action,
  canManage = false,
}: {
  learners: { id: string; name: string; class?: string | null; stream?: string | null }[];
  action: (input: {
    learnerId: string;
    graduatedOn: string;
    finalClass?: string | null;
    mentorAvailable?: boolean;
    notes?: string | null;
    email?: string | null;
    phone?: string | null;
    currentInstitution?: string | null;
    occupation?: string | null;
    mentorTopics?: string | null;
    directoryVisible?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  canManage?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [learnerId, setLearnerId] = useState("");
  const [graduatedOn, setGraduatedOn] = useState(new Date().toISOString().slice(0, 10));
  const [finalClass, setFinalClass] = useState("");
  const [mentor, setMentor] = useState(false);
  const [directoryVisible, setDirectoryVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [currentInstitution, setCurrentInstitution] = useState("");
  const [occupation, setOccupation] = useState("");
  const [mentorTopics, setMentorTopics] = useState("");
  const [notes, setNotes] = useState("");

  function submit() {
    if (!learnerId) {
      notifyToast({ tone: "danger", title: "Pick a learner", body: "Select a learner from the active roll first." });
      return;
    }
    start(async () => {
      const r = await action({
        learnerId,
        graduatedOn,
        finalClass: finalClass.trim() || null,
        mentorAvailable: mentor,
        directoryVisible,
        email: email.trim() || null,
        phone: phone.trim() || null,
        currentInstitution: currentInstitution.trim() || null,
        occupation: occupation.trim() || null,
        mentorTopics: mentorTopics.trim() || null,
        notes: notes.trim() || null,
      });
      if (r.ok) {
        notifyToast({ tone: "ok", title: "Learner graduated", body: "Moved to the alumni register." });
        setLearnerId("");
        setFinalClass("");
        setMentor(false);
        setDirectoryVisible(false);
        setEmail("");
        setPhone("");
        setCurrentInstitution("");
        setOccupation("");
        setMentorTopics("");
        setNotes("");
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Could not mark graduated", body: r.error ?? "Failed" });
      }
    });
  }

  return (
    <div className="grid gap-3">
      <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
        Learner
        <FilteredLearnerSelect
          learners={learners.map((l) => ({ id: l.id, name: l.name, class: l.class, stream: l.stream ?? null }))}
          value={learnerId}
          onChange={setLearnerId}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
          Graduated on
          <input type="date" value={graduatedOn} onChange={(e) => setGraduatedOn(e.target.value)} className={INPUT_CLS} />
        </label>
        <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
          Final class
          <input value={finalClass} onChange={(e) => setFinalClass(e.target.value)} placeholder="e.g. Grade 9 Blue" className={INPUT_CLS} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
          Email
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="alumnus@email.com" className={INPUT_CLS} />
        </label>
        <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
          Phone
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+254…" className={INPUT_CLS} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
          Current institution
          <input value={currentInstitution} onChange={(e) => setCurrentInstitution(e.target.value)} placeholder="University / employer" className={INPUT_CLS} />
        </label>
        <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
          Occupation
          <input value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder="Teacher, engineer…" className={INPUT_CLS} />
        </label>
      </div>
      <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
        Mentor topics
        <input value={mentorTopics} onChange={(e) => setMentorTopics(e.target.value)} placeholder="Career talks, STEM, arts…" className={INPUT_CLS} />
      </label>
      <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
        Notes
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={INPUT_CLS} />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-[13px] text-ink-700">
          <input type="checkbox" checked={mentor} onChange={(e) => setMentor(e.target.checked)} className="h-4 w-4 rounded border-border" />
          Available as mentor
        </label>
        <label className="flex items-center gap-2 text-[13px] text-ink-700">
          <input type="checkbox" checked={directoryVisible} onChange={(e) => setDirectoryVisible(e.target.checked)} className="h-4 w-4 rounded border-border" />
          Visible in alumni directory
        </label>
      </div>
      <Button variant="primary" className="min-h-[38px]" onClick={submit} loading={pending}>
        Mark graduated
      </Button>
    </div>
  );
}

export function AlumniRegisterCard({ rows, canManage = false }: { rows: AlumniRow[]; canManage?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [mentorOnly, setMentorOnly] = useState(false);
  const [directoryOnly, setDirectoryOnly] = useState(false);
  const [yearFilter, setYearFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [editing, setEditing] = useState<AlumniRow | null>(null);
  const [editPending, startEdit] = useTransition();

  const years = useMemo(() => Array.from(new Set(rows.map((r) => r.graduated_on.slice(0, 4)))).sort().reverse(), [rows]);
  const classes = useMemo(() => Array.from(new Set(rows.map((r) => r.final_class).filter(Boolean))) as string[], [rows]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (mentorOnly && !r.mentor_available) return false;
      if (directoryOnly && !r.directory_visible) return false;
      if (yearFilter && r.graduated_on.slice(0, 4) !== yearFilter) return false;
      if (classFilter && r.final_class !== classFilter) return false;
      if (term) {
        const hay = `${r.learner} ${r.adm} ${r.final_class ?? ""} ${r.graduated_on} ${r.occupation ?? ""} ${r.current_institution ?? ""}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [rows, q, mentorOnly, directoryOnly, yearFilter, classFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function exportCsv() {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const head = ["Alumnus", "Admission No", "Graduated", "Final Class", "Mentor", "Directory", "Occupation", "Institution", "Email", "Phone", "Topics"];
    const body = filtered.map((r) => [
      r.learner, r.adm, r.graduated_on, r.final_class ?? "", r.mentor_available ? "Available" : "No",
      r.directory_visible ? "Yes" : "No", r.occupation ?? "", r.current_institution ?? "",
      r.email ?? "", r.phone ?? "", r.mentor_topics ?? "",
    ]);
    const csv = `\uFEFF${[head, ...body].map((row) => row.map(esc).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alumni-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "Alumni CSV exported", body: `${filtered.length} alumni row(s) exported.` });
  }

  function doDelete(r: AlumniRow) {
    if (!confirm(`Remove ${r.learner} from the alumni register? The learner returns to the active roll.`)) return;
    deleteAlumniAction({ learnerId: r.learner_id }).then((res) => {
      if (res && "error" in res && res.error) {
        notifyToast({ tone: "danger", title: "Could not remove", body: res.error });
        return;
      }
      notifyToast({ tone: "ok", title: "Alumnus removed", body: "Learner returned to the active roll." });
      router.refresh();
    });
  }

  return (
    <Card className="min-w-0">
      <CardHead
        title="Alumni register"
        sub={`${filtered.length} of ${rows.length} on the register`}
        action={
          <Button type="button" size="sm" variant="secondary" disabled={filtered.length === 0} onClick={exportCsv} className="min-h-[32px] whitespace-nowrap">
            <Download size={13} className="mr-1.5" />
            Export CSV
          </Button>
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No alumni yet" body="Mark a learner graduated and they appear here." />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { val: false, label: `All (${rows.length})` },
                { val: true, label: "Mentors only" },
              ].map((chip) => (
                <button
                  key={String(chip.val)}
                  type="button"
                  onClick={() => { setMentorOnly(chip.val); setPage(0); }}
                  className={`min-h-[32px] rounded-full px-3 text-[12px] font-semibold transition-colors ${mentorOnly === chip.val ? "bg-primary text-white" : "border border-border bg-surface text-ink-600 hover:bg-paper-100"}`}
                >
                  {chip.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => { setDirectoryOnly((v) => !v); setPage(0); }}
                className={`min-h-[32px] rounded-full px-3 text-[12px] font-semibold transition-colors ${directoryOnly ? "bg-primary text-white" : "border border-border bg-surface text-ink-600 hover:bg-paper-100"}`}
              >
                Directory visible
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {years.length > 0 ? (
                <select value={yearFilter} onChange={(e) => { setYearFilter(e.target.value); setPage(0); }} className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950" aria-label="Filter by year">
                  <option value="">All years</option>
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              ) : null}
              {classes.length > 0 ? (
                <select value={classFilter} onChange={(e) => { setClassFilter(e.target.value); setPage(0); }} className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950" aria-label="Filter by class">
                  <option value="">All classes</option>
                  {classes.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              ) : null}
              <div className="relative w-full sm:w-56">
                <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => { setQ(e.target.value); setPage(0); }}
                  placeholder="Search alumnus, adm, year…"
                  aria-label="Search alumni"
                  className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                />
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <p className="py-5 text-center text-[13px] text-muted">No alumnus matches that filter.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-border">
                      {["Alumnus", "Adm no", "Graduated", "Final class", "Mentor", "Directory", "Occupation"].map((h) => (
                        <th key={h} className="microlabel px-2.5 pb-2 pt-1 text-left">{h}</th>
                      ))}
                      {canManage ? <th className="microlabel px-2.5 pb-2 pt-1 text-right">Actions</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r, i) => (
                      <tr key={`${r.adm}-${r.graduated_on}-${i}`} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                        <td className="px-2.5 py-2.5">
                          <Link href={`/app/people/learners/${r.learner_id}`} className="font-semibold text-ok underline-offset-4 hover:underline">{r.learner}</Link>
                          {r.current_institution ? <p className="text-[11px] text-muted">{r.current_institution}</p> : null}
                        </td>
                        <td className="px-2.5 py-2.5 font-mono text-[12px] text-muted">{r.adm}</td>
                        <td className="px-2.5 py-2.5 text-ink-700">{r.graduated_on}</td>
                        <td className="px-2.5 py-2.5 text-ink-700">{r.final_class ?? "—"}</td>
                        <td className="px-2.5 py-2.5">
                          <StatusPill tone={r.mentor_available ? "ok" : "neutral"}>{r.mentor_available ? "Available" : "—"}</StatusPill>
                          {r.mentor_topics ? <p className="mt-0.5 text-[10.5px] text-muted">{r.mentor_topics}</p> : null}
                        </td>
                        <td className="px-2.5 py-2.5">
                          <StatusPill tone={r.directory_visible ? "ok" : "neutral"}>{r.directory_visible ? "Visible" : "Hidden"}</StatusPill>
                        </td>
                        <td className="px-2.5 py-2.5 text-ink-700">{r.occupation ?? "—"}</td>
                        {canManage ? (
                          <td className="px-2.5 py-2.5 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button type="button" aria-label="Edit alumnus" onClick={() => setEditing(r)} className="rounded-full p-1 text-muted hover:bg-paper-100 hover:text-ink-950">
                                <Pencil size={13} />
                              </button>
                              <button type="button" aria-label="Remove alumnus" onClick={() => doDelete(r)} className="rounded-full p-1 text-muted hover:bg-paper-100 hover:text-danger">
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <TablePaginationBar
                total={filtered.length}
                page={safePage}
                pageSize={pageSize}
                noun="alumni"
                onPageChange={setPage}
                onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
              />
            </>
          )}
        </>
      )}

      {editing ? (
        <EditAlumniDialog
          row={editing}
          pending={editPending}
          onClose={() => setEditing(null)}
          onSave={(input) => {
            startEdit(async () => {
              const r = await editAlumniAction(input);
              if (r && "error" in r && r.error) {
                notifyToast({ tone: "danger", title: "Could not save", body: r.error });
                return;
              }
              notifyToast({ tone: "ok", title: "Alumnus updated" });
              setEditing(null);
              router.refresh();
            });
          }}
        />
      ) : null}
    </Card>
  );
}

function EditAlumniDialog({ row, pending, onClose, onSave }: {
  row: AlumniRow;
  pending: boolean;
  onClose: () => void;
  onSave: (input: { learnerId: string; graduatedOn?: string; finalClass?: string | null; mentorAvailable?: boolean; directoryVisible?: boolean; email?: string | null; phone?: string | null; currentInstitution?: string | null; occupation?: string | null; mentorTopics?: string | null; notes?: string | null }) => void;
}) {
  const [graduatedOn, setGraduatedOn] = useState(row.graduated_on);
  const [finalClass, setFinalClass] = useState(row.final_class ?? "");
  const [mentor, setMentor] = useState(row.mentor_available);
  const [directoryVisible, setDirectoryVisible] = useState(row.directory_visible);
  const [email, setEmail] = useState(row.email ?? "");
  const [phone, setPhone] = useState(row.phone ?? "");
  const [currentInstitution, setCurrentInstitution] = useState(row.current_institution ?? "");
  const [occupation, setOccupation] = useState(row.occupation ?? "");
  const [mentorTopics, setMentorTopics] = useState(row.mentor_topics ?? "");
  const [notes, setNotes] = useState(row.notes ?? "");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-[16px] border border-paper-200 bg-surface p-5 shadow-2" onClick={(e) => e.stopPropagation()}>
        <p className="font-display text-lg font-bold text-ink-950">Edit alumnus — {row.learner}</p>
        <div className="mt-4 grid gap-3">
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Graduated on
              <input type="date" value={graduatedOn} onChange={(e) => setGraduatedOn(e.target.value)} className={INPUT_CLS} />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Final class
              <input value={finalClass} onChange={(e) => setFinalClass(e.target.value)} className={INPUT_CLS} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Email
              <input value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLS} />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Phone
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT_CLS} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Current institution
              <input value={currentInstitution} onChange={(e) => setCurrentInstitution(e.target.value)} className={INPUT_CLS} />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
              Occupation
              <input value={occupation} onChange={(e) => setOccupation(e.target.value)} className={INPUT_CLS} />
            </label>
          </div>
          <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
            Mentor topics
            <input value={mentorTopics} onChange={(e) => setMentorTopics(e.target.value)} className={INPUT_CLS} />
          </label>
          <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
            Notes
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={INPUT_CLS} />
          </label>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-[13px] text-ink-700">
              <input type="checkbox" checked={mentor} onChange={(e) => setMentor(e.target.checked)} className="h-4 w-4 rounded border-border" />
              Available as mentor
            </label>
            <label className="flex items-center gap-2 text-[13px] text-ink-700">
              <input type="checkbox" checked={directoryVisible} onChange={(e) => setDirectoryVisible(e.target.checked)} className="h-4 w-4 rounded border-border" />
              Visible in alumni directory
            </label>
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button type="button" variant="primary" loading={pending} onClick={() => onSave({
            learnerId: row.learner_id,
            graduatedOn,
            finalClass: finalClass.trim() || null,
            mentorAvailable: mentor,
            directoryVisible,
            email: email.trim() || null,
            phone: phone.trim() || null,
            currentInstitution: currentInstitution.trim() || null,
            occupation: occupation.trim() || null,
            mentorTopics: mentorTopics.trim() || null,
            notes: notes.trim() || null,
          })}>
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}
