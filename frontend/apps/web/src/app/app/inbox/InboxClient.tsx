"use client";

import { ArrowRight } from "lucide-react";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, Card, CardHead, Money, StatusPill, Wizard } from "@mandela/ui";
import { ButtonLink } from "@/components/ButtonLink";
import { FilteredStaffSelect, type StaffOption } from "@/components/FilteredStaffSelect";
import {
  decideApprovalAction,
  raiseApprovalAction,
  createTaskAction,
  completeTaskAction,
  type ApprovalRow,
  type TaskRow,
} from "@/lib/api";

/**
 * Approvals Inbox (36) + Tasks (37) — the client surfaces.
 * Approve/reject with a MANDATORY reason (law: no decision without words);
 * tasks close with one tap and every action is audited.
 */

const TYPE_LABELS: Record<string, string> = {
  "fee-waiver": "Fee waiver",
  purchase: "Purchase",
  leave: "Leave",
  "route-add": "Route addition",
  "write-off": "Write-off",
  other: "Other",
};

function AgeChip({ days }: { days: number }) {
  if (days >= 7) return <span className="rounded-pill bg-danger-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-danger">{days}d waiting</span>;
  if (days >= 3) return <span className="rounded-pill bg-warn-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-warn">{days}d waiting</span>;
  return <span className="rounded-pill bg-paper-100 px-2 py-0.5 font-mono text-[10px] text-ink-500">{days}d</span>;
}

const REQ_INPUT = "h-11 w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary";

