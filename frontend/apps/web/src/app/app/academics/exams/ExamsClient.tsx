"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, FileText, Printer, Search, UsersRound } from "lucide-react";
import { Button, Card, CardHead, EmptyState, KpiCard, StatusPill } from "@mandela/ui";
import { FilteredLearnerSelect } from "@/components/FilteredLearnerSelect";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import {
  approveClassReportCardsAction,
  approveReportCardAction,
  cancelDraftReportCardAction,
  generateClassReportCardsAction,
  generateReportCardAction,
  type ClassRow,
  type ExamCoverageData,
} from "@/lib/api";
import { EntriesPanel, type EntriesBundle } from "./EntriesPanel";

type Tab = "coverage" | "cards" | "entries";

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";
const SELECT_CLS =
  "h-10 rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950 outline-none focus:border-ink-950";

const STATE_TONE: Record<string, "ok" | "warn" | "neutral"> = {
  issued: "ok",
  approved: "ok",
  draft: "warn",
};

/** Leaf learners with the class and stream a picker needs. */
export interface PickerLearner {
  id: string;
  name: string;
  admissionNo: string;
  cls: string | null;
  stream: string | null;
}

function classesOf(learners: PickerLearner[]) {
  return [...new Set(learners.map((l) => l.cls).filter((n): n is string => !!n))].sort();
}

function pct(part: number, total: number) {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}

/**
 * The Exams desk — one module for the three jobs a school actually does:
 * watch capture coverage, generate and approve report cards, and keep exam
 * entries (KEMIS identity + candidate numbers) ready. Tabs keep each job one
 * click away instead of stacking three screens on top of each other.
 */
