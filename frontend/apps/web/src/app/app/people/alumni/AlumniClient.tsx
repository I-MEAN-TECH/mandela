"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Search } from "lucide-react";
import { Button, Card, CardHead, EmptyState, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import type { AlumniRow } from "@/lib/api";

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function AlumniClient({
  learners,
  action,
}: {
  learners: { id: string; name: string }[];
  action: (input: {
    learnerId: string;
    graduatedOn: string;
    finalClass?: string | null;
    mentorAvailable?: boolean;
    notes?: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [learnerId, setLearnerId] = useState("");
  const [graduatedOn, setGraduatedOn] = useState(new Date().toISOString().slice(0, 10));
  const [finalClass, setFinalClass] = useState("");
  const [mentor, setMentor] = useState(false);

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
      });
      if (r.ok) {
        notifyToast({ tone: "ok", title: "Learner graduated", body: "Moved to the alumni register." });
        setLearnerId("");
        setFinalClass("");
        setMentor(false);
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
        <select value={learnerId} onChange={(e) => setLearnerId(e.target.value)} className={INPUT_CLS}>
          <option value="">— pick learner —</option>
          {learners.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
        Graduated on
        <input type="date" value={graduatedOn} onChange={(e) => setGraduatedOn(e.target.value)} className={INPUT_CLS} />
      </label>
      <label className="grid gap-1 text-[12px] font-semibold text-ink-700">
        Final class
        <input
          value={finalClass}
          onChange={(e) => setFinalClass(e.target.value)}
          placeholder="e.g. Grade 9 Blue"
          className={INPUT_CLS}
        />
      </label>
      <label className="flex items-center gap-2 text-[13px] text-ink-700">
        <input
          type="checkbox"
          checked={mentor}
          onChange={(e) => setMentor(e.target.checked)}
          className="h-4 w-4 rounded border-border"
        />
        Available as mentor
      </label>
      <Button variant="primary" className="min-h-[38px]" onClick={submit} loading={pending}>
        Mark graduated
      </Button>
    </div>
  );
}

export function AlumniRegisterCard({ rows }: { rows: AlumniRow[] }) {
  const [q, setQ] = useState("");
  const [mentorOnly, setMentorOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (mentorOnly && !r.mentor_available) return false;
      if (term) {
        const hay = `${r.learner} ${r.adm} ${r.final_class ?? ""} ${r.graduated_on}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [rows, q, mentorOnly]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function exportCsv() {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const head = ["Alumnus", "Admission No", "Graduated", "Final Class", "Mentor"];
    const body = filtered.map((r) => [
      r.learner,
      r.adm,
      r.graduated_on,
      r.final_class ?? "",
      r.mentor_available ? "Available" : "No",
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

  return (
    <Card className="min-w-0">
      <CardHead
        title="Alumni register"
        sub={`${filtered.length} of ${rows.length} on the register`}
        action={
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
                  onClick={() => {
                    setMentorOnly(chip.val);
                    setPage(0);
                  }}
                  className={`min-h-[32px] rounded-full px-3 text-[12px] font-semibold transition-colors ${
                    mentorOnly === chip.val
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
                placeholder="Search alumnus, adm, year…"
                aria-label="Search alumni"
                className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
              />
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
                      {["Alumnus", "Adm no", "Graduated", "Final class", "Mentor"].map((h) => (
                        <th key={h} className="microlabel px-2.5 pb-2 pt-1 text-left">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r, i) => (
                      <tr key={`${r.adm}-${r.graduated_on}-${i}`} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                        <td className="px-2.5 py-2.5 font-semibold text-ink-950">{r.learner}</td>
                        <td className="px-2.5 py-2.5 font-mono text-[12px] text-muted">{r.adm}</td>
                        <td className="px-2.5 py-2.5 text-ink-700">{r.graduated_on}</td>
                        <td className="px-2.5 py-2.5 text-ink-700">{r.final_class ?? "—"}</td>
                        <td className="px-2.5 py-2.5">
                          <StatusPill tone={r.mentor_available ? "ok" : "neutral"}>
                            {r.mentor_available ? "Available" : "—"}
                          </StatusPill>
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
                noun="alumni"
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
  );
}
