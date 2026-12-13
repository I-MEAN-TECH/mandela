"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Search } from "lucide-react";
import { Button, Meter, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { upsertLearnerAction, type KemisReadinessData } from "@/lib/api";

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function ExamEntriesPanel({ data }: { data: KemisReadinessData | { error: string } }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  if ("error" in data) {
    return (
      <div className="rounded-[14px] border border-paper-200 bg-surface p-s5 shadow-soft">
        <p className="microlabel">KEMIS readiness</p>
        <p className="mt-2 text-[13px] text-muted">The school database did not respond. Try again shortly.</p>
      </div>
    );
  }

  const L = data.learners;
  const S = data.staff;
  const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 100);
  const learnerPct = pct(L.with_upi, L.total);

  const term = q.trim().toLowerCase();
  const filteredLearners = term
    ? data.missing_learners.filter((l) =>
        `${l.name} ${l.admission_no} ${l.class ?? ""} ${l.missing.join(" ")}`.toLowerCase().includes(term),
      )
    : data.missing_learners;
  const safePage = Math.min(page, Math.max(0, Math.ceil(filteredLearners.length / pageSize) - 1));
  const visibleLearners = filteredLearners.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <div className="rounded-[14px] border border-paper-200 bg-surface shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-paper-200 px-s5 py-s4">
        <div>
          <p className="microlabel">KEMIS readiness</p>
          <p className="mt-1 text-[13px] text-ink-600">No UPI means no national exam entry and no licence renewal</p>
        </div>
        <StatusPill tone={learnerPct >= 95 ? "ok" : learnerPct >= 70 ? "warn" : "danger"}>
          {learnerPct}% exam-ready
        </StatusPill>
      </div>

      {/* Completeness meters */}
      <div className="grid gap-3.5 border-b border-paper-200 px-s5 py-s4 sm:grid-cols-2">
        <MeterRow label="UPI assigned" done={L.with_upi} total={L.total} ok={learnerPct >= 95} />
        <MeterRow
          label="Birth cert entry no"
          done={L.with_birth_cert}
          total={L.total}
          ok={pct(L.with_birth_cert, L.total) >= 95}
        />
        <MeterRow
          label="Guardian on file"
          done={L.with_guardian}
          total={L.total}
          ok={pct(L.with_guardian, L.total) >= 95}
        />
        <MeterRow
          label="Staff National ID"
          done={S.with_national_id}
          total={S.total}
          ok={pct(S.with_national_id, S.total) >= 95}
        />
      </div>

      {/* Fix-lists */}
      <div className="grid gap-4 px-s5 py-s4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <p className="microlabel">Learners missing exam data · {filteredLearners.length}</p>
            <div className="flex flex-wrap items-center gap-2">
              {data.missing_learners.length > 0 ? (
                <div className="relative w-48">
                  <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPage(0);
                    }}
                    placeholder="Filter learner…"
                    aria-label="Filter missing learners"
                    className="h-8 w-full rounded-[8px] border border-border bg-surface pl-7 pr-2.5 text-[12px] text-ink-950 outline-none focus:border-ink-950"
                  />
                </div>
              ) : null}
              {data.missing_learners.length > 0 ? <KemisCsvButton rows={filteredLearners} /> : null}
            </div>
          </div>

          {data.missing_learners.length === 0 ? (
            <p className="rounded-[10px] border border-ok/30 bg-ok/15 px-3 py-2.5 text-[12.5px] font-semibold text-ok">
              Every active learner is exam-ready.
            </p>
          ) : filteredLearners.length === 0 ? (
            <p className="py-4 text-center text-[12.5px] text-muted">No missing learner matches that search.</p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-[10px] border border-border">
                <table className="w-full text-left text-[12.5px]">
                  <thead className="border-b border-border bg-paper-50">
                    <tr>
                      <th className="microlabel px-3 py-2">Learner</th>
                      <th className="microlabel px-3 py-2">Class</th>
                      <th className="microlabel px-3 py-2">Missing</th>
                      <th className="microlabel px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleLearners.map((l) => (
                      <tr key={l.id} className="border-t border-paper-200 first:border-t-0 hover:bg-paper-100">
                        <td className="px-3 py-2">
                          <span className="font-semibold text-ink-950">{l.name}</span>
                          <span className="ml-2 font-mono text-[10.5px] text-muted">{l.admission_no}</span>
                        </td>
                        <td className="px-3 py-2 text-muted">{l.class ?? "—"}</td>
                        <td className="px-3 py-2">
                          <span className="flex flex-wrap gap-1">
                            {l.missing.map((m) => (
                              <span
                                key={m}
                                className="rounded-full bg-warn/15 px-2 py-0.5 text-[10.5px] font-semibold text-warn"
                              >
                                {m}
                              </span>
                            ))}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <FixLearnerButton learner={l} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <TablePaginationBar
                total={filteredLearners.length}
                page={safePage}
                pageSize={pageSize}
                noun="learners"
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(0);
                }}
              />
            </>
          )}
        </div>

        <div>
          <p className="microlabel">Staff missing register fields · {data.missing_staff.length}</p>
          {data.missing_staff.length === 0 ? (
            <p className="mt-2.5 rounded-[10px] border border-ok/30 bg-ok/15 px-3 py-2.5 text-[12.5px] font-semibold text-ok">
              Staff register complete.
            </p>
          ) : (
            <div className="mt-2.5 max-h-72 overflow-y-auto rounded-[10px] border border-border">
              <table className="w-full text-left text-[12.5px]">
                <tbody>
                  {data.missing_staff.map((s) => (
                    <tr key={s.id} className="border-t border-paper-200 first:border-t-0">
                      <td className="px-3 py-2">
                        <span className="font-semibold text-ink-950">{s.name}</span>
                        <span className="ml-2 text-[10.5px] capitalize text-muted">{s.role}</span>
                        <span className="mt-1 flex flex-wrap gap-1">
                          {s.missing.map((m) => (
                            <span
                              key={m}
                              className="rounded-full bg-warn-bg px-2 py-0.5 text-[10.5px] font-semibold text-warn"
                            >
                              {m}
                            </span>
                          ))}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2.5 text-[11.5px] text-muted">
            TSC requires registered teachers — the TSC no and National ID protect school licensing.
          </p>
        </div>
      </div>
    </div>
  );
}

function MeterRow({ label, done, total, ok }: { label: string; done: number; total: number; ok: boolean }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12.5px] font-semibold text-ink-950">{label}</span>
        <span className="numeral text-[12px] text-muted">
          {done}/{total}
        </span>
      </div>
      <div className="mt-1.5">
        <Meter value={total > 0 ? Math.round((done / total) * 100) : 100} ok={ok} />
      </div>
    </div>
  );
}

function KemisCsvButton({ rows }: { rows: KemisReadinessData["missing_learners"] }) {
  const csv = useMemo(() => {
    const esc = (v: string | null) => `"${(v ?? "").replaceAll('"', '""')}"`;
    const head = "Admission No,UPI,First Name,Last Name,Gender,Date of Birth,Birth Cert Entry No,Class";
    const lines = rows.map((r) => {
      const [first = "", ...rest] = r.name.split(" ");
      const last = rest.join(" ");
      return [
        esc(r.admission_no),
        esc(r.upi),
        esc(first),
        esc(last),
        esc(r.gender),
        esc(r.date_of_birth?.slice(0, 10) ?? ""),
        esc(r.birth_cert_no),
        esc(r.class),
      ].join(",");
    });
    return `\uFEFF${[head, ...lines].join("\r\n")}`;
  }, [rows]);

  function download() {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kemis-entries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "KEMIS CSV exported", body: `${rows.length} learner row(s) exported.` });
  }

  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      onClick={download}
      className="min-h-[32px] whitespace-nowrap"
    >
      <Download size={13} className="mr-1.5" />
      Export KEMIS CSV
    </Button>
  );
}

