"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Download, X } from "lucide-react";
import { Button, Card, CardHead, EmptyState, SelectMenu, StatusPill, Wizard } from "@mandela/ui";
import { FilteredLearnerSelect } from "@/components/FilteredLearnerSelect";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { notifyToast } from "@/components/ToastHost";
import {
  addLibraryTitleAction,
  cancelLibraryHoldAction,
  holdLibraryTitleAction,
  issueCopyAction,
  markLibraryCopyAction,
  renewLibraryCopyAction,
  returnCopyAction,
  shelfLibraryTitleAction,
  type LibraryData,
  type LibraryItemRow,
  type LibraryLoanRow,
} from "@/lib/api";

type Tab = "shelves" | "catalog" | "loans" | "holds";
type Learner = { id: string; name: string; class?: string | null; stream?: string | null; admissionNo?: string };

const SHELVES = [
  { code: "A", name: "Mathematics" },
  { code: "B", name: "Sciences" },
  { code: "C", name: "Languages" },
  { code: "D", name: "Humanities" },
  { code: "E", name: "Fiction & literature" },
  { code: "F", name: "Reference & revision" },
] as const;

const SPINES = ["bg-ink-950 text-white", "bg-accent text-ink-950", "bg-primary text-white", "bg-ink-700 text-white", "bg-paper-400 text-ink-950", "bg-accent text-ink-950"];
const CONDITIONS = ["good", "worn", "broken", "lost"] as const;
const SOURCES = ["bought", "donated", "government", "bequest"] as const;

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function csv(rows: (string | number | null | undefined)[][]) {
  return rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
}
function download(name: string, text: string) {
  const blob = new Blob([text], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function LibraryClient({ data, learners, canManage }: { data: LibraryData; learners: Learner[]; canManage: boolean }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("shelves");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(data.items[0]?.id ?? null);

  const selected = useMemo(() => data.items.find((i) => i.id === selectedId) ?? null, [data.items, selectedId]);

  // Shelves tab state
  const [shelfFilter, setShelfFilter] = useState<string>("");
  const [shelfSearch, setShelfSearch] = useState("");

  // Catalog tab state
  const [catSearch, setCatSearch] = useState("");
  const [catShelf, setCatShelf] = useState("");
  const [catAvail, setCatAvail] = useState("");

  // Loans tab state
  const [loanClass, setLoanClass] = useState("");
  const [loanStream, setLoanStream] = useState("");
  const [loanSearch, setLoanSearch] = useState("");
  const [loanOverdueOnly, setLoanOverdueOnly] = useState(false);
  const [loanPage, setLoanPage] = useState(0);
  const LOAN_PAGE_SIZE = 25;

  // Holds tab state
  const [holdLearner, setHoldLearner] = useState("");

  // Modals
  const [addOpen, setAddOpen] = useState(false);
  const [addKey, setAddKey] = useState(0);
  const [issueOpen, setIssueOpen] = useState<{ barcode: string; item: LibraryItemRow } | null>(null);
  const [holdOpen, setHoldOpen] = useState<LibraryItemRow | null>(null);
  const [newHoldOpen, setNewHoldOpen] = useState(false);
  const [shelveOpen, setShelveOpen] = useState<LibraryItemRow | null>(null);

  // Add-title form
  const [t, setT] = useState("");
  const [a, setA] = useState("");
  const [isbn, setIsbn] = useState("");
  const [category, setCategory] = useState("");
  const [shelf, setShelf] = useState("F");
  const [copies, setCopies] = useState(1);
  const [source, setSource] = useState("bought");
  const [sourceRef, setSourceRef] = useState("");
  const [price, setPrice] = useState("");
  const [receivedOn, setReceivedOn] = useState(new Date().toISOString().slice(0, 10));
  const [condition, setCondition] = useState("good");
  const [location, setLocation] = useState("");

  const classNames = useMemo(
    () => [...new Set(data.loans.map((l) => l.class_name).filter((n): n is string => !!n))].sort(),
    [data.loans],
  );
  const streamNames = useMemo(
    () => [...new Set(data.loans.map((l) => l.stream).filter((n): n is string => !!n))].sort(),
    [data.loans],
  );

  const filteredLoans = useMemo(() => {
    const needle = loanSearch.trim().toLowerCase();
    return data.loans.filter((l) => {
      if (loanClass && l.class_name !== loanClass) return false;
      if (loanStream && l.stream !== loanStream) return false;
      if (loanOverdueOnly && !l.overdue) return false;
      if (needle) {
        const hay = `${l.learner} ${l.admission_no ?? ""} ${l.title} ${l.copy_barcode}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [data.loans, loanClass, loanStream, loanSearch, loanOverdueOnly]);
  const pagedLoans = filteredLoans.slice(loanPage * LOAN_PAGE_SIZE, (loanPage + 1) * LOAN_PAGE_SIZE);

  const filteredCatalog = useMemo(() => {
    const needle = catSearch.trim().toLowerCase();
    return data.items.filter((it) => {
      if (catShelf && it.shelf !== catShelf) return false;
      if (catAvail === "on" && it.on_shelf === 0) return false;
      if (catAvail === "out" && it.out === 0) return false;
      if (needle) {
        const hay = `${it.title} ${it.author ?? ""} ${it.category ?? ""} ${it.shelf} ${it.isbn ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [data.items, catSearch, catShelf, catAvail]);

  const shelfItems = useMemo(() => {
    const needle = shelfSearch.trim().toLowerCase();
    return data.items.filter((it) => {
      if (shelfFilter && it.shelf !== shelfFilter) return false;
      if (needle) {
        const hay = `${it.title} ${it.author ?? ""} ${it.category ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [data.items, shelfFilter, shelfSearch]);

  const shelfCounts = useMemo(() => {
    const m = new Map<string, { titles: number; copies: number; on_shelf: number }>();
    for (const s of SHELVES) m.set(s.code, { titles: 0, copies: 0, on_shelf: 0 });
    for (const it of data.items) {
      const c = m.get(it.shelf) ?? { titles: 0, copies: 0, on_shelf: 0 };
      c.titles += 1;
      c.copies += it.copies;
      c.on_shelf += it.on_shelf;
      m.set(it.shelf, c);
    }
    return m;
  }, [data.items]);

  const doAdd = async (): Promise<string | null | { error: string }> => {
    const r = await addLibraryTitleAction({
      title: t.trim(),
      author: a.trim() || null,
      isbn: isbn.trim() || null,
      category: category.trim() || null,
      shelf,
      copies,
      source,
      sourceRef: sourceRef.trim() || null,
      priceCents: price.trim() ? Math.round(Number(price) * 100) : 0,
      receivedOn: receivedOn || null,
      condition,
      location: location.trim() || null,
    });
    if (!r.ok) return { error: r.error ?? "Could not add the title" };
    const text = `Added "${t.trim()}" to shelf ${shelf} with ${copies} barcoded cop${copies > 1 ? "ies" : "y"}.`;
    setMsg({ ok: true, text });
    setT(""); setA(""); setIsbn(""); setCategory(""); setCopies(1); setSourceRef(""); setPrice(""); setLocation("");
    notifyToast({ title: "Title added", body: `${t.trim()} · shelf ${shelf}`, tone: "ok" });
    setAddKey((k) => k + 1);
    router.refresh();
    return text;
  };

  const reserveTitle = async (itemId: string, learnerId: string): Promise<string | null | { error: string }> => {
    const r = await holdLibraryTitleAction({ itemId, learnerId });
    if (!r.ok) return { error: r.error ?? "Could not reserve the title" };
    const item = data.items.find((i) => i.id === itemId);
    const learner = learners.find((l) => l.id === learnerId);
    const text = `${item?.title ?? "Title"} reserved for ${learner?.name ?? "learner"}.`;
    setMsg({ ok: true, text });
    notifyToast({ title: "Reserved", body: text, tone: "ok" });
    router.refresh();
    return text;
  };

  const doIssue = (barcode: string, learnerId: string, days: number) => {
    setMsg(null);
    if (!barcode || !learnerId) return setMsg({ ok: false, text: "Barcode and learner required." });
    start(async () => {
      const r = await issueCopyAction({ barcode: barcode.trim(), learnerId, days });
      if (!r.ok) { setMsg({ ok: false, text: r.error ?? "failed" }); return; }
      setMsg({ ok: true, text: `Issued ${barcode} — due in ${days} days.` });
      notifyToast({ title: "Issued", body: `${barcode} · due in ${days} days`, tone: "ok" });
      router.refresh();
    });
  };

  const doReturn = (barcode: string) => {
    setMsg(null);
    start(async () => {
      const r = await returnCopyAction({ barcode: barcode.trim() });
      if (!r.ok) { setMsg({ ok: false, text: r.error ?? "failed" }); return; }
      setMsg({ ok: true, text: `${barcode} back on the shelf.` });
      notifyToast({ title: "Returned", body: barcode, tone: "ok" });
      router.refresh();
    });
  };

  const doRenew = (barcode: string, days: number) => {
    setMsg(null);
    start(async () => {
      const r = await renewLibraryCopyAction({ barcode: barcode.trim(), days });
      if (!r.ok) { setMsg({ ok: false, text: r.error ?? "failed" }); return; }
      setMsg({ ok: true, text: `${barcode} renewed — now due ${(r as { data?: { dueOn?: string } }).data?.dueOn ?? ""}.` });
      notifyToast({ title: "Renewed", body: barcode, tone: "ok" });
      router.refresh();
    });
  };

  const doMark = (barcode: string, condition: string) => {
    setMsg(null);
    start(async () => {
      const r = await markLibraryCopyAction({ barcode: barcode.trim(), condition });
      if (!r.ok) { setMsg({ ok: false, text: r.error ?? "failed" }); return; }
      setMsg({ ok: true, text: `${barcode} marked ${condition}.` });
      router.refresh();
    });
  };

  const doHold = (itemId: string, learnerId: string) => {
    setMsg(null);
    start(async () => {
      const r = await holdLibraryTitleAction({ itemId, learnerId });
      if (!r.ok) { setMsg({ ok: false, text: r.error ?? "failed" }); return; }
      setMsg({ ok: true, text: "Reservation recorded." });
      notifyToast({ title: "Reserved", body: "Waiting list updated", tone: "ok" });
      router.refresh();
    });
  };

  const doCancelHold = (id: string) => {
    setMsg(null);
    start(async () => {
      const r = await cancelLibraryHoldAction({ id });
      if (!r.ok) { setMsg({ ok: false, text: r.error ?? "failed" }); return; }
      setMsg({ ok: true, text: "Reservation cancelled." });
      router.refresh();
    });
  };

  const doShelve = (itemId: string, shelf: string, category?: string | null) => {
    setMsg(null);
    start(async () => {
      const r = await shelfLibraryTitleAction({ itemId, shelf, category: category ?? null });
      if (!r.ok) { setMsg({ ok: false, text: r.error ?? "failed" }); return; }
      setMsg({ ok: true, text: "Title re-shelved." });
      router.refresh();
    });
  };

  const exportAccession = () => {
    const rows: (string | number | null | undefined)[][] = [["Shelf", "Title", "Author", "ISBN", "Category", "Source", "Vendor/donor", "Price (KSh)", "Received", "Location", "Condition", "Copies", "On shelf", "Out", "Waiting"]];
    for (const it of data.items) rows.push([it.shelf, it.title, it.author, it.isbn, it.category, it.source, it.source_ref, (it.price_cents / 100).toFixed(2), it.received_on, it.location, it.condition, it.copies, it.on_shelf, it.out, it.waiting]);
    download("library-accession.csv", csv(rows));
  };
  const exportLoans = () => {
    const rows: (string | number | null | undefined)[][] = [["Barcode", "Title", "Learner", "Admission no", "Class", "Stream", "Due", "Overdue", "Days overdue"]];
    for (const l of filteredLoans) rows.push([l.copy_barcode, l.title, l.learner, l.admission_no, l.class_name, l.stream, l.due_on, l.overdue ? "yes" : "no", l.days_overdue]);
    download("library-loans.csv", csv(rows));
  };
  const exportOverdue = () => {
    const rows: (string | number | null | undefined)[][] = [["Barcode", "Title", "Learner", "Class", "Due", "Days overdue"]];
    for (const l of data.loans.filter((x) => x.overdue)) rows.push([l.copy_barcode, l.title, l.learner, l.class_name, l.due_on, l.days_overdue]);
    download("library-overdue.csv", csv(rows));
  };

  return (
    <div className="grid min-w-0 gap-3.5">
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Library sections">
        {([
          { key: "shelves", label: "Shelves", count: data.items.length },
          { key: "catalog", label: "Catalog", count: data.titles },
          { key: "loans", label: "Loans", count: data.out },
          { key: "holds", label: "Holds", count: data.holds.length },
        ] as { key: Tab; label: string; count: number }[]).map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2 ${
              tab === t.key ? "border-ink-950 bg-ink-950 text-white" : "border-border bg-surface text-ink-700 hover:bg-paper-100"
            }`}
          >
            {t.label}
            <span className={`numeral rounded-full px-1.5 text-[10.5px] ${tab === t.key ? "bg-white/15" : "bg-paper-100 text-muted"}`}>{t.count}</span>
          </button>
        ))}
        {canManage ? (
          <Button variant="primary" size="sm" onClick={() => setAddOpen(true)} className="ml-auto">
            <Plus size={14} /> Add title
          </Button>
        ) : null}
      </div>

      {msg ? (
        <p role="status" className={`text-[12.5px] font-semibold ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.text}</p>
      ) : null}

      {tab === "shelves" ? (
        <div className="grid min-w-0 gap-3.5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-3.5">
            <Card>
              <CardHead
                title="The shelf room"
                sub="Shelves A–F. Click a spine to pull the book off the shelf and see its copies."
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={shelfSearch}
                      onChange={(e) => setShelfSearch(e.target.value)}
                      placeholder="Search title or author…"
                      aria-label="Search shelves"
                      className="h-9 min-w-[180px] rounded-[10px] border border-border bg-surface px-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                    />
                    <select
                      value={shelfFilter}
                      onChange={(e) => setShelfFilter(e.target.value)}
                      aria-label="Filter by shelf"
                      className="h-9 rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
                    >
                      <option value="">All shelves</option>
                      {SHELVES.map((s) => <option key={s.code} value={s.code}>{s.code} · {s.name}</option>)}
                    </select>
                  </div>
                }
              />
              <div className="grid gap-4 p-s5">
                {SHELVES.filter((s) => !shelfFilter || s.code === shelfFilter).map((s) => {
                  const c = shelfCounts.get(s.code) ?? { titles: 0, copies: 0, on_shelf: 0 };
                  const items = shelfItems.filter((it) => it.shelf === s.code);
                  return (
                    <div key={s.code} className="rounded-[16px] border border-border bg-paper-100 p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="font-display text-[13px] font-bold text-ink-950">
                          Shelf {s.code} · {s.name}
                        </p>
                        <span className="numeral text-[11px] text-muted">{c.titles} titles · {c.on_shelf}/{c.copies} on shelf</span>
                      </div>
                      <div className="relative rounded-b-[10px] border-b-4 border-paper-300 bg-paper-50 px-2 pt-3 pb-2">
                        <div className="flex items-end gap-1.5 overflow-x-auto pb-1">
                          {items.length === 0 ? (
                            <span className="text-[11.5px] text-muted">Empty shelf.</span>
                          ) : (
                            items.map((it) => {
                              const h = 70 + (hash(it.title) % 5) * 12;
                              const w = 20 + (hash(it.title + "w") % 4) * 4;
                              const cls = SPINES[hash(it.title) % SPINES.length];
                              const active = selectedId === it.id;
                              return (
                                <button
                                  key={it.id}
                                  type="button"
                                  onClick={() => setSelectedId(it.id)}
                                  title={`${it.title} — ${it.author ?? ""}`}
                                  className={`relative shrink-0 rounded-t-[3px] border border-black/10 transition-transform hover:-translate-y-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2 ${cls} ${active ? "-translate-y-2 ring-2 ring-accent" : ""}`}
                                  style={{ height: h, width: w }}
                                >
                                  <span className="absolute inset-x-0 top-1 h-[2px] bg-white/25" />
                                  <span className="absolute inset-x-0 bottom-1 h-[2px] bg-black/20" />
                                  <span className="absolute inset-0 grid place-items-center overflow-hidden px-1 text-[9px] font-semibold leading-tight [writing-mode:vertical-rl] [text-orientation:mixed]">
                                    {it.title}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                        <div className="mt-1 h-2 rounded-b bg-paper-300" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="grid min-w-0 gap-3.5">
            {selected ? (
              <Card>
                <CardHead
                  title={selected.title}
                  sub={[selected.author, selected.category, `Shelf ${selected.shelf} · ${SHELVES.find((s) => s.code === selected.shelf)?.name ?? ""}`].filter(Boolean).join(" · ")}
                  action={canManage ? (
                    <Button size="sm2" onClick={() => setShelveOpen(selected)}>Re-shelve</Button>
                  ) : null}
                />
                <div className="grid gap-2 p-s5 text-[12.5px]">
                  <div className="flex flex-wrap gap-2">
                    <StatusPill tone="neutral">{selected.copies} cop{selected.copies === 1 ? "y" : "ies"}</StatusPill>
                    <StatusPill tone={selected.on_shelf > 0 ? "ok" : "warn"}>{selected.on_shelf} on shelf</StatusPill>
                    <StatusPill tone={selected.out > 0 ? "warn" : "neutral"}>{selected.out} out</StatusPill>
                    {selected.waiting > 0 ? <StatusPill tone="warn">{selected.waiting} waiting</StatusPill> : null}
                  </div>
                  {selected.isbn ? <p className="text-muted">ISBN {selected.isbn}</p> : null}
                  {selected.location ? <p className="text-muted">Location: {selected.location}</p> : null}
                  <p className="text-muted">Source: {selected.source}{selected.source_ref ? ` · ${selected.source_ref}` : ""} · received {selected.received_on} · KSh {(selected.price_cents / 100).toLocaleString()}</p>
                  <p className="text-muted">Condition at accession: {selected.condition}</p>
                  <div className="mt-2 grid gap-1">
                    {selected.copies_detail.map((c) => (
                      <div key={c.barcode} className="flex flex-wrap items-center gap-2 rounded-[10px] border border-border bg-paper-50 px-3 py-2">
                        <span className="font-mono text-[11px] text-muted">{c.barcode}</span>
                        <StatusPill tone={c.learner_id ? "warn" : "ok"}>{c.learner_id ? "out" : "on shelf"}</StatusPill>
                        <span className="text-[11px] text-muted">{c.condition}</span>
                        {c.borrower ? (
                          <span className="min-w-0 flex-1 truncate text-[11.5px] text-ink-950">
                            {c.borrower} · {c.class_name ?? "—"} · due {c.due_on}
                          </span>
                        ) : null}
                        <div className="ml-auto flex flex-wrap gap-1">
                          {c.learner_id ? (
                            <>
                              <Button size="sm2" disabled={pending} onClick={() => doReturn(c.barcode)}>Return</Button>
                              <Button size="sm2" disabled={pending} onClick={() => doRenew(c.barcode, 7)}>Renew 7d</Button>
                            </>
                          ) : (
                            <Button size="sm2" variant="primary" disabled={pending} onClick={() => setIssueOpen({ barcode: c.barcode, item: selected })}>Issue</Button>
                          )}
                          {canManage ? (
                            <select
                              value={c.condition}
                              onChange={(e) => doMark(c.barcode, e.target.value)}
                              aria-label={`Condition for ${c.barcode}`}
                              className="h-8 rounded-[8px] border border-border bg-surface px-2 text-[11px] text-ink-950"
                            >
                              {CONDITIONS.map((cd) => <option key={cd} value={cd}>{cd}</option>)}
                            </select>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" disabled={pending} onClick={() => setHoldOpen(selected)}>Reserve for a learner</Button>
                    {selected.waiting > 0 ? <StatusPill tone="warn">{selected.waiting} on the waiting list</StatusPill> : null}
                  </div>
                </div>
              </Card>
            ) : (
              <Card>
                <CardHead title="Pick a book" sub="Click a spine to see its copies and borrowers." />
                <div className="p-s5 text-[12.5px] text-muted">
                  Most borrowed: {data.most_borrowed.map((m) => `${m.title} (${m.loans})`).join(", ") || "—"}
                </div>
              </Card>
            )}

            <Card>
              <CardHead title="Counter" sub="Issue or return on the barcode. Borrower limits and overdue rules apply." />
              <CounterForm learners={learners} onIssue={doIssue} onReturn={doReturn} pending={pending} />
            </Card>
          </div>
        </div>
      ) : null}

      {tab === "catalog" ? (
        <Card>
          <CardHead
            title="Catalog"
            sub="Every title, with copies and availability."
            action={
              <Button size="sm2" onClick={exportAccession}><Download size={12} /> Accession CSV</Button>
            }
          />
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-s5 py-s3">
            <input
              type="search"
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              placeholder="Search title, author, category, ISBN…"
              aria-label="Search catalog"
              className="h-9 min-w-[220px] flex-1 rounded-[10px] border border-border bg-surface px-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
            />
            <select value={catShelf} onChange={(e) => setCatShelf(e.target.value)} aria-label="Filter by shelf" className="h-9 rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950">
              <option value="">All shelves</option>
              {SHELVES.map((s) => <option key={s.code} value={s.code}>{s.code} · {s.name}</option>)}
            </select>
            <select value={catAvail} onChange={(e) => setCatAvail(e.target.value)} aria-label="Filter by availability" className="h-9 rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950">
              <option value="">Any availability</option>
              <option value="on">On shelf</option>
              <option value="out">All out</option>
            </select>
            <span className="numeral text-[11.5px] text-muted">{filteredCatalog.length} of {data.items.length}</span>
          </div>
          <div className="overflow-x-auto px-s5 pb-s5">
            <table className="w-full min-w-[820px] border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-paper-200 text-left">
                  <th className="microlabel py-2 pr-2">Shelf</th>
                  <th className="microlabel py-2 pr-2">Title / author</th>
                  <th className="microlabel py-2 pr-2">Category</th>
                  <th className="microlabel py-2 pr-2">Copies</th>
                  <th className="microlabel py-2 pr-2">On shelf</th>
                  <th className="microlabel py-2 pr-2">Out</th>
                  <th className="microlabel py-2 pr-2">Waiting</th>
                  <th className="microlabel py-2 pr-2">Condition</th>
                  <th className="microlabel py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCatalog.map((it) => (
                  <tr key={it.id} className="border-b border-paper-100">
                    <td className="py-2 pr-2 font-mono font-bold text-ink-950">{it.shelf}</td>
                    <td className="py-2 pr-2">
                      <span className="block font-semibold text-ink-950">{it.title}</span>
                      <span className="block text-[11px] text-muted">{it.author ?? "—"}{it.isbn ? ` · ${it.isbn}` : ""}</span>
                    </td>
                    <td className="py-2 pr-2 text-ink-600">{it.category ?? "—"}</td>
                    <td className="py-2 pr-2 font-mono">{it.copies}</td>
                    <td className="py-2 pr-2 font-mono text-ok">{it.on_shelf}</td>
                    <td className="py-2 pr-2 font-mono text-warn">{it.out}</td>
                    <td className="py-2 pr-2 font-mono">{it.waiting}</td>
                    <td className="py-2 pr-2 text-ink-600">{it.condition}</td>
                    <td className="py-2 text-right">
                      <button type="button" onClick={() => { setSelectedId(it.id); setTab("shelves"); }} className="text-[12px] font-semibold text-ink-950 hover:underline">Open</button>
                    </td>
                  </tr>
                ))}
                {filteredCatalog.length === 0 ? (
                  <tr><td colSpan={9} className="py-6 text-center text-muted">No titles match.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {tab === "loans" ? (
        <Card>
          <CardHead
            title="Loans"
            sub="Everything currently out, with class, stream and overdue filters."
            action={
              <div className="flex flex-wrap gap-2">
                <Button size="sm2" onClick={exportLoans}><Download size={12} /> Loans CSV</Button>
                <Button size="sm2" onClick={exportOverdue}><Download size={12} /> Overdue CSV</Button>
              </div>
            }
          />
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-s5 py-s3">
            <select value={loanClass} onChange={(e) => { setLoanClass(e.target.value); setLoanPage(0); }} aria-label="Filter by class" className="h-9 rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950">
              <option value="">All classes</option>
              {classNames.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <select value={loanStream} onChange={(e) => { setLoanStream(e.target.value); setLoanPage(0); }} aria-label="Filter by stream" className="h-9 rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950">
              <option value="">All streams</option>
              {streamNames.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <input
              type="search"
              value={loanSearch}
              onChange={(e) => { setLoanSearch(e.target.value); setLoanPage(0); }}
              placeholder="Search learner, reg no, title, barcode…"
              aria-label="Search loans"
              className="h-9 min-w-[200px] flex-1 rounded-[10px] border border-border bg-surface px-3 text-[12.5px] text-ink-950 outline-none focus:border-ink-950"
            />
            <label className="inline-flex items-center gap-1.5 text-[12px] text-ink-700">
              <input type="checkbox" checked={loanOverdueOnly} onChange={(e) => { setLoanOverdueOnly(e.target.checked); setLoanPage(0); }} />
              Overdue only
            </label>
            <span className="numeral text-[11.5px] text-muted">{filteredLoans.length} out</span>
          </div>
          <div className="overflow-x-auto px-s5 pb-s5">
            <table className="w-full min-w-[760px] border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-paper-200 text-left">
                  <th className="microlabel py-2 pr-2">Barcode</th>
                  <th className="microlabel py-2 pr-2">Title</th>
                  <th className="microlabel py-2 pr-2">Learner</th>
                  <th className="microlabel py-2 pr-2">Class / stream</th>
                  <th className="microlabel py-2 pr-2">Due</th>
                  <th className="microlabel py-2 pr-2">Status</th>
                  <th className="microlabel py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pagedLoans.map((l) => (
                  <tr key={l.copy_barcode} className="border-b border-paper-100">
                    <td className="py-2 pr-2 font-mono text-[11px] text-muted">{l.copy_barcode}</td>
                    <td className="py-2 pr-2 font-semibold text-ink-950">{l.title}</td>
                    <td className="py-2 pr-2">
                      <span className="block">{l.learner}</span>
                      <span className="block text-[11px] text-muted">{l.admission_no ?? "—"}</span>
                    </td>
                    <td className="py-2 pr-2 text-ink-600">{l.class_name ?? "—"}{l.stream ? ` · ${l.stream}` : ""}</td>
                    <td className="py-2 pr-2 font-mono">{l.due_on}</td>
                    <td className="py-2 pr-2">
                      {l.overdue ? <StatusPill tone="danger">overdue {l.days_overdue}d</StatusPill> : <StatusPill tone="ok">out</StatusPill>}
                    </td>
                    <td className="py-2 text-right">
                      <div className="inline-flex flex-wrap gap-1">
                        <Button size="sm2" disabled={pending} onClick={() => doReturn(l.copy_barcode)}>Return</Button>
                        <Button size="sm2" disabled={pending} onClick={() => doRenew(l.copy_barcode, 7)}>Renew 7d</Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredLoans.length === 0 ? (
                  <tr><td colSpan={7} className="py-6 text-center text-muted">Nothing is out.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <TablePaginationBar
            page={loanPage}
            pageSize={LOAN_PAGE_SIZE}
            total={filteredLoans.length}
            onPageChange={setLoanPage}
            onPageSizeChange={() => {}}
          />
        </Card>
      ) : null}

      {tab === "holds" ? (
        <Card>
          <CardHead
            title="Holds"
            sub="Reservations waiting for a free copy."
            action={canManage ? <Button size="sm" variant="primary" onClick={() => setNewHoldOpen(true)}><Plus size={14} /> New reservation</Button> : null}
          />
          {data.holds.length === 0 ? (
            <EmptyState title="No reservations" body="When a title is fully out, reserve it for the next reader here." />
          ) : (
            <div className="overflow-x-auto px-s5 pb-s5">
              <table className="w-full min-w-[720px] border-collapse text-[12.5px]">
                <thead>
                  <tr className="border-b border-paper-200 text-left">
                    <th className="microlabel py-2 pr-2">Title</th>
                    <th className="microlabel py-2 pr-2">Shelf</th>
                    <th className="microlabel py-2 pr-2">Learner</th>
                    <th className="microlabel py-2 pr-2">Class</th>
                    <th className="microlabel py-2 pr-2">Waiting</th>
                    <th className="microlabel py-2 pr-2">Copy free?</th>
                    <th className="microlabel py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.holds.map((h) => (
                    <tr key={h.id} className="border-b border-paper-100">
                      <td className="py-2 pr-2">
                        <span className="block font-semibold text-ink-950">{h.title}</span>
                        <span className="block text-[11px] text-muted">{h.author ?? "—"}</span>
                      </td>
                      <td className="py-2 pr-2 font-mono">{h.shelf}</td>
                      <td className="py-2 pr-2">{h.learner}</td>
                      <td className="py-2 pr-2 text-ink-600">{h.class_name ?? "—"}</td>
                      <td className="py-2 pr-2 font-mono">{h.days_waiting}d</td>
                      <td className="py-2 pr-2">
                        {h.available ? <StatusPill tone="ok">yes</StatusPill> : <StatusPill tone="warn">no</StatusPill>}
                      </td>
                      <td className="py-2 text-right">
                        <div className="inline-flex flex-wrap gap-1">
                          <Button size="sm2" disabled={pending || !h.available} onClick={() => {
                            const item = data.items.find((i) => i.id === h.item_id);
                            const freeCopy = item?.copies_detail.find((c) => !c.learner_id);
                            if (freeCopy) doIssue(freeCopy.barcode, h.learner_id, 14);
                          }}>Issue to learner</Button>
                          <Button size="sm2" disabled={pending} onClick={() => doCancelHold(h.id)}>Cancel</Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

        </Card>
      ) : null}

      {/* Add title modal — 3-step accession form */}
      {addOpen ? (
        <Modal title="Add a title (accession)" onClose={() => setAddOpen(false)}>
          <Wizard
            key={addKey}
            doneTitle="Title added"
            doneHint="Barcoded copies are on the shelf and in the catalog."
            renderDoneActions={() => <Button size="sm" onClick={() => setAddKey((k) => k + 1)}>Add another title</Button>}
            steps={[
              {
                title: "Book",
                hint: "Title, author and shelf placement.",
                content: (
                  <div className="grid gap-3">
                    <Field label="Title *"><input value={t} onChange={(e) => setT(e.target.value)} className={INPUT} placeholder="e.g. Oxford Kiswahili Fasihi" /></Field>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Author / publisher"><input value={a} onChange={(e) => setA(e.target.value)} className={INPUT} /></Field>
                      <Field label="ISBN"><input value={isbn} onChange={(e) => setIsbn(e.target.value)} className={INPUT} /></Field>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Category / subject"><input value={category} onChange={(e) => setCategory(e.target.value)} className={INPUT} placeholder="e.g. Set book, Fiction" /></Field>
                      <Field label="Shelf">
                        <SelectMenu value={shelf} onChange={setShelf} options={SHELVES.map((s) => ({ value: s.code, label: `${s.code} · ${s.name}` }))} ariaLabel="Shelf" />
                      </Field>
                    </div>
                  </div>
                ),
                validate: () => (t.trim().length < 2 ? "Title needs at least 2 characters." : null),
                answers: [{ label: "Title", value: t }, { label: "Author", value: a || "—" }, { label: "Shelf", value: `${shelf} · ${SHELVES.find((s) => s.code === shelf)?.name ?? ""}` }],
              },
              {
                title: "Copies & source",
                hint: "How many copies arrived, and where from?",
                content: (
                  <div className="grid gap-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field label="Copies *"><input type="number" min={1} max={50} value={copies} onChange={(e) => setCopies(Number(e.target.value) || 1)} className={INPUT} /></Field>
                      <Field label="Source">
                        <SelectMenu value={source} onChange={setSource} options={SOURCES.map((s) => ({ value: s, label: s }))} ariaLabel="Source" />
                      </Field>
                      <Field label="Condition">
                        <SelectMenu value={condition} onChange={setCondition} options={CONDITIONS.map((c) => ({ value: c, label: c }))} ariaLabel="Condition" />
                      </Field>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Vendor / donor"><input value={sourceRef} onChange={(e) => setSourceRef(e.target.value)} className={INPUT} /></Field>
                      <Field label="Unit price (KSh)"><input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className={INPUT} /></Field>
                    </div>
                  </div>
                ),
                validate: () => (copies < 1 ? "At least one copy is needed." : null),
                answers: [{ label: "Copies", value: String(copies) }, { label: "Source", value: source }, { label: "Condition", value: condition }, { label: "Price", value: price ? `KSh ${price}` : "KSh 0" }],
              },
              {
                title: "Accession",
                hint: "When it arrived and where it sits.",
                content: (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Received on"><input type="date" value={receivedOn} onChange={(e) => setReceivedOn(e.target.value)} className={INPUT} /></Field>
                    <Field label="Location / rack"><input value={location} onChange={(e) => setLocation(e.target.value)} className={INPUT} placeholder="e.g. Rack B3" /></Field>
                  </div>
                ),
                answers: [{ label: "Received", value: receivedOn || "—" }, { label: "Location", value: location || "—" }],
              },
            ]}
            onConfirm={doAdd}
          />
        </Modal>
      ) : null}

      {/* Issue modal */}
      {issueOpen ? (
        <Modal title={`Issue ${issueOpen.barcode}`} onClose={() => setIssueOpen(null)}>
          <IssueForm
            learners={learners}
            onSubmit={(learnerId, days) => { doIssue(issueOpen.barcode, learnerId, days); setIssueOpen(null); }}
            pending={pending}
          />
        </Modal>
      ) : null}

      {/* Hold modal */}
      {holdOpen ? (
        <Modal title={`Reserve ${holdOpen.title}`} onClose={() => setHoldOpen(null)}>
          <HoldForm
            learners={learners}
            onSubmit={(learnerId) => { doHold(holdOpen.id, learnerId); setHoldOpen(null); }}
            pending={pending}
          />
        </Modal>
      ) : null}

      {/* New reservation from the Holds tab */}
      {newHoldOpen ? (
        <Modal title="New reservation" onClose={() => setNewHoldOpen(false)}>
          <ReserveForm
            items={data.items}
            learners={learners}
            onSubmit={async (itemId, learnerId) => {
              const res = await reserveTitle(itemId, learnerId);
              if (typeof res === "string") setNewHoldOpen(false);
              return res;
            }}
          />
        </Modal>
      ) : null}

      {/* Re-shelve modal */}
      {shelveOpen ? (
        <Modal title={`Re-shelve ${shelveOpen.title}`} onClose={() => setShelveOpen(null)}>
          <ShelveForm
            item={shelveOpen}
            onSubmit={(shelf, category) => { doShelve(shelveOpen.id, shelf, category); setShelveOpen(null); }}
            pending={pending}
          />
        </Modal>
      ) : null}
    </div>
  );
}

const INPUT = "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-ink-950";
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-[12px] font-semibold text-ink-700">{label}</label>
      {children}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-[620px] rounded-[16px] bg-surface p-s6 shadow-2">
        <div className="mb-s4 flex items-center justify-between">
          <p className="font-display text-lg font-bold text-ink-950">{title}</p>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-[10px] border border-border text-ink-700 hover:bg-paper-100">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function CounterForm({ learners, onIssue, onReturn, pending }: { learners: Learner[]; onIssue: (b: string, l: string, d: number) => void; onReturn: (b: string) => void; pending: boolean }) {
  const [barcode, setBarcode] = useState("");
  const [learner, setLearner] = useState("");
  const [days, setDays] = useState(14);
  const [key, setKey] = useState(0);
  return (
    <div className="p-s5">
      <Wizard
        key={key}
        doneTitle="Counter action sent"
        doneHint="The loan record is updated."
        renderDoneActions={() => <Button size="sm" onClick={() => setKey((k) => k + 1)}>Next action</Button>}
        steps={[
          {
            title: "Book",
            hint: "Type the copy barcode and the loan length.",
            content: (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Barcode *"><input className={INPUT} value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="e.g. LIB-0001" /></Field>
                <Field label="Loan days"><input type="number" min={1} max={60} className={INPUT} value={days} onChange={(e) => setDays(Number(e.target.value) || 14)} /></Field>
              </div>
            ),
            validate: () => (barcode.trim().length < 3 ? "Enter the copy barcode." : null),
            answers: [{ label: "Barcode", value: barcode }, { label: "Days", value: String(days) }],
          },
          {
            title: "Learner",
            hint: "Choose the borrower for an issue, or skip for a return.",
            content: <FilteredLearnerSelect learners={learners} value={learner} onChange={setLearner} placeholder="— learner for issue —" />,
            answers: [{ label: "Learner", value: learners.find((l) => l.id === learner)?.name ?? "—" }],
          },
        ]}
        onConfirm={async () => {
          if (learner) { onIssue(barcode, learner, days); return `Issued ${barcode} to ${learners.find((l) => l.id === learner)?.name ?? "learner"}.`; }
          onReturn(barcode);
          return `Returned ${barcode}.`;
        }}
      />
    </div>
  );
}

function IssueForm({ learners, onSubmit, pending }: { learners: Learner[]; onSubmit: (l: string, d: number) => void; pending: boolean }) {
  const [learner, setLearner] = useState("");
  const [days, setDays] = useState(14);
  return (
    <Wizard
      doneTitle="Book issued"
      doneHint="The due date is on the loan list."
      steps={[
        {
          title: "Learner",
          hint: "Filter by class and stream, then pick the borrower.",
          content: <FilteredLearnerSelect learners={learners} value={learner} onChange={setLearner} placeholder="— pick learner —" />,
          validate: () => (!learner ? "Choose a learner." : null),
          answers: [{ label: "Learner", value: learners.find((l) => l.id === learner)?.name ?? "—" }],
        },
        {
          title: "Loan length",
          hint: "How many days may the learner keep it?",
          content: <Field label="Loan days"><input type="number" min={1} max={60} className={INPUT} value={days} onChange={(e) => setDays(Number(e.target.value) || 14)} /></Field>,
          answers: [{ label: "Days", value: String(days) }],
        },
      ]}
      onConfirm={async () => { onSubmit(learner, days); return `Issued for ${days} days.`; }}
    />
  );
}

function HoldForm({ learners, onSubmit, pending }: { learners: Learner[]; onSubmit: (l: string) => void; pending: boolean }) {
  const [learner, setLearner] = useState("");
  return (
    <Wizard
      doneTitle="Reservation recorded"
      doneHint="The learner is on the waiting list."
      steps={[
        {
          title: "Learner",
          hint: "Filter by class and stream, then pick the learner.",
          content: <FilteredLearnerSelect learners={learners} value={learner} onChange={setLearner} placeholder="— pick learner —" />,
          validate: () => (!learner ? "Choose a learner." : null),
          answers: [{ label: "Learner", value: learners.find((l) => l.id === learner)?.name ?? "—" }],
        },
      ]}
      onConfirm={async () => { onSubmit(learner); return "Reservation recorded."; }}
    />
  );
}

function ReserveForm({ items, learners, onSubmit }: { items: LibraryItemRow[]; learners: Learner[]; onSubmit: (itemId: string, learnerId: string) => Promise<string | null | { error: string }> }) {
  const [itemId, setItemId] = useState("");
  const [learner, setLearner] = useState("");
  return (
    <Wizard
      doneTitle="Reservation recorded"
      doneHint="The learner is on the waiting list."
      steps={[
        {
          title: "Title",
          hint: "Pick the book to reserve.",
          content: <SelectMenu value={itemId} onChange={setItemId} options={items.map((i) => ({ value: i.id, label: `${i.title} · shelf ${i.shelf} (${i.on_shelf} on shelf)` }))} ariaLabel="Title" placeholder="Choose title" />,
          validate: () => (!itemId ? "Choose a title." : null),
          answers: [{ label: "Title", value: items.find((i) => i.id === itemId)?.title ?? "—" }],
        },
        {
          title: "Learner",
          hint: "Filter by class and stream, then pick the learner.",
          content: <FilteredLearnerSelect learners={learners} value={learner} onChange={setLearner} placeholder="— pick learner —" />,
          validate: () => (!learner ? "Choose a learner." : null),
          answers: [{ label: "Learner", value: learners.find((l) => l.id === learner)?.name ?? "—" }],
        },
      ]}
      onConfirm={() => onSubmit(itemId, learner)}
    />
  );
}

function ShelveForm({ item, onSubmit, pending }: { item: LibraryItemRow; onSubmit: (s: string, c: string | null) => void; pending: boolean }) {
  const [shelf, setShelf] = useState(item.shelf);
  const [category, setCategory] = useState(item.category ?? "");
  return (
    <Wizard
      doneTitle="Title re-shelved"
      doneHint="The shelf room and catalog are updated."
      steps={[
        {
          title: "Shelf",
          hint: "Choose the new shelf.",
          content: <SelectMenu value={shelf} onChange={setShelf} options={SHELVES.map((s) => ({ value: s.code, label: `${s.code} · ${s.name}` }))} ariaLabel="Shelf" />,
          answers: [{ label: "Shelf", value: `${shelf} · ${SHELVES.find((s) => s.code === shelf)?.name ?? ""}` }],
        },
        {
          title: "Category",
          hint: "Optional subject or genre label.",
          content: <Field label="Category"><input value={category} onChange={(e) => setCategory(e.target.value)} className={INPUT} /></Field>,
          answers: [{ label: "Category", value: category || "—" }],
        },
      ]}
      onConfirm={async () => { onSubmit(shelf, category.trim() || null); return "Title re-shelved."; }}
    />
  );
}
