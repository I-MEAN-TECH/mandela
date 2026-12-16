"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button, Card, CardHead, DataTable, EmptyState, Money, StatusPill, Wizard } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import { recordPocketTxnAction, type PocketWallet } from "@/lib/api";

const inputCx =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";
const labelCx = "mb-1 block text-[12px] font-medium text-muted";

function formatMoneyField(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  const formattedWhole = whole ? Number(whole).toLocaleString("en-KE") : "";
  return rest.length > 0 ? `${formattedWhole}.${rest.join("").slice(0, 2)}` : formattedWhole;
}

const AMOUNT_PRESETS = [100, 200, 500, 1000, 2000] as const;
const TOPUP_NOTES = ["Parent top-up", "M-Pesa pocket deposit", "Term opening float"] as const;
const SPEND_NOTES = ["Tuck shop", "Barber / Salon", "Stationery", "Laundry soap", "Weekend trip"] as const;

type ScopeFilter = "" | "boarders" | "day" | "funded";
type SortOrder = "balance_desc" | "name_asc";

export function PocketClient({ wallets }: { wallets: PocketWallet[] }) {
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<ScopeFilter>("");
  const [classFilter, setClassFilter] = useState("");
  const [sortBy, setSortBy] = useState<SortOrder>("balance_desc");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [activeTxn, setActiveTxn] = useState<{ wallet: PocketWallet; direction: "topup" | "spend" } | null>(null);

  const classes = useMemo(
    () => [...new Set(wallets.map((w) => w.class_name).filter((v): v is string => Boolean(v)))].sort(),
    [wallets],
  );

  const counts = useMemo(() => {
    let boarders = 0;
    let day = 0;
    let funded = 0;
    for (const w of wallets) {
      if (w.boarding) boarders++;
      else day++;
      if (Number(w.balance_cents) > 0) funded++;
    }
    return { all: wallets.length, boarders, day, funded };
  }, [wallets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = wallets.filter((w) => {
      if (scope === "boarders" && !w.boarding) return false;
      if (scope === "day" && w.boarding) return false;
      if (scope === "funded" && Number(w.balance_cents) <= 0) return false;
      if (classFilter && w.class_name !== classFilter) return false;
      if (q && !`${w.learner} ${w.class_name ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === "name_asc") return a.learner.localeCompare(b.learner);
      return Number(b.balance_cents) - Number(a.balance_cents) || a.learner.localeCompare(b.learner);
    });
  }, [wallets, search, scope, classFilter, sortBy]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const hasFilters = Boolean(search || scope || classFilter);

  function exportCsv() {
    const cell = (value: string) => {
      const safe = /^[=+@-]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const header = ["Learner", "Class", "Boarding", "Balance (Ksh)"];
    const body = filtered.map((w) => [
      w.learner,
      w.class_name ?? "",
      w.boarding ? "Boarder" : "Day",
      (Number(w.balance_cents) / 100).toFixed(2),
    ]);
    const blob = new Blob([`\uFEFF${[header, ...body].map((line) => line.map(cell).join(",")).join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `pocket-wallets-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(href);
    notifyToast({ tone: "ok", title: "Pocket wallets exported", body: `${filtered.length} wallets exported to CSV.` });
  }

  const chips: { key: ScopeFilter; label: string; count: number }[] = [
    { key: "", label: "All", count: counts.all },
    { key: "boarders", label: "Boarders", count: counts.boarders },
    { key: "day", label: "Day scholars", count: counts.day },
    { key: "funded", label: "With balance", count: counts.funded },
  ];

  return (
    <Card className="min-w-0">
      <CardHead
        title="Learner pocket wallets"
        sub="Counter till for learner spending & parent top-ups — audited per movement"
        action={
          <Button
            variant="secondary"
            size="sm"
            className="min-h-[36px] rounded-[10px] sm:min-h-[32px]"
            onClick={exportCsv}
            disabled={filtered.length === 0}
          >
            Export {filtered.length} rows
          </Button>
        }
      />

      {wallets.length === 0 ? (
        <EmptyState title="No learner wallets yet" body="Active learners appear here automatically." />
      ) : (
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter wallets">
              {chips.map((chip) => {
                const active = scope === chip.key;
                return (
                  <button
                    key={chip.key || "all"}
                    type="button"
                    onClick={() => {
                      setScope(chip.key);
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
            {hasFilters ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearch("");
                  setScope("");
                  setClassFilter("");
                  setPage(0);
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>

          <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr_1fr]">
            <input
              type="search"
              aria-label="Search learner wallets"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search learner or class…"
              className={inputCx}
            />
            <select
              aria-label="Filter by class"
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setPage(0);
              }}
              className={inputCx}
            >
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Sort wallets"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOrder);
                setPage(0);
              }}
              className={inputCx}
            >
              <option value="balance_desc">Highest balance first</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="py-4 text-[13px] text-muted">No wallets match these filters.</p>
          ) : (
            <DataTable
              columns={[
                { key: "learner", title: "Learner" },
                { key: "type", title: "Residency" },
                { key: "balance", title: "Balance", align: "right" },
                { key: "actions", title: "", align: "right" },
              ]}
              rows={visible.map((w) => {
                const balCents = Number(w.balance_cents);
                return {
                  learner: (
                    <div>
                      <span className="font-semibold text-ink-950">{w.learner}</span>
                      <span className="block text-[11.5px] text-muted">{w.class_name ?? "—"}</span>
                    </div>
                  ),
                  type: (
                    <StatusPill tone={w.boarding ? "ok" : "neutral"}>
                      {w.boarding ? "Boarder" : "Day"}
                    </StatusPill>
                  ),
                  balance: (
                    <span className="font-semibold tabular-nums text-ink-950">
                      <Money cents={balCents} />
                    </span>
                  ),
                  actions: (
                    <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setActiveTxn({ wallet: w, direction: "topup" })}
                        className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-3 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100 sm:min-h-[32px]"
                      >
                        Top up
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTxn({ wallet: w, direction: "spend" })}
                        className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[8px] bg-ink-950 px-3 text-[11.5px] font-semibold text-bg hover:opacity-90 sm:min-h-[32px]"
                      >
                        Spend
                      </button>
                    </div>
                  ),
                };
              })}
            />
          )}

          <TablePaginationBar
            total={filtered.length}
            page={safePage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            noun="wallets"
          />
        </div>
      )}

      {activeTxn ? (
        <PocketTxnDialog
          wallet={activeTxn.wallet}
          initialDirection={activeTxn.direction}
          onClose={() => setActiveTxn(null)}
        />
      ) : null}
    </Card>
  );
}

function PocketTxnDialog({
  wallet,
  initialDirection,
  onClose,
}: {
  wallet: PocketWallet;
  initialDirection: "topup" | "spend";
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [direction, setDirection] = useState<"topup" | "spend">(initialDirection);
  const [amount, setAmount] = useState("500");
  const [note, setNote] = useState(initialDirection === "topup" ? "Parent top-up" : "Tuck shop");
  const [err, setErr] = useState<string | null>(null);

  const currentBalCents = Number(wallet.balance_cents);
  const notePresets = direction === "topup" ? TOPUP_NOTES : SPEND_NOTES;

  async function submit() {
    setErr(null);
    const num = Number(amount.replace(/,/g, ""));
    if (!Number.isFinite(num) || num <= 0) return { error: "Enter an amount in Ksh." };
    const amountCents = Math.round(num * 100);
    if (direction === "spend" && amountCents > currentBalCents) {
      return { error: `Insufficient balance — wallet holds Ksh ${(currentBalCents / 100).toLocaleString("en-KE")}.` };
    }
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await recordPocketTxnAction({
          learnerId: wallet.learner_id,
          direction,
          amountCents,
          note: note.trim() || null,
        });
        if (!r.ok) {
          const msg = r.error ?? "Failed to record transaction.";
          setErr(msg);
          notifyToast({ tone: "danger", title: "Pocket transaction failed", body: msg });
          return resolve({ error: msg });
        }
        notifyToast({
          tone: "ok",
          title: direction === "topup" ? `Topped up · ${wallet.learner}` : `Spend recorded · ${wallet.learner}`,
          body: `${direction === "topup" ? "+" : "−"}Ksh ${num.toLocaleString("en-KE")}${note.trim() ? ` (${note.trim()})` : ""}`,
        });
        onClose();
        router.refresh();
        resolve(direction === "topup" ? `Topped up · ${wallet.learner}` : `Spend recorded · ${wallet.learner}`);
      });
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pocket transaction for ${wallet.learner}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[var(--radius)] border border-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <Wizard
          doneTitle="Transaction recorded"
          doneHint="The wallet is updated."
          renderDoneActions={() => <Button size="sm" onClick={onClose}>Close</Button>}
          steps={[
            {
              title: "Transaction",
              hint: "Record a top-up or spend.",
              content: (
                <div>
        <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Pocket wallet</p>
            <h3 className="font-display text-lg font-bold text-ink-950">{wallet.learner}</h3>
            <p className="text-[12px] text-muted">
              {wallet.class_name ?? "—"} · Current balance{" "}
              <span className="font-semibold text-ink-950">
                <Money cents={currentBalCents} />
              </span>
            </p>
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

        <div className="mt-3 grid grid-cols-2 gap-1 rounded-[10px] border border-border bg-paper-50 p-1">
          {(
            [
              ["topup", "Top up (in)"],
              ["spend", "Spend (out)"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                setDirection(v);
                setNote(v === "topup" ? "Parent top-up" : "Tuck shop");
                setErr(null);
              }}
              className={`min-h-[38px] whitespace-nowrap rounded-[8px] px-2.5 text-[12px] font-semibold transition-colors ${
                direction === v ? "bg-surface text-ink-950 shadow-sm" : "text-muted hover:text-ink-950"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="mt-3 grid gap-2.5">
          <div>
            <span className={labelCx}>Quick amount (Ksh)</span>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {AMOUNT_PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(val.toLocaleString("en-KE"))}
                  className="rounded-pill border border-border bg-paper-50 px-2.5 py-1 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100"
                >
                  {val.toLocaleString("en-KE")}
                </button>
              ))}
            </div>
            <label htmlFor="pk-amt" className={labelCx}>
              Amount (Ksh) *
            </label>
            <input
              id="pk-amt"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(formatMoneyField(e.target.value))}
              className={inputCx}
              required
            />
          </div>

          <div>
            <span className={labelCx}>Quick note</span>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {notePresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNote(preset)}
                  className={`rounded-pill border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    note === preset
                      ? "border-ink-950 bg-ink-950 text-bg"
                      : "border-border bg-paper-50 text-ink-950 hover:bg-paper-100"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <label htmlFor="pk-note" className={labelCx}>
              Note (what for / from whom)
            </label>
            <input
              id="pk-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Tuck shop"
              className={inputCx}
            />
          </div>
        </div>

        {err ? <p className="mt-2.5 text-[12.5px] font-semibold text-danger">{err}</p> : null}
                </div>
              ),
              validate: () => {
                const num = Number(amount.replace(/,/g, ""));
                if (!Number.isFinite(num) || num <= 0) return "Enter an amount in Ksh.";
                const cents = Math.round(num * 100);
                if (direction === "spend" && cents > currentBalCents) return `Insufficient balance — wallet holds Ksh ${(currentBalCents / 100).toLocaleString("en-KE")}.`;
                return null;
              },
              answers: [
                { label: "Direction", value: direction === "topup" ? "Top up" : "Spend" },
                { label: "Amount (Ksh)", value: amount },
                { label: "Note", value: note || "—" },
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