function FixLearnerButton({ learner }: { learner: KemisReadinessData["missing_learners"][number] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [upi, setUpi] = useState(learner.upi ?? "");
  const [birthCertNo, setBirthCertNo] = useState(learner.birth_cert_no ?? "");

  const needsName = learner.missing.some((m) => /name/i.test(m));
  const [first = "", ...rest] = learner.name.split(" ");
  const [firstName, setFirstName] = useState(needsName ? first : "");
  const [lastName, setLastName] = useState(needsName ? rest.join(" ") : "");

  const save = () => {
    setErr(null);
    if (!upi.trim() && !birthCertNo.trim() && !needsName) {
      return setErr("Type the UPI or the birth-cert entry number.");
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
      notifyToast({
        tone: "ok",
        title: "Exam data saved",
        body: `${learner.name} updated on the audit trail.`,
      });
      setOpen(false);
      router.refresh();
    });
  };

  if (!open) {
    return (
      <Button size="sm" variant="ghost" className="min-h-[32px] whitespace-nowrap" onClick={() => setOpen(true)}>
        Fix
      </Button>
    );
  }
  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-4 text-left"
      role="dialog"
      aria-modal="true"
      aria-label={`Fix exam data for ${learner.name}`}
    >
      <div className="w-full max-w-[460px] rounded-[16px] border border-border bg-surface p-5 shadow-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Fix exam data</p>
            <p className="font-display text-xl font-bold text-ink-950">{learner.name}</p>
            <p className="font-mono text-[11.5px] text-muted">
              {learner.admission_no} · missing: {learner.missing.join(", ")}
            </p>
          </div>
          <Button variant="ghost" size="sm" className="min-h-[32px]" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          noValidate
        >
          {needsName ? (
            <>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="fx-first">
                  First name *
                </label>
                <input id="fx-first" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={INPUT_CLS} />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="fx-last">
                  Last name *
                </label>
                <input id="fx-last" value={lastName} onChange={(e) => setLastName(e.target.value)} className={INPUT_CLS} />
              </div>
            </>
          ) : null}
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="fx-upi">
              UPI <span className="font-normal text-muted">— from the KEMIS slip</span>
            </label>
            <input
              id="fx-upi"
              value={upi}
              onChange={(e) => setUpi(e.target.value)}
              className={`${INPUT_CLS} font-mono`}
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="fx-bc">
              Birth certificate entry no <span className="font-normal text-muted">(entry number, not serial)</span>
            </label>
            <input
              id="fx-bc"
              value={birthCertNo}
              onChange={(e) => setBirthCertNo(e.target.value)}
              className={`${INPUT_CLS} font-mono`}
            />
          </div>
          {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" variant="primary" className="min-h-[36px]" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button type="button" variant="ghost" className="min-h-[36px]" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
