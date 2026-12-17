"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Search } from "lucide-react";
import { Button, Card, CardHead, StatusPill, Wizard } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import {
  createInquiryAction,
  moveInquiryStageAction,
  convertInquiryAction,
  type InquiryRow,
} from "@/lib/api";

const STAGES = [
  { key: "inquiry", label: "Inquiry" },
  { key: "visit", label: "Visit" },
  { key: "assessment", label: "Assessment" },
  { key: "offered", label: "Offered" },
  { key: "enrolled", label: "Enrolled" },
] as const;

const STAGE_TONES: Record<string, "ok" | "warn" | "neutral" | "danger"> = {
  inquiry: "neutral",
  visit: "neutral",
  assessment: "neutral",
  offered: "warn",
  enrolled: "ok",
  lost: "danger",
};

export type InquiryFilters = {
  query?: string;
  stage?: string;
  level?: string;
  curriculum?: string;
  source?: string;
  followup?: "all" | "due" | "none";
};
type FilterableInquiry = Pick<
  InquiryRow,
  "child_first" | "child_last" | "parent_name" | "phone" | "level_interest" | "curriculum_code" | "source" | "stage" | "next_followup_on"
>;

export function filterInquiries<T extends FilterableInquiry>(rows: T[], filters: InquiryFilters): T[] {
  const term = filters.query?.trim().toLowerCase() ?? "";
  return rows.filter((row) => {
    if (filters.stage && row.stage !== filters.stage) return false;
    if (filters.level && row.level_interest !== filters.level) return false;
    if (filters.curriculum && row.curriculum_code !== filters.curriculum) return false;
    if (filters.source && row.source !== filters.source) return false;
    if (filters.followup === "due" && !row.next_followup_on) return false;
    if (filters.followup === "none" && row.next_followup_on) return false;
    return !term || `${row.child_first} ${row.child_last} ${row.parent_name} ${row.phone}`.toLowerCase().includes(term);
  });
}

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

