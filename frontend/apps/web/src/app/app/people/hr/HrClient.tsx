"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Search } from "lucide-react";
import { Button, Card, CardHead, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { raiseLeaveAction, decideLeaveAction, type HrData } from "@/lib/api";

const KIND_LABEL: Record<string, string> = {
  annual: "Annual",
  sick: "Sick",
  maternity: "Maternity",
  paternity: "Paternity",
  compassionate: "Compassionate",
  other: "Other",
};

const INPUT_CLS =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";

function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
}

export function HrClient({
  data,
  staff,
  canDecide,
}: {
  data: HrData;
  staff: { id: string; name: string; role: string }[];
  canDecide: boolean;
}) {
  const router = useRouter();
  const [deciding, setDeciding] = useState<{ id: string; name: string; approve: boolean } | null>(null);
  const [q, setQ] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  const filteredBalances = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.balances.filter((b) => {
      if (kindFilter && b.kind !== kindFilter) return false;
      if (term && !`${b.staff_name} ${b.kind}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [data.balances, q, kindFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filteredBalances.length / pageSize) - 1));
  const visibleBalances = filteredBalances.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function exportBalancesCsv() {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const head = ["Staff", "Kind", "Taken", "Entitlement", "Remaining"];
    const body = filteredBalances.map((b) => [
      b.staff_name,
      KIND_LABEL[b.kind] ?? b.kind,
      String(b.taken),
      String(b.entitlement),
      String(Math.max(0, b.entitlement - b.taken)),
    ]);
    const csv = `\uFEFF${[head, ...body].map((row) => row.map(esc).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leave-entitlements-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast({ tone: "ok", title: "Leave CSV exported", body: `${filteredBalances.length} entitlement row(s) exported.` });
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.8fr)]">
        <div className="grid gap-3.5">
          <Card>
            <CardHead
              title="Awaiting decision"
              sub={
                canDecide
                  ? "Approve or reject with a mandatory audit reason"
                  : "Leadership decides; you see the queue"
              }
              action={
                <StatusPill tone={data.pending.length > 0 ? "warn" : "ok"}>
                  {data.pending.length} pending
                </StatusPill>
              }
            />
            {data.pending.length === 0 ? (
              <p className="py-3 text-[13px] text-muted">Nothing waiting — the queue is clear.</p>
            ) : (
              <div className="flex flex-col divide-y divide-paper-200">
                {data.pending.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-[200px] flex-1">
                      <p className="text-[13.5px] font-semibold text-ink-950">
                        {l.staff_name}{" "}
                        <span className="font-normal text-muted">· {KIND_LABEL[l.kind] ?? l.kind}</span>
                      </p>
                      <p className="text-[12px] text-muted">
                        {fmt(l.starts_on)} → {fmt(l.ends_on)} · {l.days} day{l.days === 1 ? "" : "s"}
                        {l.reason ? ` · “${l.reason}”` : ""}
                      </p>
                    </div>
                    {canDecide ? (
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          variant="primary"
                          className="min-h-[34px] whitespace-nowrap"
                          onClick={() => setDeciding({ id: l.id, name: l.staff_name, approve: true })}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="min-h-[34px] whitespace-nowrap"
                          onClick={() => setDeciding({ id: l.id, name: l.staff_name, approve: false })}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : (
                      <StatusPill tone="warn">pending</StatusPill>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="grid gap-3.5 md:grid-cols-2">
            <Card>
              <CardHead title="Out today" sub="Approved leave covering today" />
              {data.onLeaveToday.length === 0 ? (
                <p className="py-2 text-[13px] text-muted">Everyone in today.</p>
              ) : (
                <div className="flex flex-col divide-y divide-paper-200">
                  {data.onLeaveToday.map((l) => (
                    <div key={l.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                      <p className="text-[13px] font-semibold text-ink-950">{l.staff_name}</p>
                      <p className="text-[12px] text-muted">
                        {KIND_LABEL[l.kind] ?? l.kind} · back {fmt(l.ends_on)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHead title="Recent decisions" sub="Who decided what, and why" />
              {data.recent.length === 0 ? (
                <p className="py-2 text-[13px] text-muted">No decisions yet.</p>
              ) : (
                <div className="flex max-h-60 flex-col divide-y divide-paper-200 overflow-y-auto pr-0.5">
                  {data.recent.map((l) => (
                    <div key={l.id} className="py-2 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-semibold text-ink-950">
                          {l.staff_name} · {KIND_LABEL[l.kind] ?? l.kind}
                        </p>
                        <StatusPill tone={l.state === "approved" ? "ok" : l.state === "rejected" ? "danger" : "neutral"}>
                          {l.state}
                        </StatusPill>
                      </div>
                      <p className="text-[11.5px] text-muted">
                        {fmt(l.starts_on)} → {fmt(l.ends_on)} · {l.days}d
                        {l.decision_reason ? ` · “${l.decision_reason}”` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card>
            <CardHead
              title="Leave entitlements"
              sub="Approved days this calendar year against school policy"
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={filteredBalances.length === 0}
                  onClick={exportBalancesCsv}
                  className="min-h-[32px] whitespace-nowrap"
                >
                  <Download size={13} className="mr-1.5" />
                  Export CSV
                </Button>
              }
            />
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[{ key: "", label: "All kinds" }, ...Object.entries(KIND_LABEL).map(([key, label]) => ({ key, label }))].map(
                  (chip) => (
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
                  ),
                )}
              </div>
              <div className="relative w-full sm:w-52">
                <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search staff…"
                  aria-label="Search leave entitlements"
                  className="h-9 w-full rounded-[10px] border border-border bg-surface pl-8 pr-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border">
                    {["Staff", "Kind", "Taken", "Entitlement", "Usage"].map((h) => (
                      <th key={h} className="microlabel px-2.5 pb-2 pt-1 text-left">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleBalances.map((b) => {
                    const pct = b.entitlement > 0 ? Math.min(100, Math.round((b.taken / b.entitlement) * 100)) : 0;
                    return (
                      <tr key={`${b.staff_id}-${b.kind}`} className="border-b border-paper-200 last:border-0 hover:bg-paper-50">
                        <td className="px-2.5 py-2 font-semibold text-ink-950">{b.staff_name}</td>
                        <td className="px-2.5 py-2 text-ink-700">{KIND_LABEL[b.kind] ?? b.kind}</td>
                        <td className="numeral px-2.5 py-2 text-ink-950">{b.taken}</td>
                        <td className="numeral px-2.5 py-2 text-ink-700">{b.entitlement}</td>
                        <td className="w-[140px] px-2.5 py-2">
                          <div className="h-2 w-full rounded-full bg-paper-200">
                            <div
                              className={`h-2 rounded-full ${pct >= 90 ? "bg-danger" : pct >= 60 ? "bg-warn" : "bg-pine-700"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredBalances.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-2.5 py-4 text-center text-[13px] text-muted">
                        No entitlement rows match that filter.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <TablePaginationBar
              total={filteredBalances.length}
              page={safePage}
              pageSize={pageSize}
              noun="rows"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(0);
              }}
            />
          </Card>
        </div>

        <RaiseForm
          staff={staff}
          onDone={(text) => {
            notifyToast({ tone: "ok", title: "Leave request raised", body: text });
            router.refresh();
          }}
        />
      </div>

      {deciding ? (
        <DecideDialog
          target={deciding}
          onClose={() => setDeciding(null)}
          onDone={(text) => {
            notifyToast({
              tone: "ok",
              title: deciding.approve ? "Leave approved" : "Leave rejected",
              body: text,
            });
            setDeciding(null);
            router.refresh();
          }}
        />
      ) : null}
    </>
  );
}

function RaiseForm({
  staff,
  onDone,
}: {
  staff: { id: string; name: string; role: string }[];
  onDone: (text: string) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [staffId, setStaffId] = useState("");
  const [kind, setKind] = useState("annual");
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [reason, setReason] = useState("");

  const submit = () => {
    setErr(null);
    if (!startsOn || !endsOn) return setErr("Pick the first and last day.");
    if (endsOn < startsOn) return setErr("Leave cannot end before it starts.");
    start(async () => {
      const r = await raiseLeaveAction({
        staffId: staffId || undefined,
        kind,
        startsOn,
        endsOn,
        reason: reason.trim(),
      });
      if (r && "error" in r && r.error) {
        setErr(r.error);
        notifyToast({ tone: "danger", title: "Could not raise leave", body: r.error });
        return;
      }
      setStartsOn("");
      setEndsOn("");
      setReason("");
      onDone("Added to the decision queue.");
    });
  };

  return (
    <Card className="self-start">
      <CardHead
        title="Raise a leave request"
        sub="Leave staff empty to raise for yourself; leaders decide in the queue"
      />
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        <div>
          <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="hr-staff">
            Staff member
          </label>
          <select id="hr-staff" value={staffId} onChange={(e) => setStaffId(e.target.value)} className={INPUT_CLS}>
            <option value="">Myself</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.role})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="hr-kind">
            Kind
          </label>
          <select id="hr-kind" value={kind} onChange={(e) => setKind(e.target.value)} className={INPUT_CLS}>
            {Object.entries(KIND_LABEL).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="hr-from">
              First day *
            </label>
            <input
              id="hr-from"
              type="date"
              value={startsOn}
              onChange={(e) => setStartsOn(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="hr-to">
              Last day *
            </label>
            <input
              id="hr-to"
              type="date"
              value={endsOn}
              onChange={(e) => setEndsOn(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="hr-why">
            Reason
          </label>
          <input
            id="hr-why"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why the leave is needed"
            className={INPUT_CLS}
          />
        </div>
        {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
        <Button type="submit" variant="primary" className="min-h-[38px]" disabled={pending}>
          {pending ? "Raising…" : "Raise request"}
        </Button>
      </form>
    </Card>
  );
}

function DecideDialog({
  target,
  onClose,
  onDone,
}: {
  target: { id: string; name: string; approve: boolean };
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const submit = () => {
    setErr(null);
    if (reason.trim().length < 4) return setErr("A reason is mandatory — even for approvals.");
    start(async () => {
      const r = await decideLeaveAction({ id: target.id, approve: target.approve, reason: reason.trim() });
      if (r && "error" in r && r.error) {
        setErr(r.error);
        return;
      }
      onDone(`${target.name}'s leave ${target.approve ? "approved" : "rejected"} — recorded on the audit trail.`);
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Decide leave"
    >
      <div className="w-full max-w-[480px] rounded-[16px] border border-border bg-surface p-5 shadow-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">{target.approve ? "Approve" : "Reject"} leave</p>
            <p className="font-display text-xl font-bold text-ink-950">{target.name}</p>
            <p className="text-[12px] text-muted">The reason is stored with the decision on the audit trail.</p>
          </div>
          <Button variant="ghost" size="sm" className="min-h-[32px]" onClick={onClose}>
            Close
          </Button>
        </div>
        <form
          className="mt-4 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          noValidate
        >
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="hr-decide">
              Decision reason *
            </label>
            <input
              id="hr-decide"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={target.approve ? "e.g. Cover arranged with Mr. Otieno" : "e.g. Term week — no cover available"}
              className={INPUT_CLS}
            />
          </div>
          {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
          <div className="flex items-center gap-2 pt-1">
            <Button
              type="submit"
              variant={target.approve ? "primary" : "ghost"}
              className="min-h-[36px]"
              disabled={pending}
            >
              {pending ? "Deciding…" : target.approve ? "Approve leave" : "Reject leave"}
            </Button>
            <Button type="button" variant="ghost" className="min-h-[36px]" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
