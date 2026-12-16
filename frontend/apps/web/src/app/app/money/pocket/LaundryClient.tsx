"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button, Card, CardHead, DataTable, EmptyState, StatusPill, Wizard } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { FilteredLearnerSelect, type LearnerOption } from "@/components/FilteredLearnerSelect";
import { notifyToast } from "@/components/ToastHost";
import { recordLaundryMoveAction, type LaundryRow } from "@/lib/api";

const inputCx =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";
const labelCx = "mb-1 block text-[12px] font-medium text-muted";

type LaundryFilter = "" | "out" | "in";

/**
 * Laundry custody — per-boarder garment handover with Schoolhouse modal and per-row controls.
 */
export function LaundryClient({
  rows,
  boarders,
  outNow,
}: {
  rows: LaundryRow[];
  boarders: LearnerOption[];
  outNow: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<LaundryFilter>("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [sendOutTarget, setSendOutTarget] = useState<{ id: string; name: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter === "out" && !r.out_at) return false;
      if (statusFilter === "in" && r.out_at) return false;
      if (q) {
        const hay = `${r.learner} ${r.class_name ?? ""} ${r.out_items ?? ""} ${r.bag_ref ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, statusFilter]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  function receiveIn(row: LaundryRow) {
    start(async () => {
      const r = await recordLaundryMoveAction({ learnerId: row.learner_id, direction: "in", items: null, bagRef: null });
      if (!r.ok) {
        notifyToast({ tone: "danger", title: "Could not mark received", body: r.error ?? "Failed" });
        return;
      }
      notifyToast({
        tone: "ok",
        title: `Laundry received · ${row.learner}`,
        body: "Items returned to dorm custody.",
      });
      router.refresh();
    });
  }

  return (
    <Card className="min-w-0">
      <CardHead
        title="Laundry custody"
        sub={`Per-boarder garment handover · ${outNow} bag${outNow === 1 ? "" : "s"} currently out`}
        action={
          boarders.length > 0 ? (
            <Button
              size="sm"
              variant="secondary"
              className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
              disabled={pending}
              onClick={() => setSendOutTarget(boarders[0]!)}
            >
              Send bag out
            </Button>
          ) : undefined
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No boarders yet" body="Custody rows appear when boarding learners are enrolled." />
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter laundry status">
              {(
                [
                  { key: "", label: "All", count: rows.length },
                  { key: "out", label: "Still out", count: outNow },
                  { key: "in", label: "In dorm", count: rows.length - outNow },
                ] as const
              ).map((chip) => {
                const active = statusFilter === chip.key;
                return (
                  <button
                    key={chip.key || "all"}
                    type="button"
                    onClick={() => {
                      setStatusFilter(chip.key);
                      setPage(0);
                    }}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1 text-[12px] font-semibold transition-colors sm:min-h-[32px] ${
                      active
                        ? "border-ink-950 bg-ink-950 text-bg"
                        : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span className={active ? "text-bg/75" : "text-muted"}>{chip.count}</span>
                  </button>
                );
              })}
            </div>
            <input
              type="search"
              aria-label="Search laundry custody"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search boarder, items, or bag tag…"
              className={`${inputCx} sm:w-64`}
            />
          </div>

          {filtered.length === 0 ? (
            <p className="py-4 text-[13px] text-muted">No boarder custody rows match these filters.</p>
          ) : (
            <DataTable
              columns={[
                { key: "learner", title: "Boarder" },
                { key: "custody", title: "Items / bag" },
                { key: "status", title: "Status" },
                { key: "actions", title: "", align: "right" },
              ]}
              rows={visible.map((r) => ({
                learner: (
                  <div>
                    <span className="font-semibold text-ink-950">{r.learner}</span>
                    <span className="block text-[11.5px] text-muted">{r.class_name ?? "—"}</span>
                  </div>
                ),
                custody: r.out_at ? (
                  <div>
                    <span className="text-[12.5px] font-medium text-ink-950">{r.out_items}</span>
                    <span className="block text-[11px] text-muted">
                      Out {String(r.out_at).slice(0, 10)}
                      {r.bag_ref ? ` · Bag ${r.bag_ref}` : ""}
                    </span>
                  </div>
                ) : (
                  <span className="text-[12.5px] text-muted">Kit in dorm</span>
                ),
                status: (
                  <StatusPill tone={r.out_at ? "warn" : "ok"}>{r.out_at ? "Out" : "In dorm"}</StatusPill>
                ),
                actions: (
                  <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                    {r.out_at ? (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => receiveIn(r)}
                        className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] bg-ink-950 px-3 text-[11.5px] font-semibold text-bg hover:opacity-90 disabled:opacity-50 sm:min-h-[32px]"
                      >
                        Receive in
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => setSendOutTarget({ id: r.learner_id, name: r.learner })}
                        className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-3 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100 sm:min-h-[32px]"
                      >
                        Send out
                      </button>
                    )}
                  </div>
                ),
              }))}
            />
          )}

          <TablePaginationBar
            total={filtered.length}
            page={safePage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            noun="boarders"
          />
        </div>
      )}

      {sendOutTarget ? (
        <LaundryOutDialog
          boarders={boarders}
          initialLearnerId={sendOutTarget.id}
          onClose={() => setSendOutTarget(null)}
        />
      ) : null}
    </Card>
  );
}

function LaundryOutDialog({
  boarders,
  initialLearnerId,
  onClose,
}: {
  boarders: LearnerOption[];
  initialLearnerId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [learnerId, setLearnerId] = useState(initialLearnerId);
  const [items, setItems] = useState("");
  const [bagRef, setBagRef] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setErr(null);
    if (!learnerId) return { error: "Choose a boarder." };
    if (!items.trim()) return { error: "Describe what went out (e.g. 2 trousers, 3 shirts)." };
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await recordLaundryMoveAction({
          learnerId,
          direction: "out",
          items: items.trim(),
          bagRef: bagRef.trim() || null,
        });
        if (!r.ok) {
          const msg = r.error ?? "Failed to record laundry handover.";
          setErr(msg);
          notifyToast({ tone: "danger", title: "Laundry move failed", body: msg });
          return resolve({ error: msg });
        }
        const bName = boarders.find((b) => b.id === learnerId)?.name ?? "Boarder";
        notifyToast({
          tone: "ok",
          title: `Laundry sent out · ${bName}`,
          body: items.trim(),
        });
        onClose();
        router.refresh();
        resolve(`Sent out · ${bName}`);
      });
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Send laundry out"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Laundry custody</p>
            <h3 className="font-display text-lg font-bold text-ink-950">Send bag out</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-pill border border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
          >
            <X size={15} aria-hidden />
          </button>
        </div>

        <Wizard
          doneTitle="Laundry sent out"
          doneHint="The boarder's bag is recorded as out."
          renderDoneActions={() => <Button size="sm" onClick={onClose}>Close</Button>}
          steps={[
            {
              title: "Bag out",
              hint: "Record what went out with this boarder.",
              content: (
                <div className="grid gap-2.5">
                  <div>
                    <span className={labelCx}>Boarder *</span>
                    <FilteredLearnerSelect
                      learners={boarders}
                      value={learnerId}
                      onChange={setLearnerId}
                      placeholder="Choose boarder…"
                    />
                  </div>
                  <div>
                    <label htmlFor="ld-items" className={labelCx}>
                      Garments / items *
                    </label>
                    <input
                      id="ld-items"
                      value={items}
                      onChange={(e) => setItems(e.target.value)}
                      placeholder="e.g. 2 trousers, 3 shirts, 1 sweater"
                      className={inputCx}
                    />
                  </div>
                  <div>
                    <label htmlFor="ld-bag" className={labelCx}>
                      Bag tag (optional)
                    </label>
                    <input
                      id="ld-bag"
                      value={bagRef}
                      onChange={(e) => setBagRef(e.target.value)}
                      placeholder="e.g. BAG-14"
                      className={inputCx}
                    />
                  </div>
                </div>
              ),
              validate: () => {
                if (!learnerId) return "Choose a boarder.";
                if (!items.trim()) return "Describe what went out (e.g. 2 trousers, 3 shirts).";
                return null;
              },
              answers: [
                { label: "Boarder", value: boarders.find((b) => b.id === learnerId)?.name ?? learnerId },
                { label: "Items", value: items },
                { label: "Bag tag", value: bagRef || "—" },
              ],
            },
          ]}
          onConfirm={submit}
        />
        <div className="mt-4 flex justify-end">
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}