export function FunnelBoard({ rows, classes }: { rows: InquiryRow[]; classes: { id: number; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [moving, setMoving] = useState<InquiryRow | null>(null);

  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const [level, setLevel] = useState("");
  const [curriculum, setCurriculum] = useState("");
  const [source, setSource] = useState("");
  const [followup, setFollowup] = useState<InquiryFilters["followup"]>("all");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const filtered = useMemo(
    () => filterInquiries(rows, { query, stage, level, curriculum, source, followup }),
    [rows, query, stage, level, curriculum, source, followup],
  );
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const levels = useMemo(
    () => [...new Set(rows.map((row) => row.level_interest).filter((value): value is string => Boolean(value)))].sort(),
    [rows],
  );
  const curricula = useMemo(
    () => [...new Set(rows.map((row) => row.curriculum_code).filter((value): value is string => Boolean(value)))].sort(),
    [rows],
  );
  const sources = useMemo(() => [...new Set(rows.map((row) => row.source).filter(Boolean))].sort(), [rows]);

  function move(id: string, nextStage: string) {
    start(async () => {
      const r = await moveInquiryStageAction({ id, stage: nextStage });
      if (r.ok) {
        notifyToast({ tone: "ok", title: "Stage updated", body: `Inquiry moved to ${nextStage}.` });
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Could not move stage", body: r.error ?? "Failed" });
      }
    });
  }

  function exportCsv() {
    const header = ["Child", "Parent", "Phone", "Stage", "Admission No", "Level", "Curriculum", "Source", "Next Follow-up"];
    const body = filtered.map((r) => [
      `${r.child_first} ${r.child_last}`,
      r.parent_name,
      r.phone,
      r.stage,
      r.admission_no ?? "",
      r.level_interest ?? "",
      r.curriculum_code ?? "",
      r.source,
      r.next_followup_on ?? "",
    ]);
    const csv = [header, ...body].map((row) => row.map((v) => csvCell(String(v))).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `admissions-register-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "Admissions CSV exported", body: `${filtered.length} inquiry row(s) exported.` });
  }

  return (
    <Card className="min-w-0">
      <CardHead
        title="Admissions register"
        sub={`${filtered.length} of ${rows.length} families shown · progress a family or enrol`}
        action={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={filtered.length === 0}
            onClick={exportCsv}
            className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
          >
            <Download size={14} className="mr-1.5" />
            Export CSV
          </Button>
        }
      />

      {/* Stage chips + Search */}
      <div className="mb-3 grid gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[{ key: "", label: `All (${rows.length})` }, ...STAGES, { key: "lost", label: "Lost" }].map((chip) => {
              const active = stage === chip.key;
              return (
                <button
                  key={chip.key || "all"}
                  type="button"
                  onClick={() => {
                    setStage(chip.key);
                    setPage(0);
                  }}
                  className={`min-h-[34px] rounded-full px-3 text-[12px] font-semibold transition-colors ${
                    active
                      ? "bg-primary text-white"
                      : "border border-border bg-surface text-ink-600 hover:bg-paper-100"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder="Child, parent or phone…"
              aria-label="Search family"
              className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
            />
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label="Admissions filters">
          <FilterLabel label="Level">
            <select
              value={level}
              onChange={(event) => {
                setLevel(event.target.value);
                setPage(0);
              }}
            >
              <option value="">All levels</option>
              {levels.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </FilterLabel>
          <FilterLabel label="Curriculum">
            <select
              value={curriculum}
              onChange={(event) => {
                setCurriculum(event.target.value);
                setPage(0);
              }}
            >
              <option value="">All curricula</option>
              {curricula.map((item) => (
                <option key={item} value={item}>
                  {item.toUpperCase()}
                </option>
              ))}
            </select>
          </FilterLabel>
          <FilterLabel label="Source">
            <select
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
                setPage(0);
              }}
            >
              <option value="">All sources</option>
              {sources.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </FilterLabel>
          <FilterLabel label="Follow-up">
            <select
              value={followup}
              onChange={(event) => {
                setFollowup(event.target.value as InquiryFilters["followup"]);
                setPage(0);
              }}
            >
              <option value="all">All follow-up states</option>
              <option value="due">Follow-up set</option>
              <option value="none">No follow-up</option>
            </select>
          </FilterLabel>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-muted">No family matches these filters.</p>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="grid gap-2.5 sm:hidden">
            {visible.map((r) => {
              const next = STAGES[STAGES.findIndex((item) => item.key === r.stage) + 1];
              return (
                <article key={r.id} className="rounded-[12px] border border-border bg-paper-50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-ink-950">
                        {r.child_first} {r.child_last}
                      </p>
                      <p className="truncate text-[11.5px] text-muted">
                        {r.parent_name} · {r.phone}
                      </p>
                    </div>
                    <StatusPill tone={STAGE_TONES[r.stage] ?? "neutral"}>
                      {r.stage === "enrolled" && r.admission_no ? r.admission_no : r.stage}
                    </StatusPill>
                  </div>
                  <p className="mt-1.5 text-[12px] text-ink-600">
                    {r.level_interest ?? "Any level"} · {r.curriculum_code?.toUpperCase() ?? "—"} · {r.source}
                    {r.next_followup_on ? ` · Follow-up ${r.next_followup_on}` : ""}
                  </p>
                  {r.stage !== "enrolled" && r.stage !== "lost" ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-border pt-2">
                      {next ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={pending}
                          className="min-h-[36px] whitespace-nowrap"
                          onClick={() => (next.key === "enrolled" ? setMoving(r) : move(r.id, next.key))}
                        >
                          {next.key === "enrolled" ? "Enrol" : `Move to ${next.label}`}
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        className="min-h-[36px] whitespace-nowrap"
                        onClick={() => move(r.id, "lost")}
                      >
                        Lost
                      </Button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-border">
                  {["Family", "Stage", "Level", "Curriculum", "Source", "Follow-up", "Actions"].map((heading, idx) => (
                    <th
                      key={heading}
                      className={`microlabel px-2.5 pb-2 pt-1 ${idx === 6 ? "text-right" : "text-left"}`}
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const next = STAGES[STAGES.findIndex((item) => item.key === r.stage) + 1];
                  return (
                    <tr key={r.id} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                      <td className="px-2.5 py-2.5">
                        <p className="font-semibold text-ink-950">
                          {r.child_first} {r.child_last}
                        </p>
                        <p className="text-[11.5px] text-muted">
                          {r.parent_name} · {r.phone}
                        </p>
                      </td>
                      <td className="px-2.5 py-2.5">
                        <StatusPill tone={STAGE_TONES[r.stage] ?? "neutral"}>
                          {r.stage === "enrolled" && r.admission_no ? r.admission_no : r.stage}
                        </StatusPill>
                      </td>
                      <td className="px-2.5 py-2.5 text-ink-700">{r.level_interest ?? "—"}</td>
                      <td className="px-2.5 py-2.5 text-ink-700">{r.curriculum_code?.toUpperCase() ?? "—"}</td>
                      <td className="px-2.5 py-2.5 text-ink-700">{r.source}</td>
                      <td className="px-2.5 py-2.5 text-ink-700">{r.next_followup_on ?? "—"}</td>
                      <td className="px-2.5 py-2.5">
                        <div className="flex justify-end gap-1.5 whitespace-nowrap">
                          {next ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={pending}
                              className="min-h-[32px] whitespace-nowrap"
                              onClick={() => (next.key === "enrolled" ? setMoving(r) : move(r.id, next.key))}
                            >
                              {next.key === "enrolled" ? "Enrol" : `Move to ${next.label}`}
                            </Button>
                          ) : null}
                          {r.stage !== "enrolled" && r.stage !== "lost" ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={pending}
                              className="min-h-[32px] whitespace-nowrap"
                              onClick={() => move(r.id, "lost")}
                            >
                              Lost
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <TablePaginationBar
            total={filtered.length}
            page={safePage}
            pageSize={pageSize}
            noun="inquiries"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(0);
            }}
          />
        </>
      )}

      {moving ? (
        <EnrolDialog
          row={moving}
          classes={classes}
          onClose={() => setMoving(null)}
          onDone={(text) => {
            setMoving(null);
            notifyToast({ tone: "ok", title: "Learner enrolled", body: text });
            router.refresh();
          }}
        />
      ) : null}
    </Card>
  );
}

function FilterLabel({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="text-[11.5px] font-semibold text-ink-700">
      {label}
      <span className="mt-1 block [&_select]:h-9 [&_select]:w-full [&_select]:rounded-[10px] [&_select]:border [&_select]:border-border [&_select]:bg-surface [&_select]:px-2.5 [&_select]:text-[12.5px] [&_select]:text-ink-950">
        {children}
      </span>
    </label>
  );
}

function EnrolDialog({
  row,
  classes,
  onClose,
  onDone,
}: {
  row: InquiryRow;
  classes: { id: number; name: string }[];
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const [classId, setClassId] = useState("");
  const [boarding, setBoarding] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-ink-950/40 p-4" role="dialog" aria-modal>
      <div className="w-full max-w-md rounded-[16px] border border-border bg-surface p-5 shadow-2">
        <p className="font-display text-[17px] font-semibold text-ink-950">
          Enrol {row.child_first} {row.child_last}
        </p>
        <p className="mt-1 text-[12.5px] text-muted">
          Mints the admission number and creates the {row.siblings > 0 ? `${row.siblings}+ ` : ""}family link by phone{" "}
          {row.phone}. Audited.
        </p>
        <label className="mt-4 flex flex-col gap-1">
          <span className="microlabel">Class (optional)</span>
          <select value={classId} onChange={(e) => setClassId(e.target.value)} className={INPUT_CLS}>
            <option value="">Decide later</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={boarding}
            onChange={(e) => setBoarding(e.target.checked)}
            className="h-4 w-4 accent-primary"
          />
          <span className="text-[13px] text-ink-900">Boarder</span>
        </label>
        {error ? (
          <p className="mt-3 text-[12.5px] text-danger" role="alert">
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" size="sm" className="min-h-[36px]" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="min-h-[36px]"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await convertInquiryAction({
                  id: row.id,
                  classId: classId ? Number(classId) : null,
                  boarding,
                });
                if (r.ok && "data" in r && r.data && typeof r.data === "object" && "admissionNo" in r.data) {
                  const d = r.data as { admissionNo: string; siblingsLinked: number };
                  onDone(
                    `${row.child_first} ${row.child_last} enrolled as ${d.admissionNo}` +
                      (d.siblingsLinked > 0
                        ? ` — ${d.siblingsLinked} sibling${d.siblingsLinked === 1 ? "" : "s"} auto-linked by phone`
                        : ""),
                  );
                } else if (!r.ok) {
                  setError(r.error ?? "Failed");
                } else {
                  onDone(`${row.child_first} enrolled`);
                }
              })
            }
          >
            {pending ? "Enrolling…" : "Enrol"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function NewInquiryForm({ packs }: { packs: { code: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [childFirst, setChildFirst] = useState("");
  const [childLast, setChildLast] = useState("");
  const [parentName, setParentName] = useState("");
  const [phone, setPhone] = useState("");
  const [levelInterest, setLevelInterest] = useState("");
  const [curriculumCode, setCurriculumCode] = useState("");
  const [source, setSource] = useState("walk-in");
  const [nextFollowupOn, setNextFollowupOn] = useState("");
  const [notes, setNotes] = useState("");

  async function submit() {
    if (childFirst.trim().length < 2) return { error: "Child's first name is required (min 2 letters)." };
    if (childLast.trim().length < 2) return { error: "Child's last name is required (min 2 letters)." };
    if (parentName.trim().length < 3) return { error: "Parent / guardian name is required (min 3 letters)." };
    if (!/^254\d{9}$/.test(phone.trim())) return { error: "Phone must start with 254 then 9 digits." };
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await createInquiryAction({
          childFirst: childFirst.trim(),
          childLast: childLast.trim(),
          parentName: parentName.trim(),
          phone: phone.trim(),
          levelInterest: levelInterest.trim() || undefined,
          curriculumCode: curriculumCode || undefined,
          source,
          notes: notes.trim() || undefined,
          nextFollowupOn: nextFollowupOn || undefined,
        });
        if (r.ok) {
          setChildFirst("");
          setChildLast("");
          setParentName("");
          setPhone("");
          setLevelInterest("");
          setCurriculumCode("");
          setSource("walk-in");
          setNextFollowupOn("");
          setNotes("");
          notifyToast({ tone: "ok", title: "Inquiry logged", body: "Added to the admissions funnel." });
          router.refresh();
          resolve("Inquiry logged");
        } else {
          notifyToast({ tone: "danger", title: "Could not log inquiry", body: r.error ?? "Failed" });
          resolve({ error: r.error ?? "Failed" });
        }
      });
    });
  }

  return (
    <Card className="self-start">
      <CardHead title="Log an inquiry" sub="Capture a phone call, walk-in, or referral in 30 seconds" />
      <Wizard
        doneTitle="Inquiry logged"
        doneHint="Added to the admissions funnel."
        renderDoneActions={({ restart }) => <Button size="sm" onClick={restart}>Log another</Button>}
        steps={[
          {
            title: "Family",
            hint: "Child and parent details.",
            content: (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="microlabel">Child's first name *</span>
                  <input value={childFirst} onChange={(e) => setChildFirst(e.target.value)} required minLength={2} maxLength={50} className={INPUT_CLS} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="microlabel">Child's last name *</span>
                  <input value={childLast} onChange={(e) => setChildLast(e.target.value)} required minLength={2} maxLength={50} className={INPUT_CLS} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="microlabel">Parent / guardian name *</span>
                  <input value={parentName} onChange={(e) => setParentName(e.target.value)} required minLength={3} maxLength={80} className={INPUT_CLS} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="microlabel">Phone * (2547XXXXXXXX)</span>
                  <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/\s+/g, ""))} required inputMode="tel" pattern="254[0-9]{9}" placeholder="254712345678" className={INPUT_CLS} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="microlabel">Level asked about</span>
                  <input value={levelInterest} onChange={(e) => setLevelInterest(e.target.value)} maxLength={40} placeholder="e.g. Grade 7" className={INPUT_CLS} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="microlabel">Curriculum</span>
                  <select value={curriculumCode} onChange={(e) => setCurriculumCode(e.target.value)} className={INPUT_CLS}>
                    <option value="">Not sure yet</option>
                    {packs.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="microlabel">Source</span>
                  <select value={source} onChange={(e) => setSource(e.target.value)} className={INPUT_CLS}>
                    <option value="walk-in">Walk-in</option>
                    <option value="phone">Phone</option>
                    <option value="referral">Referral</option>
                    <option value="event">Event</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="microlabel">Next follow-up</span>
                  <input type="date" value={nextFollowupOn} onChange={(e) => setNextFollowupOn(e.target.value)} className={INPUT_CLS} />
                </label>
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="microlabel">Notes</span>
                  <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className="w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-[13px] text-ink-950 outline-none focus:border-ink-950" />
                </label>
              </div>
            ),
            validate: () => {
              if (childFirst.trim().length < 2) return "Child's first name is required (min 2 letters).";
              if (childLast.trim().length < 2) return "Child's last name is required (min 2 letters).";
              if (parentName.trim().length < 3) return "Parent / guardian name is required (min 3 letters).";
              if (!/^254\d{9}$/.test(phone.trim())) return "Phone must start with 254 then 9 digits.";
              return null;
            },
            answers: [
              { label: "Child", value: `${childFirst} ${childLast}`.trim() || "—" },
              { label: "Parent", value: parentName || "—" },
              { label: "Phone", value: phone || "—" },
              { label: "Source", value: source },
            ],
          },
        ]}
        onConfirm={submit}
      />
    </Card>
  );
}
