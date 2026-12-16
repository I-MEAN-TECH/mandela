"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { Button, Card, CardHead, EmptyState, Money, SelectMenu, StatusPill, Wizard } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";
import { adjustStockAction, createStoreItemAction, type StoreData } from "@/lib/api";

const INPUT = "h-11 w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary";
const CATEGORIES = [
  { value: "general", label: "General" },
  { value: "uniform", label: "Uniform" },
  { value: "stationery", label: "Stationery" },
  { value: "cleaning", label: "Cleaning" },
  { value: "kitchen", label: "Kitchen" },
  { value: "sports", label: "Sports" },
  { value: "lab", label: "Lab" },
];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

/** Store desk — add items, adjust stock with a reason, and spot low stock. */
export function StoreClient({ items }: { items: StoreData["items"] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [addKey, setAddKey] = useState(0);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("general");
  const [qty, setQty] = useState("0");
  const [threshold, setThreshold] = useState("5");
  const [price, setPrice] = useState("");

  const [adjustItem, setAdjustItem] = useState<StoreData["items"][number] | null>(null);
  const [adjustKey, setAdjustKey] = useState(0);
  const [direction, setDirection] = useState<"in" | "out">("out");
  const [amount, setAmount] = useState("1");
  const [note, setNote] = useState("");

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((i) => {
      if (lowOnly && !i.low) return false;
      if (needle && !`${i.name} ${i.category} ${i.section_name ?? ""}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [items, search, lowOnly]);

  const say = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    notifyToast({ title: ok ? "Saved" : "Not saved", body: text, tone: ok ? "ok" : "danger" });
  };

  const createItem = async () => {
    const r = await createStoreItemAction({
      name: name.trim(),
      category,
      qtyOnHand: Number(qty) || 0,
      lowStockThreshold: Number(threshold) || 0,
      unitPriceCents: Math.round((Number(price) || 0) * 100),
    });
    if (!r.ok) return { error: r.error ?? "Could not add the item" };
    say(true, `${name.trim()} added to stock.`);
    setName(""); setCategory("general"); setQty("0"); setThreshold("5"); setPrice("");
    setAddKey((k) => k + 1); setAddOpen(false);
    router.refresh();
    return `${name.trim()} is now tracked in the store.`;
  };

  const applyAdjust = async () => {
    if (!adjustItem) return { error: "Pick an item first" };
    const n = Math.abs(Number(amount) || 0);
    if (n < 1) return { error: "Enter a quantity of 1 or more." };
    const delta = direction === "in" ? n : -n;
    const r = await adjustStockAction({ itemId: adjustItem.id, delta, note: note.trim() || null });
    if (!r.ok) return { error: r.error ?? "Could not adjust stock" };
    say(true, `${adjustItem.name}: ${direction === "in" ? "+" : "−"}${n} recorded.`);
    setAdjustItem(null); setAmount("1"); setNote("");
    router.refresh();
    return `${adjustItem.name} stock updated by ${delta > 0 ? "+" : ""}${delta}.`;
  };

  return (
    <div className="grid gap-s4">
      {msg ? (
        <p role="status" className={`rounded-sm border px-3 py-2 text-[12.5px] font-semibold ${msg.ok ? "border-ok/30 bg-ok-bg text-ok" : "border-danger/30 bg-danger-bg text-danger"}`}>
          {msg.text}
        </p>
      ) : null}

      <Card>
        <CardHead
          title="Stock"
          sub="Every movement is written to history and the audit trail."
          action={
            <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
              <Plus size={14} /> Add item
            </Button>
          }
        />
        <div className="mb-s3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item, category or section…"
            aria-label="Search stock"
            className="h-10 min-w-[200px] flex-1 rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary"
          />
          <label className="inline-flex min-h-[40px] items-center gap-1.5 text-[12.5px] text-ink-700">
            <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
            Low stock only
          </label>
          <span className="numeral text-[11.5px] text-muted">{visible.length} of {items.length}</span>
        </div>
        {visible.length === 0 ? (
          <EmptyState title={items.length === 0 ? "No stock items yet" : "No items match"} body={items.length === 0 ? "Add the first item to start tracking stock." : "Try a different search or clear the low-stock filter."} />
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {visible.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                <span className="font-semibold text-ink-950">{i.name}</span>
                <StatusPill tone="neutral">{i.category}</StatusPill>
                {i.section_name ? <StatusPill tone="ok">kit: {i.section_name}</StatusPill> : null}
                <span className={i.low ? "font-semibold text-warn" : "text-muted"}>×{i.qty_on_hand} {i.low ? "(low)" : ""}</span>
                <Money cents={i.unit_price} className="text-[12.5px]" />
                <Button size="sm2" className="ml-auto" disabled={pending} onClick={() => { setAdjustItem(i); setAdjustKey((k) => k + 1); setDirection("out"); setAmount("1"); setNote(""); }}>
                  Adjust
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {addOpen ? (
        <Modal title="Add stock item" onClose={() => setAddOpen(false)}>
          <Wizard
            key={addKey}
            doneTitle="Item added"
            doneHint="It now appears in the stock list."
            steps={[
              {
                title: "Item",
                hint: "What is it, and how do we group it?",
                content: (
                  <div className="grid gap-3">
                    <Field label="Item name *"><input className={INPUT} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Exercise book A5" /></Field>
                    <Field label="Category">
                      <SelectMenu value={category} onChange={setCategory} options={CATEGORIES} ariaLabel="Category" />
                    </Field>
                  </div>
                ),
                validate: () => (name.trim().length < 2 ? "Item name needs at least 2 characters." : null),
                answers: [{ label: "Item", value: name }, { label: "Category", value: category }],
              },
              {
                title: "Stock & price",
                hint: "Opening quantity, low-stock alert level, and unit price.",
                content: (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="Opening quantity"><input type="number" min={0} className={INPUT} value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
                    <Field label="Low-stock alert at"><input type="number" min={0} className={INPUT} value={threshold} onChange={(e) => setThreshold(e.target.value)} /></Field>
                    <Field label="Unit price (KSh)"><input inputMode="decimal" className={INPUT} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" /></Field>
                  </div>
                ),
                validate: () => (Number(qty) < 0 || Number(threshold) < 0 || Number(price) < 0 ? "Numbers cannot be negative." : null),
                answers: [
                  { label: "Opening quantity", value: qty },
                  { label: "Low-stock alert", value: threshold },
                  { label: "Unit price", value: price ? `KSh ${price}` : "KSh 0" },
                ],
              },
            ]}
            onConfirm={createItem}
          />
        </Modal>
      ) : null}

      {adjustItem ? (
        <Modal title={`Adjust ${adjustItem.name}`} onClose={() => setAdjustItem(null)}>
          <Wizard
            key={adjustKey}
            doneTitle="Stock adjusted"
            doneHint="Movement history and audit trail updated."
            steps={[
              {
                title: "Movement",
                hint: "Is stock coming in or going out?",
                content: (
                  <div className="grid gap-3">
                    <div className="flex gap-2">
                      {(["out", "in"] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          aria-pressed={direction === d}
                          onClick={() => setDirection(d)}
                          className={`min-h-[44px] flex-1 rounded-sm border px-3 text-[13px] font-semibold ${direction === d ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-ink-700"}`}
                        >
                          {d === "out" ? "Issue out (−)" : "Receive in (+)"}
                        </button>
                      ))}
                    </div>
                    <Field label="Quantity *"><input type="number" min={1} className={INPUT} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
                    <Field label="Reason / note"><input className={INPUT} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Issued to Grade 7" /></Field>
                  </div>
                ),
                validate: () => (Number(amount) < 1 ? "Enter a quantity of 1 or more." : null),
                answers: [
                  { label: "Item", value: adjustItem.name },
                  { label: "Movement", value: `${direction === "in" ? "+" : "−"}${amount}` },
                  { label: "Note", value: note || "—" },
                ],
              },
            ]}
            onConfirm={applyAdjust}
          />
        </Modal>
      ) : null}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/40 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-[560px] rounded-[16px] border border-border bg-surface p-5 shadow-2">
        <div className="mb-4 flex items-center justify-between">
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