export function RequestForm() {
  const router = useRouter();
  const [key, setKey] = useState(0);
  const [requestType, setRequestType] = useState("purchase");
  const [about, setAbout] = useState("");
  const [amount, setAmount] = useState("");

  async function submit(): Promise<string | null | { error: string }> {
    const amountCents = amount.trim() ? Math.round(Number(amount) * 100) : undefined;
    const r = await raiseApprovalAction({ requestType, about: about.trim(), amountCents });
    if (!r.ok) return { error: r.error ?? "Could not send the request" };
    const text = "Request raised — the approver sees it in the Inbox.";
    setAbout(""); setAmount(""); setRequestType("purchase");
    router.refresh();
    return text;
  }

  return (
    <Card>
      <CardHead title="Ask for a decision" sub="The other school leader reviews requests that need sign-off." />
      <Wizard
        key={key}
        doneTitle="Request raised"
        doneHint="The approver sees it in their Inbox."
        renderDoneActions={() => <Button size="sm" onClick={() => setKey((k) => k + 1)}>Make another request</Button>}
        steps={[
          {
            title: "Type of request",
            hint: "What are you asking for?",
            content: (
              <div className="grid grid-cols-2 gap-s2 sm:grid-cols-3">
                {Object.entries(TYPE_LABELS).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={requestType === k}
                    onClick={() => setRequestType(k)}
                    className={`flex min-h-12 items-center justify-center rounded-pill border px-3 text-center text-[12.5px] font-semibold transition-colors ${requestType === k ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-ink-700 hover:bg-paper-50"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ),
            answers: [{ label: "Type", value: TYPE_LABELS[requestType] ?? requestType }],
          },
          {
            title: "Details",
            hint: "Say what you need and, if there is money involved, the amount.",
            content: (
              <div className="grid gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-ink-700">What do you need? *</span>
                  <textarea rows={3} maxLength={200} className="w-full rounded-sm border border-border bg-surface px-3 py-2.5 text-[13px] text-ink-950 outline-none focus:border-primary" value={about} onChange={(e) => setAbout(e.target.value)} />
                </label>
                <label className="flex max-w-sm flex-col gap-1">
                  <span className="text-[12px] font-semibold text-ink-700">Amount (Ksh, optional)</span>
                  <span className="text-[11.5px] text-muted">Use 12500 or 12500.50.</span>
                  <input inputMode="decimal" maxLength={15} className={REQ_INPUT} value={amount} onChange={(e) => setAmount(e.target.value)} />
                </label>
              </div>
            ),
            validate: () => {
              if (about.trim().length < 3) return "Describe the request in at least 3 characters.";
              if (amount.trim() && !/^\d+(\.\d{1,2})?$/.test(amount.trim())) return "Enter a Ksh amount with up to 2 decimal places.";
              if (amount.trim() && !Number.isSafeInteger(Math.round(Number(amount) * 100))) return "Enter a smaller Ksh amount.";
              return null;
            },
            answers: [{ label: "Details", value: about }, { label: "Amount", value: amount ? `Ksh ${amount}` : "—" }],
          },
        ]}
        onConfirm={submit}
      />
    </Card>
  );
}

export function ApprovalsBoard({ pending, decided, canDecide }: {
  pending: ApprovalRow[];
  decided: ApprovalRow[];
  canDecide: boolean;
}) {
  const router = useRouter();
  const [pending_, start] = useTransition();
  const [deciding, setDeciding] = useState<{ row: ApprovalRow; decision: "approved" | "rejected" } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <Card>
      <CardHead
        title="Inbox"
        sub={canDecide ? "Approve or reject with a reason — the reason is the record." : "Your requests and their decisions appear here."}
      />
      {pending.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-ink-500">Nothing waiting. The queue is clear.</p>
      ) : (
        <div className="flex flex-col divide-y divide-paper-200">
          {pending.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 py-3.5">
              <div className="min-w-[220px] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[14px] font-semibold text-ink-950">{TYPE_LABELS[r.request_type] ?? r.request_type}</p>
                  <AgeChip days={r.age_days} />
                </div>
                <p className="mt-0.5 text-[12px] text-ink-500">
                  {r.requester} · {r.payload.about ?? "no subject"}
                </p>
                {r.payload.note ? <p className="mt-0.5 text-[12px] text-ink-700">{r.payload.note}</p> : null}
              </div>
              {typeof r.payload.amount_cents === "number" ? (
                <p className="numeral text-[15px] font-semibold text-ink-950"><Money cents={r.payload.amount_cents} /></p>
              ) : null}
              {canDecide && r.can_decide ? (
                <div className="flex gap-2">
                  <Button variant="primary" disabled={pending_} onClick={() => setDeciding({ row: r, decision: "approved" })}>Approve…</Button>
                  <Button variant="danger" disabled={pending_} onClick={() => setDeciding({ row: r, decision: "rejected" })}>Reject…</Button>
                </div>
              ) : (
                <StatusPill tone="neutral">awaiting {r.approver_role}</StatusPill>
              )}
            </div>
          ))}
        </div>
      )}

      {decided.length > 0 ? (
        <div className="mt-4 border-t border-paper-200 pt-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-500">Recent decisions</p>
          <div className="mt-2 flex flex-col gap-2">
            {decided.slice(0, 6).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <StatusPill tone={r.state === "approved" ? "ok" : "danger"}>{r.state}</StatusPill>
                <span className="font-semibold text-ink-950">{TYPE_LABELS[r.request_type] ?? r.request_type}</span>
                <span className="text-ink-500">{r.requester} · decided by {r.decided_by}</span>
                <span className="text-ink-700">“{r.decision_reason}”</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {msg ? <p className="mt-2 text-[12.5px] text-ink-700" role="status">{msg}</p> : null}
      {deciding ? (
        <DecisionDialog
          deciding={deciding}
          onClose={() => setDeciding(null)}
          onDone={(text) => {
            setDeciding(null);
            setMsg(text);
            router.refresh();
          }}
        />
      ) : null}
    </Card>
  );
}

function DecisionDialog({
  deciding,
  onClose,
  onDone,
}: {
  deciding: { row: ApprovalRow; decision: "approved" | "rejected" };
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
      <div
        className="fixed inset-0 z-50 grid place-items-center bg-ink-950/40 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="decision-dialog-title"
        aria-describedby="decision-dialog-description"
      >
      <div className="w-full max-w-md rounded bg-surface p-6 shadow-1">
        <p id="decision-dialog-title" className="font-display text-[17px] font-semibold text-ink-950">
          {deciding.decision === "approved" ? "Approve" : "Reject"} {TYPE_LABELS[deciding.row.request_type] ?? deciding.row.request_type}
        </p>
        <p id="decision-dialog-description" className="mt-1 text-[12.5px] text-ink-500">
          From {deciding.row.requester}. The reason becomes part of the permanent record — say why.
        </p>
        <label className="mt-4 flex flex-col gap-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-500">Reason (required)</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={500}
            autoFocus
            className="rounded-sm border border-paper-300 bg-surface px-3 py-2 text-[13.5px] text-ink-950"
            placeholder={deciding.decision === "approved" ? "e.g. Within this term's budget" : "e.g. Wait until Term 1 collections recover"}
          />
        </label>
        {error ? <p className="mt-2 text-[12.5px] text-danger" role="alert">{error}</p> : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            variant={deciding.decision === "approved" ? "primary" : "danger"}
            disabled={pending || reason.trim().length < 4}
            onClick={() =>
              start(async () => {
                const r = await decideApprovalAction({ id: deciding.row.id, decision: deciding.decision, reason: reason.trim() });
                if (r.ok) onDone(`${deciding.decision === "approved" ? "Approved" : "Rejected"} — reason recorded`);
                else setError(r.error ?? "Failed");
              })
            }
          >
            {deciding.decision === "approved" ? "Approve" : "Reject"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function TasksBoard({ open, done, canEdit, staff, staffUnavailable }: {
  open: TaskRow[];
  done: TaskRow[];
  canEdit: boolean;
  staff: StaffOption[];
  staffUnavailable: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function complete(t: TaskRow, state: "done" | "cancelled") {
    if (!canEdit) return;
    start(async () => {
      const r = await completeTaskAction({ id: t.id, state });
      setMsg(r.ok ? (state === "done" ? "Task done" : "Task cancelled") : r.error ?? "Failed");
      if (r.ok) router.refresh();
    });
  }

  const overdue = open.filter((t) => t.days_left !== null && t.days_left < 0);

  return (
    <Card>
      <CardHead
        title="Tasks & follow-ups"
        sub="The operating rhythm — chased defaulters, renewals, KEMIS gaps, term-close steps, plus anything you add."
      />
      {overdue.length > 0 ? (
        <p className="mb-3 rounded-sm bg-red-50 px-3 py-2 text-[12.5px] font-semibold text-danger">
          {overdue.length} {overdue.length === 1 ? "task is" : "tasks are"} overdue.
        </p>
      ) : null}
      <div className="flex flex-col divide-y divide-paper-200">
        {open.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-[220px] flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[14px] font-semibold text-ink-950">{t.title}</p>
                {t.source !== "manual" ? (
                  <span className="rounded-pill bg-paper-100 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-ink-500">{t.source}</span>
                ) : null}
                {t.days_left !== null ? (
                  t.days_left < 0 ? (
                    <span className="rounded-pill bg-danger-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-danger">{-t.days_left}d overdue</span>
                  ) : t.days_left <= 7 ? (
                    <span className="rounded-pill bg-warn-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-warn">due in {t.days_left}d</span>
                  ) : (
                    <span className="rounded-pill bg-paper-100 px-2 py-0.5 font-mono text-[10px] text-ink-500">due {t.due_on}</span>
                  )
                ) : null}
              </div>
              {t.detail ? <p className="mt-0.5 text-[12px] text-ink-500">{t.detail}</p> : null}
              {t.assignee ? <p className="mt-0.5 text-[11.5px] text-ink-500">assigned to {t.assignee}</p> : null}
            </div>
            {t.source_link ? (
              <ButtonLink href={t.source_link} variant="ghost" size="md" className="shrink-0">
                Open task
                <ArrowRight aria-hidden size={14} strokeWidth={2} className="inline align-[-2px]" />
              </ButtonLink>
            ) : null}
            {canEdit ? (
              <div className="flex gap-2">
                <Button variant="secondary" disabled={pending} onClick={() => complete(t, "done")}>Done</Button>
                <Button variant="ghost" disabled={pending} onClick={() => complete(t, "cancelled")}>Drop</Button>
              </div>
            ) : null}
          </div>
        ))}
        {open.length === 0 ? <p className="py-6 text-center text-[13px] text-ink-500">No open tasks. Enjoy the quiet.</p> : null}
      </div>

      <TaskForm staff={staff} canEdit={canEdit} staffUnavailable={staffUnavailable} />

      {done.length > 0 ? (
        <div className="mt-4 border-t border-paper-200 pt-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-500">Closed in the last 7 days</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {done.map((t) => (
              <span key={t.id} className="rounded-pill bg-paper-100 px-3 py-1 text-[12px] text-ink-700">
                {t.state === "cancelled" ? "Cancelled · " : "Done · "}{t.title}
              </span>
            ))}
          </div>
        </div>
      ) : null}
      {msg ? <p className="mt-2 text-[12.5px] text-ink-700" role="status">{msg}</p> : null}
    </Card>
  );
}

function TaskForm({ staff, canEdit, staffUnavailable }: {
  staff: StaffOption[];
  canEdit: boolean;
  staffUnavailable: boolean;
}) {
  const router = useRouter();
  const [key, setKey] = useState(0);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueOn, setDueOn] = useState("");
  if (!canEdit) return null;

  async function submit(): Promise<string | null | { error: string }> {
    const r = await createTaskAction({ title: title.trim(), detail: detail.trim() || undefined, assigneeId: assigneeId || undefined, dueOn: dueOn || undefined });
    if (!r.ok) return { error: r.error ?? "Could not add the task" };
    const text = `Task added: ${title.trim()}`;
    setTitle(""); setDetail(""); setAssigneeId(""); setDueOn("");
    router.refresh();
    return text;
  }

  return (
    <div className="mt-4 border-t border-paper-200 pt-4">
      {staffUnavailable ? <p className="mb-2 text-[12px] text-muted" role="status">Staff names are unavailable. You can still add an unassigned task.</p> : null}
      <Wizard
        key={key}
        doneTitle="Task added"
        doneHint="It appears in the open task list."
        renderDoneActions={() => <Button size="sm" onClick={() => setKey((k) => k + 1)}>Add another task</Button>}
        steps={[
          {
            title: "Task",
            hint: "What needs doing?",
            content: (
              <div className="grid gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-ink-700">New task *</span>
                  <input minLength={3} maxLength={160} className={REQ_INPUT} value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-ink-700">Details (optional)</span>
                  <textarea rows={2} maxLength={300} className="w-full rounded-sm border border-border bg-surface px-3 py-2 text-[13px] text-ink-950 outline-none focus:border-primary" value={detail} onChange={(e) => setDetail(e.target.value)} />
                </label>
              </div>
            ),
            validate: () => (title.trim().length < 3 ? "Task title needs at least 3 characters." : null),
            answers: [{ label: "Task", value: title }, { label: "Details", value: detail || "—" }],
          },
          {
            title: "Assignee & due date",
            hint: "Who should do it, and by when?",
            content: (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-ink-700">Assignee</span>
                  <FilteredStaffSelect staff={staff} value={assigneeId} onChange={setAssigneeId} placeholder="Anyone" size="touch" />
                </div>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-ink-700">Due</span>
                  <input type="date" className={REQ_INPUT} value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
                </label>
              </div>
            ),
            answers: [{ label: "Assignee", value: staff.find((s) => s.id === assigneeId)?.name ?? "Anyone" }, { label: "Due", value: dueOn || "—" }],
          },
        ]}
        onConfirm={submit}
      />
    </div>
  );
}