export function ExamsDesk({
  coverage,
  classes,
  learners,
  entries,
  canApprove,
  canManageEntries,
  defaultTab,
}: {
  coverage: ExamCoverageData;
  classes: ClassRow[];
  learners: PickerLearner[];
  entries: EntriesBundle | null;
  canApprove: boolean;
  canManageEntries: boolean;
  defaultTab: Tab;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(defaultTab);

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: "coverage", label: "Coverage", count: coverage.classes.length },
    { key: "cards", label: "Report cards", count: coverage.counts.draft + coverage.counts.approved + coverage.counts.issued },
  ];
  if (canManageEntries) tabs.push({ key: "entries", label: "Exam entries", count: entries?.entries?.rows.length });

  function choose(next: Tab) {
    setTab(next);
    router.replace(`/app/academics/exams?tab=${next}`, { scroll: false });
  }

  return (
    <div className="grid min-w-0 gap-3.5">
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Exams sections">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => choose(t.key)}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2 ${
              tab === t.key
                ? "border-ink-950 bg-ink-950 text-white"
                : "border-border bg-surface text-ink-700 hover:bg-paper-100"
            }`}
          >
            {t.label}
            {typeof t.count === "number" ? (
              <span className={`numeral rounded-full px-1.5 text-[10.5px] ${tab === t.key ? "bg-white/15" : "bg-paper-100 text-muted"}`}>
                {t.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {tab === "coverage" ? (
        <CoveragePanel coverage={coverage} canApprove={canApprove} canGenerate />
      ) : null}
      {tab === "cards" ? (
        <CardsPanel
          coverage={coverage}
          classes={classes}
          learners={learners}
          canApprove={canApprove}
        />
      ) : null}
      {tab === "entries" && entries && canManageEntries ? (
        <EntriesPanel bundle={entries} canManage={canManageEntries} />
      ) : null}
    </div>
  );
}

/**
 * Coverage — where marks are missing and where cards have not been made.
 * Each class row carries the two actions a school needs at that moment:
 * generate the cards, or fix capture first.
 */
function CoveragePanel({
  coverage,
  canApprove,
  canGenerate,
}: {
  coverage: ExamCoverageData;
  canApprove: boolean;
  canGenerate: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [stream, setStream] = useState("");
  const [gapsOnly, setGapsOnly] = useState(false);

  const streams = useMemo(
    () => [...new Set(coverage.classes.map((c) => c.stream).filter((s): s is string => !!s))].sort(),
    [coverage.classes],
  );
  const needle = q.trim().toLowerCase();
  const classes = coverage.classes.filter(
    (c) =>
      (!needle || c.class_name.toLowerCase().includes(needle) || c.curriculum.toLowerCase().includes(needle)) &&
      (!stream || c.stream === stream) &&
      (!gapsOnly || c.coveragePct < 100 || c.cards < c.learners),
  );

  const totalLearners = coverage.classes.reduce((n, c) => n + c.learners, 0);
  const totalAssessed = coverage.classes.reduce((n, c) => n + c.assessed, 0);
  const totalCards = coverage.classes.reduce((n, c) => n + c.cards, 0);

  function generate(classId: number, className: string) {
    start(async () => {
      const r = await generateClassReportCardsAction({ classId });
      if (!r.ok) {
        notifyToast({ tone: "danger", title: "Could not generate", body: r.error ?? "Try again." });
        return;
      }
      notifyToast({
        tone: r.generated > 0 ? "ok" : "warn",
        title: `${r.generated} card${r.generated === 1 ? "" : "s"} drafted — ${className}`,
        body: r.skipped > 0 ? `${r.skipped} learner${r.skipped === 1 ? "" : "s"} skipped: no marks captured this term.` : "Waiting for approval.",
      });
      router.refresh();
    });
  }

  function approveAll() {
    start(async () => {
      const r = await approveClassReportCardsAction({ cardIds: coverage.pendingApprovals.map((p) => p.card_id) });
      if (!r.ok) {
        notifyToast({ tone: "danger", title: "Approval failed", body: r.error ?? "Try again." });
        return;
      }
      notifyToast({ tone: "ok", title: `${r.approved} card${r.approved === 1 ? "" : "s"} approved` });
      router.refresh();
    });
  }

  return (
    <div className="grid min-w-0 gap-3.5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <KpiCard
          ink
          label="Capture coverage"
          value={`${coverage.overallPct}%`}
          note={`${totalAssessed} of ${totalLearners} learners have marks`}
          icon={<CheckCheck size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Report cards"
          value={totalCards}
          note={`${coverage.term ?? "This term"} · ${pct(totalCards, Math.max(totalLearners, 1))}% of the roll`}
          icon={<FileText size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Drafts waiting"
          value={coverage.counts.draft}
          note={canApprove ? "Approve before cards go out" : "Leadership approves"}
          tone={coverage.counts.draft > 0 ? "warn" : "neutral"}
          icon={<UsersRound size={18} strokeWidth={1.9} />}
        />
        <KpiCard
          label="Approved / issued"
          value={coverage.counts.approved + coverage.counts.issued}
          note="Ready for guardians"
          tone="ok"
          icon={<CheckCheck size={18} strokeWidth={1.9} />}
        />
      </div>

      <Card className="min-w-0">
        <CardHead
          title="Class coverage"
          sub={`${coverage.term ?? "This term"} · marks captured, cards made, and the gap in each class`}
          action={
            canApprove && coverage.pendingApprovals.length > 0 ? (
              <Button variant="primary" size="sm" className="min-h-[34px]" disabled={pending} onClick={approveAll}>
                {pending ? "Working…" : `Approve ${coverage.pendingApprovals.length} draft${coverage.pendingApprovals.length === 1 ? "" : "s"}`}
              </Button>
            ) : null
          }
        />

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search class or curriculum…"
              aria-label="Search classes"
              className="h-10 w-full rounded-[10px] border border-border bg-surface pl-9 pr-3 text-[13px] text-ink-950 outline-none focus:border-ink-950"
            />
          </div>
          {streams.length > 0 ? (
            <select value={stream} onChange={(e) => setStream(e.target.value)} aria-label="Filter by stream" className={SELECT_CLS}>
              <option value="">All streams</option>
              {streams.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          ) : null}
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[10px] border border-border bg-surface px-3 text-[12.5px] font-semibold text-ink-700">
            <input
              type="checkbox"
              checked={gapsOnly}
              onChange={(e) => setGapsOnly(e.target.checked)}
              className="h-4 w-4 accent-ink-950"
            />
            Gaps only
          </label>
          <span className="numeral text-[11.5px] text-muted">{classes.length} of {coverage.classes.length}</span>
        </div>

        {coverage.classes.length === 0 ? (
          <EmptyState title="No classes yet" body="Create classes and capture marks before cards can be generated." />
        ) : classes.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted">No class matches that filter.</p>
        ) : (
          <div className="flex flex-col divide-y divide-paper-200">
            {classes.map((c) => {
              const markPct = c.coveragePct;
              const cardPct = pct(c.cards, Math.max(c.learners, 1));
              return (
                <div key={c.class_id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-[190px] flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-ink-950">
                      {c.class_name}
                      {c.stream ? <StatusPill tone="neutral">{c.stream}</StatusPill> : null}
                      <span className="rounded-full bg-paper-100 px-2 py-0.5 font-mono text-[10px] uppercase text-muted">{c.curriculum}</span>
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {c.assessed} of {c.learners} learners marked · {c.cards} card{c.cards === 1 ? "" : "s"} made
                    </p>
                  </div>
                  <div className="grid w-full max-w-[260px] gap-1.5 sm:w-auto sm:min-w-[220px]">
                    <div className="flex items-center gap-2">
                      <span className="w-[74px] shrink-0 text-[10.5px] uppercase tracking-[0.1em] text-muted">Marks</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper-100">
                        <div
                          className={markPct >= 90 ? "h-full rounded-full bg-ok" : markPct >= 60 ? "h-full rounded-full bg-warn" : "h-full rounded-full bg-danger"}
                          style={{ width: `${Math.max(markPct, 3)}%` }}
                        />
                      </div>
                      <span className="numeral w-9 text-right text-[11.5px] text-ink-700">{markPct}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-[74px] shrink-0 text-[10.5px] uppercase tracking-[0.1em] text-muted">Cards</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper-100">
                        <div
                          className={cardPct >= 90 ? "h-full rounded-full bg-ok" : cardPct > 0 ? "h-full rounded-full bg-warn" : "h-full rounded-full bg-paper-300"}
                          style={{ width: `${Math.max(cardPct, 3)}%` }}
                        />
                      </div>
                      <span className="numeral w-9 text-right text-[11.5px] text-ink-700">{cardPct}%</span>
                    </div>
                  </div>
                  {canGenerate ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-h-[34px]"
                      disabled={pending || c.assessed === 0}
                      title={c.assessed === 0 ? "No marks captured in this class yet" : `Generate cards for ${c.class_name}`}
                      onClick={() => generate(c.class_id, c.class_name)}
                    >
                      Generate cards
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

/** Cancel a draft — the reason is typed, audited, and the draft is removed. */
function CancelDraftButton({ cardId, learner }: { cardId: string; learner: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);

  function submit() {
    setErr(null);
    if (reason.trim().length < 4) {
      setErr("Type why this draft is being cancelled.");
      return;
    }
    start(async () => {
      const r = await cancelDraftReportCardAction({ cardId, reason: reason.trim() });
      if (!r.ok) {
        setErr(r.error ?? "Failed");
        return;
      }
      notifyToast({ tone: "ok", title: `Draft cancelled — ${learner}` });
      setOpen(false);
      setReason("");
      router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-[32px] text-[12px] font-semibold text-danger underline decoration-transparent underline-offset-2 hover:decoration-danger"
      >
        Cancel draft
      </button>
    );
  }

  return (
    <div className="w-full min-w-[240px] max-w-sm rounded-[10px] border border-danger/40 bg-danger-bg p-3" role="group" aria-label={`Cancel draft for ${learner}`}>
      <p className="text-[12px] font-semibold text-ink-950">Why is {learner}&apos;s draft being cancelled?</p>
      <textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={2}
        autoFocus
        placeholder="e.g. wrong class — marks were captured against the duplicate learner"
        className="mt-2 w-full rounded-[10px] border border-border bg-surface px-2.5 py-2 text-[12.5px] text-ink-950 outline-none focus:border-danger"
      />
      {err ? <p className="mt-1 text-[11.5px] font-semibold text-danger">{err}</p> : null}
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm2" variant="danger" disabled={pending} onClick={submit}>
          {pending ? "Cancelling…" : "Cancel draft"}
        </Button>
        <Button size="sm2" variant="ghost" disabled={pending} onClick={() => { setOpen(false); setErr(null); setReason(""); }}>
          Keep draft
        </Button>
      </div>
    </div>
  );
}

/**
 * Report cards — generate for a class or one learner, then find any card and
 * act on it. Filters are class → stream → state, because that is how a school
 * looks for a card: "the Grade 7 Blue drafts", not "all 400 cards".
 */
function CardsPanel({
  coverage,
  classes,
  learners,
  canApprove,
}: {
  coverage: ExamCoverageData;
  classes: ClassRow[];
  learners: PickerLearner[];
  canApprove: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [cls, setCls] = useState("");
  const [stream, setStream] = useState("");
  const [state, setState] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Generate form — class first, then either the whole class or one learner.
  const [genClass, setGenClass] = useState<number | "">("");
  const [genMode, setGenMode] = useState<"class" | "one">("class");
  const [genLearner, setGenLearner] = useState("");

  const cardStreams = useMemo(
    () => [...new Set(coverage.recentCards.map((c) => c.stream).filter((s): s is string => !!s))].sort(),
    [coverage.recentCards],
  );
  const classNames = useMemo(
    () => [...new Set(coverage.recentCards.map((c) => c.class_name).filter((n): n is string => !!n))].sort(),
    [coverage.recentCards],
  );

  const cards = coverage.recentCards;
  const needle = q.trim().toLowerCase();
  const filtered = cards.filter(
    (c) =>
      (!cls || c.class_name === cls) &&
      (!stream || c.stream === stream) &&
      (!state || c.state === state) &&
      (!needle || c.learner.toLowerCase().includes(needle)),
  );
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const shown = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const chosenClass = classes.find((c) => c.id === genClass) ?? null;
  const learnersInClass = learners.filter((l) => chosenClass !== null && l.cls === chosenClass.name);

  function generate() {
    if (!genClass) {
      setMsg({ ok: false, text: "Choose a class first." });
      return;
    }
    if (genMode === "one" && !genLearner) {
      setMsg({ ok: false, text: "Pick the learner whose card you want." });
      return;
    }
    start(async () => {
      const r =
        genMode === "one"
          ? await generateReportCardAction({ learnerId: genLearner })
          : await generateClassReportCardsAction({ classId: Number(genClass) });
      if (!r.ok) {
        setMsg({ ok: false, text: r.error ?? "Could not generate the card." });
        return;
      }
      const bulk = r as { generated?: number; skipped?: number };
      const text =
        genMode === "one"
          ? "Card generated — waiting for approval."
          : `${bulk.generated ?? 0} card${bulk.generated === 1 ? "" : "s"} drafted${bulk.skipped ? ` · ${bulk.skipped} skipped (no marks)` : ""}.`;
      setMsg({ ok: true, text });
      notifyToast({ tone: "ok", title: text });
      setGenLearner("");
      router.refresh();
    });
  }

  function approveAll() {
    if (!window.confirm("Approve every draft card in this term? Guardians will see them.")) return;
    start(async () => {
      const r = await approveClassReportCardsAction({ cardIds: cards.filter((c) => c.state === "draft").map((c) => c.card_id) });
      setMsg(r.ok ? { ok: true, text: `${r.approved} card${r.approved === 1 ? "" : "s"} approved.` } : { ok: false, text: r.error ?? "Failed" });
      if (r.ok) router.refresh();
    });
  }

  return (
    <div className="grid min-w-0 gap-3.5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="min-w-0">
        <CardHead
          title="Report cards"
          sub={`${coverage.term ?? "This term"} · every card, every state — search by learner, narrow by class and stream`}
          action={
            canApprove && coverage.counts.draft > 0 ? (
              <Button variant="secondary" size="sm" className="min-h-[34px]" disabled={pending} onClick={approveAll}>
                {pending ? "Working…" : "Approve all drafts"}
              </Button>
            ) : null
          }
        />

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[170px] flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(0); }}
              placeholder="Search learner…"
              aria-label="Search report cards by learner"
              className="h-10 w-full rounded-[10px] border border-border bg-surface pl-9 pr-3 text-[13px] text-ink-950 outline-none focus:border-ink-950"
            />
          </div>
          <select value={cls} onChange={(e) => { setCls(e.target.value); setPage(0); }} aria-label="Filter by class" className={SELECT_CLS}>
            <option value="">All classes</option>
            {classNames.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          {cardStreams.length > 0 ? (
            <select value={stream} onChange={(e) => { setStream(e.target.value); setPage(0); }} aria-label="Filter by stream" className={SELECT_CLS}>
              <option value="">All streams</option>
              {cardStreams.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          ) : null}
          <select value={state} onChange={(e) => { setState(e.target.value); setPage(0); }} aria-label="Filter by state" className={SELECT_CLS}>
            <option value="">All states</option>
            <option value="draft">Draft</option>
            <option value="approved">Approved</option>
            <option value="issued">Issued</option>
          </select>
          <span className="numeral text-[11.5px] text-muted">{filtered.length} of {cards.length}</span>
        </div>

        {cards.length === 0 ? (
          <EmptyState title="No cards yet" body="Generate the first card on the right — choose a class, then the whole class or one learner." />
        ) : filtered.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-muted">No card matches those filters.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border">
                    {["Learner", "Class", "Term", "State", ""].map((h, i) => (
                      <th key={h || i} className={`py-2 pr-3 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted ${i === 4 ? "text-right" : ""}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.card_id} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-ink-950">{c.learner}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-[12.5px] text-ink-700">
                        {c.class_name ?? "—"}
                        {c.stream ? <span className="ml-1.5 rounded-full bg-paper-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted">{c.stream}</span> : null}
                      </td>
                      <td className="py-2.5 pr-3 text-[12.5px] text-muted">{c.term}</td>
                      <td className="py-2.5 pr-3">
                        <StatusPill tone={STATE_TONE[c.state] ?? "neutral"}>{c.state}</StatusPill>
                      </td>
                      <td className="py-2.5">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {c.state === "draft" && canApprove ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              className="min-h-[32px]"
                              disabled={pending}
                              onClick={() =>
                                start(async () => {
                                  const r = await approveReportCardAction({ cardId: c.card_id });
                                  setMsg(r.ok ? { ok: true, text: `Approved — ${c.learner}` } : { ok: false, text: r.error ?? "Failed" });
                                  if (r.ok) router.refresh();
                                })
                              }
                            >
                              Approve
                            </Button>
                          ) : null}
                          <a
                            href={`/print/report-card?cardId=${c.card_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-2.5 text-[12px] font-semibold text-ink-950 hover:bg-paper-100"
                          >
                            <Printer size={12} aria-hidden />
                            Print
                          </a>
                          {c.state === "draft" ? <CancelDraftButton cardId={c.card_id} learner={c.learner} /> : null}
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
                noun="cards"
                onPageChange={setPage}
                onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
              />
            </div>
          </>
        )}
        {msg ? (
          <p className={msg.ok ? "mt-2 text-[12.5px] text-ok" : "mt-2 text-[12.5px] text-danger"} role="status">{msg.text}</p>
        ) : null}
      </Card>

      <Card className="min-w-0 self-start">
        <CardHead title="Generate a card" sub="Marks, attendance, and the curriculum's own words and scale." />
        <div className="grid gap-3">
          <label className="grid gap-1">
            <span className="text-[12px] font-semibold text-ink-700">Class *</span>
            <select
              value={genClass}
              onChange={(e) => { setGenClass(e.target.value ? Number(e.target.value) : ""); setGenLearner(""); setMsg(null); }}
              className={INPUT_CLS}
            >
              <option value="">Choose a class…</option>
              {classes
                .filter((c) => Number(c.learners) > 0)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}{c.stream ? ` · ${c.stream}` : ""} ({c.learners})
                  </option>
                ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Who gets the card">
            {(["class", "one"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={genMode === mode}
                disabled={!genClass}
                onClick={() => setGenMode(mode)}
                className={`min-h-[38px] rounded-[10px] border px-3 text-[12.5px] font-semibold transition-colors disabled:opacity-40 ${
                  genMode === mode ? "border-ink-950 bg-ink-950 text-white" : "border-border bg-surface text-ink-700 hover:bg-paper-100"
                }`}
              >
                {mode === "class" ? "Whole class" : "One learner"}
              </button>
            ))}
          </div>

          {genMode === "one" ? (
            chosenClass ? (
              <div className="grid gap-1">
                <span className="text-[12px] font-semibold text-ink-700">Learner *</span>
                <FilteredLearnerSelect
                  learners={learnersInClass.map((l) => ({ id: l.id, name: l.name, class: l.cls, stream: l.stream }))}
                  value={genLearner}
                  onChange={setGenLearner}
                  lockedClass={chosenClass.name}
                  placeholder="Choose a learner…"
                />
              </div>
            ) : (
              <p className="rounded-[10px] border border-border bg-paper-50 px-3 py-2.5 text-[12px] text-muted">
                Choose a class above. The learner list then shows only that class.
              </p>
            )
          ) : (
            <p className="rounded-[10px] border border-border bg-paper-50 px-3 py-2.5 text-[12px] text-muted">
              {chosenClass
                ? `${learnersInClass.length} learners in ${chosenClass.name}. Learners with no marks this term are skipped.`
                : "Choose a class to see how many learners get a card."}
            </p>
          )}

          <Button variant="primary" disabled={pending || !genClass} onClick={generate}>
            {pending ? "Generating…" : genMode === "class" ? "Generate class cards" : "Generate one card"}
          </Button>
        </div>

        <div className="mt-4 border-t border-paper-200 pt-3">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">This term</p>
          <div className="mt-2 grid gap-2.5">
            <MeterRow label="Draft" value={coverage.counts.draft} total={Math.max(coverage.counts.draft + coverage.counts.approved + coverage.counts.issued, 1)} tone="warn" />
            <MeterRow label="Approved" value={coverage.counts.approved} total={Math.max(coverage.counts.draft + coverage.counts.approved + coverage.counts.issued, 1)} tone="ok" />
            <MeterRow label="Issued" value={coverage.counts.issued} total={Math.max(coverage.counts.draft + coverage.counts.approved + coverage.counts.issued, 1)} tone="ok" />
          </div>
        </div>
      </Card>
    </div>
  );
}

function MeterRow({ label, value, total, tone }: { label: string; value: number; total: number; tone: "ok" | "warn" }) {
  const p = pct(value, total);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-semibold text-ink-950">{label}</span>
        <span className="numeral text-[11.5px] text-muted">{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-paper-100">
        <div className={tone === "ok" ? "h-full rounded-full bg-ok" : "h-full rounded-full bg-warn"} style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

export type { Tab };
