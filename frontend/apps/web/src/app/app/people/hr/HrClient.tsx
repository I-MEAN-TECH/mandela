"use client";

import { useMemo, useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Download, Search, XCircle } from "lucide-react";
import { Button, Card, CardHead, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { raiseLeaveAction, decideLeaveAction, editLeaveAction, cancelLeaveAction, updateLeaveRuleAction, getStaffAttendance, markStaffAttendanceAction, getStaffNotifications, markStaffNotificationsReadAction, type HrData, type StaffAttendanceRow, type StaffNotification, type LeaveRow } from "@/lib/api";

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
  canManageRules,
}: {
  data: HrData;
  staff: { id: string; name: string; role: string; department: string | null }[];
  canDecide: boolean;
  canManageRules: boolean;
}) {
  const router = useRouter();
  const [deciding, setDeciding] = useState<{ id: string; name: string; approve: boolean } | null>(null);
  const [cancelling, setCancelling] = useState<{ id: string; name: string } | null>(null);
  const [editing, setEditing] = useState<LeaveRow | null>(null);
  const [ruleDraft, setRuleDraft] = useState<Record<string, { days: number; note: string }>>(() =>
    Object.fromEntries(data.rules.map((r) => [r.kind, { days: r.days, note: r.note ?? "" }])),
  );
  const [savingRule, setSavingRule] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  // Staff attendance
  const [attDay, setAttDay] = useState(new Date().toISOString().slice(0, 10));
  const [attRows, setAttRows] = useState<StaffAttendanceRow[]>([]);
  const [attLoading, setAttLoading] = useState(false);
  const [attMarks, setAttMarks] = useState<Record<string, string>>({});
  const [savingAtt, setSavingAtt] = useState(false);

  // Notifications
  const [notifs, setNotifs] = useState<StaffNotification[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAttLoading(true);
    getStaffAttendance(attDay)
      .then((r) => {
        if (cancelled) return;
        if ("rows" in r) {
          setAttRows(r.rows);
          const m: Record<string, string> = {};
          for (const row of r.rows) m[row.staff_id] = row.mark ?? "present";
          setAttMarks(m);
        }
      })
      .finally(() => { if (!cancelled) setAttLoading(false); });
    return () => { cancelled = true; };
  }, [attDay]);

  useEffect(() => {
    let cancelled = false;
    setLoadingNotifs(true);
    getStaffNotifications()
      .then((r) => { if (!cancelled && "rows" in r) setNotifs(r.rows); })
      .finally(() => { if (!cancelled) setLoadingNotifs(false); });
    return () => { cancelled = true; };
  }, []);

  const filteredBalances = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.balances.filter((b) => {
      if (kindFilter && b.kind !== kindFilter) return false;
      if (term && !`${b.staff_name} ${b.kind}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [data.balances, q, kindFilter]);

  const filteredRecent = useMemo(() => {
    return data.recent.filter((l) => {
      if (kindFilter && l.kind !== kindFilter) return false;
      if (fromDate && l.starts_on < fromDate) return false;
      if (toDate && l.ends_on > toDate) return false;
      return true;
    });
  }, [data.recent, kindFilter, fromDate, toDate]);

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
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/app/people/staff/${l.staff_id}`}
                        className="inline-flex min-h-[34px] items-center rounded-[8px] px-2 text-[11.5px] font-semibold text-pine-700 hover:bg-paper-100 sm:min-h-[32px]"
                      >
                        View
                      </Link>
                      {canDecide ? (
                        <>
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
                        </>
                      ) : (
                        <StatusPill tone="warn">pending</StatusPill>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="min-h-[34px] whitespace-nowrap"
                        onClick={() => setEditing(l)}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="min-h-[34px] whitespace-nowrap text-muted"
                        onClick={() => setCancelling({ id: l.id, name: l.staff_name })}
                      >
                        Cancel
                      </Button>
                    </div>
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
                      <Link href={`/app/people/staff/${l.staff_id}`} className="text-[13px] font-semibold text-ink-950 hover:underline">
                        {l.staff_name}
                      </Link>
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
                  {filteredRecent.map((l) => (
                    <div key={l.id} className="py-2 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/app/people/staff/${l.staff_id}`} className="text-[13px] font-semibold text-ink-950 hover:underline">
                          {l.staff_name}
                        </Link>
                        <div className="flex items-center gap-1.5">
                          <StatusPill tone={l.state === "approved" ? "ok" : l.state === "rejected" ? "danger" : l.state === "cancelled" ? "neutral" : "neutral"}>
                            {l.state}
                          </StatusPill>
                          {l.state === "approved" && l.starts_on > new Date().toISOString().slice(0, 10) ? (
                            <Button size="sm" variant="ghost" className="min-h-[28px] whitespace-nowrap text-[11px] text-muted" onClick={() => setCancelling({ id: l.id, name: l.staff_name })}>
                              Cancel
                            </Button>
                          ) : null}
                        </div>
                      </div>
                      <p className="text-[11.5px] text-muted">
                        {KIND_LABEL[l.kind] ?? l.kind} · {fmt(l.starts_on)} → {fmt(l.ends_on)} · {l.days}d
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
              <div className="flex items-center gap-1.5">
                <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950" />
                <span className="text-[12px] text-muted">to</span>
                <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} aria-label="To date" className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950" />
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
                        <td className="px-2.5 py-2 font-semibold text-ink-950">
                          <Link href={`/app/people/staff/${b.staff_id}`} className="hover:underline">
                            {b.staff_name}
                          </Link>
                        </td>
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

          {/* Staff attendance */}
          <Card>
            <CardHead
              title="Staff attendance"
              sub={`Mark who is in today — ${attDay}`}
              action={
                <input
                  type="date"
                  value={attDay}
                  onChange={(e) => setAttDay(e.target.value)}
                  className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950"
                />
              }
            />
            {attLoading ? (
              <p className="py-2 text-[13px] text-muted">Loading…</p>
            ) : attRows.length === 0 ? (
              <p className="py-2 text-[13px] text-muted">No active staff.</p>
            ) : (
              <div className="grid gap-1.5">
                {attRows.map((r) => (
                  <div key={r.staff_id} className="flex items-center justify-between gap-2 border-b border-paper-200 py-1.5 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-ink-950">{r.staff_name}</p>
                      <p className="text-[11.5px] text-muted">{r.role}</p>
                    </div>
                    <select
                      value={attMarks[r.staff_id] ?? "present"}
                      onChange={(e) => setAttMarks((m) => ({ ...m, [r.staff_id]: e.target.value }))}
                      className="h-9 rounded-[10px] border border-border bg-surface px-2 text-[12px] text-ink-950 outline-none focus:border-ink-950"
                    >
                      <option value="present">Present</option>
                      <option value="absent">Absent</option>
                      <option value="late">Late</option>
                      <option value="on_leave">On leave</option>
                    </select>
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="primary"
                  className="mt-2 min-h-[36px]"
                  disabled={savingAtt}
                  onClick={() => {
                    setSavingAtt(true);
                    markStaffAttendanceAction({
                      day: attDay,
                      marks: attRows.map((r) => ({ staffId: r.staff_id, mark: attMarks[r.staff_id] ?? "present" })),
                    })
                      .then((res) => {
                        if (res && "error" in res && res.error) {
                          notifyToast({ tone: "danger", title: "Could not save attendance", body: res.error });
                          return;
                        }
                        notifyToast({ tone: "ok", title: "Attendance saved", body: `${attRows.length} staff marked.` });
                        router.refresh();
                      })
                      .finally(() => setSavingAtt(false));
                  }}
                >
                  {savingAtt ? "Saving…" : "Save attendance"}
                </Button>
              </div>
            )}
          </Card>

          {/* Notifications */}
          <Card>
            <CardHead
              title="Notifications"
              sub="In-app notices from leave decisions"
              action={
                <Button
                  size="sm"
                  variant="ghost"
                  className="min-h-[32px]"
                  onClick={() => {
                    markStaffNotificationsReadAction().then(() => {
                      setNotifs((ns) => ns.map((n) => ({ ...n, read_at: n.read_at ?? new Date().toISOString() })));
                      notifyToast({ tone: "ok", title: "Marked as read" });
                    });
                  }}
                >
                  Mark all read
                </Button>
              }
            />
            {loadingNotifs ? (
              <p className="py-2 text-[13px] text-muted">Loading…</p>
            ) : notifs.length === 0 ? (
              <p className="py-2 text-[13px] text-muted">No notifications yet.</p>
            ) : (
              <div className="flex max-h-48 flex-col divide-y divide-paper-200 overflow-y-auto">
                {notifs.map((n) => (
                  <div key={n.id} className="py-2 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-ink-950">{n.title}</p>
                      {!n.read_at ? <span className="h-2 w-2 rounded-full bg-pine-700" aria-label="unread" /> : null}
                    </div>
                    <p className="text-[11.5px] text-muted">{n.body}</p>
                    <p className="text-[10.5px] text-muted">{new Date(n.created_at).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Leave calendar (current month) */}
          <Card>
            <CardHead title="Leave calendar" sub="Approved leave covering each day this month" />
            <LeaveCalendar leaves={data.onLeaveToday.concat(data.recent.filter((l) => l.state === "approved"))} />
          </Card>

          {canManageRules ? (
            <Card>
              <CardHead title="Leave entitlements (rules)" sub="Days per year per kind — edited by admin only" />
              <div className="grid gap-2">
                {data.rules.map((r) => (
                  <div key={r.kind} className="flex flex-wrap items-center gap-2 border-b border-paper-200 py-2 last:border-0">
                    <span className="min-w-[120px] text-[13px] font-semibold text-ink-950">{KIND_LABEL[r.kind] ?? r.kind}</span>
                    <input
                      type="number"
                      min={0}
                      max={365}
                      value={ruleDraft[r.kind]?.days ?? r.days}
                      onChange={(e) =>
                        setRuleDraft((d) => ({
                          ...d,
                          [r.kind]: { days: Number(e.target.value), note: d[r.kind]?.note ?? r.note ?? "" },
                        }))
                      }
                      className="h-9 w-20 rounded-[10px] border border-border bg-surface px-2 text-[13px] text-ink-950 outline-none focus:border-ink-950"
                    />
                    <span className="text-[12px] text-muted">days</span>
                    <input
                      value={ruleDraft[r.kind]?.note ?? r.note ?? ""}
                      onChange={(e) =>
                        setRuleDraft((d) => ({
                          ...d,
                          [r.kind]: { days: d[r.kind]?.days ?? r.days, note: e.target.value },
                        }))
                      }
                      placeholder="Note"
                      className="h-9 min-w-[180px] flex-1 rounded-[10px] border border-border bg-surface px-2 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={savingRule === r.kind}
                      onClick={async () => {
                        setSavingRule(r.kind);
                        const res = await updateLeaveRuleAction({
                          kind: r.kind,
                          days: ruleDraft[r.kind]?.days ?? r.days,
                          note: ruleDraft[r.kind]?.note ?? r.note ?? null,
                        });
                        setSavingRule(null);
                        if (res && "error" in res && res.error) {
                          notifyToast({ tone: "danger", title: "Could not update rule", body: res.error });
                          return;
                        }
                        notifyToast({ tone: "ok", title: "Rule updated", body: `${KIND_LABEL[r.kind] ?? r.kind} entitlement saved.` });
                        router.refresh();
                      }}
                      className="min-h-[32px] whitespace-nowrap"
                    >
                      {savingRule === r.kind ? "Saving…" : "Save"}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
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

      {cancelling ? (
        <CancelDialog
          target={cancelling}
          onClose={() => setCancelling(null)}
          onDone={(text) => {
            notifyToast({ tone: "ok", title: "Leave cancelled", body: text });
            setCancelling(null);
            router.refresh();
          }}
        />
      ) : null}

      {editing ? (
        <EditLeaveDialog
          target={editing}
          staff={staff}
          onClose={() => setEditing(null)}
          onDone={(text) => {
            notifyToast({ tone: "ok", title: "Leave updated", body: text });
            setEditing(null);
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
  staff: { id: string; name: string; role: string; department: string | null }[];
  onDone: (text: string) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [staffId, setStaffId] = useState("");
  const [staffSearch, setStaffSearch] = useState("");
  const [staffRoleFilter, setStaffRoleFilter] = useState("");
  const [staffDeptFilter, setStaffDeptFilter] = useState("");
  const [kind, setKind] = useState("annual");
  const [coverStaffId, setCoverStaffId] = useState("");
  const [coverSearch, setCoverSearch] = useState("");
  const [coverRoleFilter, setCoverRoleFilter] = useState("");
  const [coverDeptFilter, setCoverDeptFilter] = useState("");

  const roles = useMemo(() => Array.from(new Set(staff.map((s) => s.role))).sort(), [staff]);
  const departments = useMemo(() => { const set = new Set<string>(); for (const s of staff) if (s.department) set.add(s.department); return Array.from(set).sort(); }, [staff]);

  const filteredStaff = useMemo(() => {
    const term = staffSearch.trim().toLowerCase();
    return staff.filter((s) => {
      if (staffRoleFilter && s.role !== staffRoleFilter) return false;
      if (staffDeptFilter && s.department !== staffDeptFilter) return false;
      if (term && !`${s.name} ${s.role} ${s.department ?? ""}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [staff, staffSearch, staffRoleFilter, staffDeptFilter]);

  const filteredCover = useMemo(() => {
    const term = coverSearch.trim().toLowerCase();
    return staff.filter((s) => {
      if (coverRoleFilter && s.role !== coverRoleFilter) return false;
      if (coverDeptFilter && s.department !== coverDeptFilter) return false;
      if (term && !`${s.name} ${s.role} ${s.department ?? ""}`.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [staff, coverSearch, coverRoleFilter, coverDeptFilter]);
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
        coverStaffId: coverStaffId || null,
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
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="search"
              value={staffSearch}
              onChange={(e) => setStaffSearch(e.target.value)}
              placeholder="Search staff…"
              aria-label="Search staff"
              className={INPUT_CLS}
            />
            <select value={staffRoleFilter} onChange={(e) => setStaffRoleFilter(e.target.value)} className={INPUT_CLS} aria-label="Filter by role">
              <option value="">All roles</option>
              {roles.map((r) => (<option key={r} value={r}>{r}</option>))}
            </select>
            <select value={staffDeptFilter} onChange={(e) => setStaffDeptFilter(e.target.value)} className={INPUT_CLS} aria-label="Filter by department">
              <option value="">All departments</option>
              {departments.map((d) => (<option key={d} value={d}>{d}</option>))}
            </select>
          </div>
          <select id="hr-staff" value={staffId} onChange={(e) => setStaffId(e.target.value)} className={INPUT_CLS}>
            <option value="">Myself</option>
            {filteredStaff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.role}){s.department ? ` · ${s.department}` : ""}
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
        <div>
          <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="hr-cover">
            Cover staff member
          </label>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input type="search" value={coverSearch} onChange={(e) => setCoverSearch(e.target.value)} placeholder="Search staff…" aria-label="Search cover staff" className={INPUT_CLS} />
            <select value={coverRoleFilter} onChange={(e) => setCoverRoleFilter(e.target.value)} className={INPUT_CLS} aria-label="Filter by role">
              <option value="">All roles</option>
              {roles.map((r) => (<option key={r} value={r}>{r}</option>))}
            </select>
            <select value={coverDeptFilter} onChange={(e) => setCoverDeptFilter(e.target.value)} className={INPUT_CLS} aria-label="Filter by department">
              <option value="">All departments</option>
              {departments.map((d) => (<option key={d} value={d}>{d}</option>))}
            </select>
          </div>
          <select id="hr-cover" value={coverStaffId} onChange={(e) => setCoverStaffId(e.target.value)} className={INPUT_CLS}>
            <option value="">None</option>
            {filteredCover.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.role}){s.department ? ` · ${s.department}` : ""}
              </option>
            ))}
          </select>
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

function CancelDialog({
  target,
  onClose,
  onDone,
}: {
  target: { id: string; name: string };
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  const submit = () => {
    setErr(null);
    if (reason.trim().length < 4) return setErr("A reason is mandatory to cancel leave.");
    start(async () => {
      const r = await cancelLeaveAction({ id: target.id, reason: reason.trim() });
      if (r && "error" in r && r.error) {
        setErr(r.error);
        return;
      }
      onDone(`${target.name}'s leave cancelled — recorded on the audit trail.`);
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Cancel leave"
    >
      <div className="w-full max-w-[480px] rounded-[16px] border border-border bg-surface p-5 shadow-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Cancel leave</p>
            <p className="font-display text-xl font-bold text-ink-950">{target.name}</p>
            <p className="text-[12px] text-muted">The reason is stored with the cancellation on the audit trail.</p>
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
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="hr-cancel">
              Reason *
            </label>
            <input
              id="hr-cancel"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Plans changed — no longer needed"
              className={INPUT_CLS}
            />
          </div>
          {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" variant="ghost" className="min-h-[36px]" disabled={pending}>
              {pending ? "Cancelling…" : "Cancel leave"}
            </Button>
            <Button type="button" variant="ghost" className="min-h-[36px]" onClick={onClose}>
              Keep it
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditLeaveDialog({
  target,
  staff,
  onClose,
  onDone,
}: {
  target: LeaveRow;
  staff: { id: string; name: string; role: string; department: string | null }[];
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [startsOn, setStartsOn] = useState(target.starts_on);
  const [endsOn, setEndsOn] = useState(target.ends_on);
  const [reason, setReason] = useState(target.reason ?? "");
  const [coverStaffId, setCoverStaffId] = useState("");

  const submit = () => {
    setErr(null);
    if (!startsOn || !endsOn) return setErr("Pick the first and last day.");
    if (endsOn < startsOn) return setErr("Leave cannot end before it starts.");
    start(async () => {
      const r = await editLeaveAction({
        id: target.id,
        startsOn,
        endsOn,
        reason: reason.trim(),
        coverStaffId: coverStaffId || null,
      });
      if (r && "error" in r && r.error) {
        setErr(r.error);
        return;
      }
      onDone(`${target.staff_name}'s leave updated — recorded on the audit trail.`);
    });
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink-950/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit leave"
    >
      <div className="w-full max-w-[520px] rounded-[16px] border border-border bg-surface p-5 shadow-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="microlabel">Edit leave</p>
            <p className="font-display text-xl font-bold text-ink-950">{target.staff_name}</p>
            <p className="text-[12px] text-muted">Only pending requests can be edited.</p>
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
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="el-from">
                First day *
              </label>
              <input id="el-from" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={INPUT_CLS} />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="el-to">
                Last day *
              </label>
              <input id="el-to" type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={INPUT_CLS} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="el-cover">
              Cover staff member
            </label>
            <select id="el-cover" value={coverStaffId} onChange={(e) => setCoverStaffId(e.target.value)} className={INPUT_CLS}>
              <option value="">None</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.role}){s.department ? ` · ${s.department}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-ink-700" htmlFor="el-why">
              Reason
            </label>
            <input id="el-why" value={reason} onChange={(e) => setReason(e.target.value)} className={INPUT_CLS} />
          </div>
          {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
          <div className="flex items-center gap-2 pt-1">
            <Button type="submit" variant="primary" className="min-h-[36px]" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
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

function LeaveCalendar({ leaves }: { leaves: LeaveRow[] }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startWeekday = firstDay.getDay(); // 0=Sun
  const daysInMonth = lastDay.getDate();

  // map day -> staff names on leave
  const byDay: Record<number, string[]> = {};
  for (const l of leaves) {
    const s = new Date(l.starts_on + "T00:00:00");
    const e = new Date(l.ends_on + "T00:00:00");
    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
      if (d.getFullYear() === year && d.getMonth() === month) {
        const day = d.getDate();
        if (!byDay[day]) byDay[day] = [];
        if (!byDay[day].includes(l.staff_name)) byDay[day].push(l.staff_name);
      }
    }
  }

  const cells: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const monthLabel = firstDay.toLocaleDateString("en-KE", { month: "long", year: "numeric" });

  return (
    <div>
      <p className="mb-2 text-[12.5px] font-semibold text-ink-950">{monthLabel}</p>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((w) => (
          <div key={w} className="microlabel py-1">
            {w}
          </div>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <div key={`e-${i}`} />;
          const names = byDay[d] ?? [];
          const has = names.length > 0;
          return (
            <div
              key={d}
              title={has ? names.join(", ") : "No leave"}
              className={`flex h-9 flex-col items-center justify-center rounded-[8px] border text-[11.5px] font-semibold ${
                has ? "border-pine-700/40 bg-pine-700/10 text-pine-700" : "border-border bg-surface text-ink-950"
              }`}
            >
              {d}
              {has ? <span className="text-[9px] font-normal">{names.length}</span> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
