"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Card, CardHead, DataTable, EmptyState, Money, StatusPill } from "@mandela/ui";
import { TablePaginationBar } from "@/components/TablePaginationBar";
import { FilteredLearnerSelect, type LearnerOption } from "@/components/FilteredLearnerSelect";
import { notifyToast } from "@/components/ToastHost";
import {
  upsertFeeStructureAction,
  applyFeeStructureAction,
  deleteFeeStructureAction,
  upsertFeeDiscountAction,
  toggleFeeDiscountAction,
  deleteFeeDiscountAction,
  createFeePlanAction,
  setFeeConsentAction,
  answerLevyAction,
  type FeeStructureRow,
} from "@/lib/api";

const inputCx =
  "h-10 w-full rounded-[10px] border border-border bg-surface px-3 text-[13px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none";
const labelCx = "mb-1 block text-[12px] font-medium text-muted";

function formatMoneyField(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  const formattedWhole = whole ? Number(whole).toLocaleString("en-KE") : "";
  return rest.length > 0 ? `${formattedWhole}.${rest.join("").slice(0, 2)}` : formattedWhole;
}

function formatAuditTime(value: string | null): string {
  if (!value) return "Time unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";
  return date.toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Nairobi",
  });
}

/**
 * FeesWorkbench — unified Schoolhouse table + create/edit/apply/delete desk.
 * Shows how many structures exist, which are active in the term vs ready,
 * and lets staff create, edit, apply (activate), or delete unused rules.
 */
export function FeesWorkbench({
  termLabel,
  classes,
  structures,
  optionalStructures,
  learners,
}: {
  termLabel: string;
  classes: { id: number; name: string }[];
  structures: FeeStructureRow[];
  optionalStructures: { id: number; name: string }[];
  learners: LearnerOption[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "active" | "ready">("all");
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [classId, setClassId] = useState("");
  const [amount, setAmount] = useState("");
  const [isOptional, setIsOptional] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const activeCount = structures.filter((s) => s.used_in_term).length;
  const readyCount = structures.length - activeCount;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return structures.filter((s) => {
      if (filter === "active" && !s.used_in_term) return false;
      if (filter === "ready" && s.used_in_term) return false;
      if (classFilter === "__all_classes__" && s.class_id !== null) return false;
      if (classFilter && classFilter !== "__all_classes__" && String(s.class_id ?? "") !== classFilter) return false;
      if (q && !`${s.name} ${s.class_name ?? "all classes"}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [structures, filter, search, classFilter]);
  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const selectedRow = structures.find((item) => item.id === selectedId);
  const isApplied = Boolean(selectedRow?.used_in_term);

  function startCreate() {
    setSelectedId("");
    setName("");
    setClassId("");
    setAmount("");
    setIsOptional(false);
    setErr(null);
    setOk(null);
    requestAnimationFrame(() => nameInputRef.current?.focus());
  }

  function startEdit(row: FeeStructureRow) {
    setSelectedId(row.id);
    setName(row.name);
    setClassId(row.class_id ? String(row.class_id) : "");
    setAmount(formatMoneyField(String(Number(row.amount_cents) / 100)));
    setIsOptional(row.is_optional);
    setErr(null);
    setOk(null);
    requestAnimationFrame(() => nameInputRef.current?.focus());
  }

  function submit() {
    const cleanName = name.trim();
    if (cleanName.length < 2) return setErr("Give the fee item a name (min 2 letters).");
    const shillings = Number(amount.replace(/,/g, ""));
    if (!Number.isFinite(shillings) || shillings <= 0) return setErr("Enter the amount in Ksh (numbers only).");
    setErr(null);
    setOk(null);
    start(async () => {
      const r = await upsertFeeStructureAction({
        ...(selectedId ? { id: selectedId } : {}),
        name: cleanName,
        classId: classId ? Number(classId) : null,
        amountCents: Math.round(shillings * 100),
        isOptional,
      });
      if (r && "error" in r) {
        const msg = r.error ?? "Could not save.";
        notifyToast({ tone: "danger", title: "Could not save fee structure", body: msg });
        return setErr(msg);
      }
      const title = selectedId ? "Fee structure updated" : "Fee structure created";
      const detail = selectedRow?.used_in_term
        ? "Existing learner bills were not changed. Apply the revised rule for eligible learners who are not billed yet; use an audited invoice adjustment to correct an issued bill."
        : cleanName;
      setOk(title);
      notifyToast({ tone: "ok", title, body: detail });
      if (!selectedId) {
        setName("");
        setClassId("");
        setAmount("");
        setIsOptional(false);
      }
      router.refresh();
    });
  }

  function removeStructure(id: string) {
    setErr(null);
    setOk(null);
    start(async () => {
      const r = await deleteFeeStructureAction(id);
      setConfirmDeleteId(null);
      if (r && "error" in r && r.error) {
        notifyToast({ tone: "danger", title: "Could not delete fee structure", body: r.error });
        return setErr(r.error);
      }
      if (selectedId === id) startCreate();
      setOk("Fee structure deleted.");
      notifyToast({ tone: "ok", title: "Fee structure deleted" });
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]">
      {/* Left: Structures list with status filter, apply, edit, and delete */}
      <Card className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="font-display text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
              Fee structures
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted">
              {termLabel} · {activeCount} active in term · {readyCount} ready
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "all", label: `All (${structures.length})` },
                { key: "active", label: `Active (${activeCount})` },
                { key: "ready", label: `Ready (${readyCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setFilter(tab.key);
                  setPage(0);
                }}
                className={`inline-flex min-h-[36px] items-center whitespace-nowrap rounded-pill px-3 py-1 text-[12px] font-semibold transition-colors sm:min-h-[32px] ${
                  filter === tab.key
                    ? "bg-ink-950 text-bg"
                    : "border border-border bg-paper-50 text-muted hover:bg-paper-100 hover:text-ink-950"
                }`}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex h-8 items-center gap-1 rounded-pill bg-accent px-3 text-[12px] font-bold text-ink-950 transition-opacity hover:opacity-90"
            >
              <Plus size={13} aria-hidden /> New
            </button>
          </div>
        </div>

        {structures.length > 0 ? (
          <div className="mb-3 grid gap-2 sm:grid-cols-[1.3fr_1fr]">
            <input
              type="search"
              aria-label="Search fee structures"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search fee item or class…"
              className="h-9 w-full rounded-pill border border-border bg-paper-50 px-3.5 text-[12.5px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:bg-surface focus:outline-none"
            />
            <select
              aria-label="Filter structures by class"
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setPage(0);
              }}
              className="h-9 w-full rounded-[10px] border border-border bg-surface px-2.5 text-[12.5px] text-ink-950 focus:border-ink-950 focus:outline-none"
            >
              <option value="">All classes &amp; school-wide</option>
              <option value="__all_classes__">School-wide (All classes)</option>
              {classes.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {structures.length === 0 ? (
          <EmptyState
            title="No fee structures yet"
            body="Create your first fee structure using the form on the right, then apply it to make it active for this term."
            action={
              <Button variant="primary" size="sm" className="h-10 rounded-[12px]" onClick={startCreate}>
                Create fee structure
              </Button>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            title={filter === "active" ? "No active structures yet" : "No unused structures"}
            body={
              filter === "active"
                ? "Click “Apply to class” on any ready structure to activate it for the current term."
                : "All fee structures are already applied in this term."
            }
          />
        ) : (
          <DataTable
            columns={[
              { key: "name", title: "Item" },
              { key: "amount", title: "Amount", align: "right" },
              { key: "status", title: "Status" },
              { key: "actions", title: "Actions", align: "right" },
            ]}
            rows={visible.map((r) => ({
              name: (
                <div className="min-w-0">
                  <span className="block font-semibold text-ink-950">{r.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muted">
                    <span>{r.class_name ?? "All classes"}</span>
                    <span>·</span>
                    <span>{r.is_optional ? "Consent" : "Auto"}</span>
                    <span>·</span>
                    {r.used_in_term ? (
                      <span className="text-[11.5px]">Edit to change billing mode</span>
                    ) : (
                      <ConsentToggle structureId={r.id} isOptional={r.is_optional} />
                    )}
                  </span>
                  <span className="mt-1 block break-words text-[11px] text-muted">
                    {r.last_changed_at
                      ? `Latest rule change by ${r.last_changed_by ?? "unknown account"}${r.last_changed_account ? ` (${r.last_changed_account})` : ""} · ${formatAuditTime(r.last_changed_at)}`
                      : "No fee change audit entry available"}
                  </span>
                </div>
              ),
              amount: <Money cents={r.amount_cents} />,
              status: (
                <StatusPill tone={r.used_in_term ? "ok" : "warn"}>
                  {r.used_in_term ? "Active" : "Ready"}
                </StatusPill>
              ),
              actions: (
                <div className="inline-flex flex-wrap items-center justify-end gap-1.5 whitespace-nowrap">
                  <ApplyButton structureId={r.id} name={r.name} />
                  <button
                    type="button"
                    onClick={() => startEdit(r)}
                    title="Edit fee structure"
                    className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100"
                  >
                    <Pencil size={11} aria-hidden /> Edit
                  </button>
                  {!r.used_in_term ? (
                    confirmDeleteId === r.id ? (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => removeStructure(r.id)}
                          className="h-8 whitespace-nowrap rounded-[8px] bg-danger px-2.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-50"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 whitespace-nowrap rounded-[8px] border border-border bg-surface px-2.5 text-[11px] font-medium text-muted hover:bg-paper-100"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(r.id)}
                        title="Delete unused fee structure"
                        className="inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-[8px] border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-danger hover:bg-danger-bg"
                      >
                        <Trash2 size={11} aria-hidden /> Delete
                      </button>
                    )
                  ) : null}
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
          noun="structures"
        />
      </Card>

      {/* Right: Create / Edit form + Consent desk */}
      <div id="create-structure-form" className="grid gap-3.5 scroll-mt-6 self-start">
        <Card>
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-[17px] font-semibold text-ink-950">
                {selectedId ? "Edit fee structure" : "Create fee structure"}
              </h2>
              <p className="mt-0.5 text-[12px] text-muted">
                {selectedId
                  ? "Update the fee rule. Existing learner bills keep their issued amounts."
                  : "Add a fee line for the active term, then click Apply to class."}
              </p>
            </div>
            {selectedId ? (
              <button
                type="button"
                onClick={startCreate}
                className="h-7 shrink-0 rounded-pill border border-border bg-paper-50 px-2.5 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100"
              >
                + New
              </button>
            ) : null}
          </div>

          <div className="grid gap-2.5">
            {structures.length > 0 ? (
              <div>
                <label className={labelCx} htmlFor="fee-edit-existing">Select structure to edit</label>
                <select
                  id="fee-edit-existing"
                  value={selectedId}
                  onChange={(event) => {
                    const id = event.target.value;
                    if (!id) return startCreate();
                    const found = structures.find((item) => item.id === id);
                    if (found) startEdit(found);
                  }}
                  className={inputCx}
                >
                  <option value="">+ Create a new fee structure</option>
                  {structures.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name} · {row.class_name ?? "All classes"}{row.used_in_term ? " (applied — existing bills stay unchanged)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label className={labelCx} htmlFor="fee-name">Name</label>
              <input
                ref={nameInputRef}
                id="fee-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputCx}
                placeholder="Tuition · Term 3"
                required
              />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className={labelCx} htmlFor="fee-class">Class / stream</label>
                <select id="fee-class" value={classId} onChange={(event) => setClassId(event.target.value)} className={inputCx}>
                  <option value="">All classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCx} htmlFor="fee-amount">Amount (Ksh)</label>
                <input
                  id="fee-amount"
                  value={amount}
                  onChange={(event) => setAmount(formatMoneyField(event.target.value))}
                  inputMode="decimal"
                  className={inputCx}
                  placeholder="12,500"
                  required
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-[13px] text-ink-950">
              <input
                type="checkbox"
                checked={isOptional}
                onChange={(event) => setIsOptional(event.target.checked)}
                className="h-4 w-4 accent-ink-950"
              />
              Optional levy — bills only after guardian consent
            </label>

            {isApplied ? (
              <p className="rounded-[10px] bg-warn-bg px-3 py-2 text-[12px] font-medium text-warn">
                This rule has been applied. Saving changes affects eligible future bills only; existing learner bills stay unchanged. Apply the revised rule to bill eligible learners who are not billed yet. Use an audited invoice adjustment for an issued bill.
              </p>
            ) : null}
            {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
            {ok ? <p className="text-[12.5px] font-semibold text-ok" role="status">{ok}</p> : null}

            <Button variant="primary" size="sm" className="h-11 rounded-[12px]" onClick={submit} disabled={pending}>
              {pending ? "Saving…" : selectedId ? "Save changes" : "Create fee structure"}
            </Button>
          </div>
        </Card>

        <LevyConsentDesk structures={optionalStructures} learners={learners} />
      </div>
    </div>
  );
}

export function ApplyButton({ structureId, name }: { structureId: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function apply() {
    start(async () => {
      const r = await applyFeeStructureAction(structureId);
      if (r && "error" in r) {
        const errText = r.error ?? "Could not apply.";
        notifyToast({ tone: "danger", title: `Could not apply “${name}”`, body: errText });
        return setMsg(errText);
      }
      const applied = (r as { applied?: number })?.applied ?? 0;
      const body =
        applied === 0
          ? "All eligible learners are already billed — 0 new bills created."
          : `${applied} new learner ${applied === 1 ? "bill" : "bills"} created.`;
      setMsg(applied === 0 ? "Already billed (0 new)" : `${applied} new ${applied === 1 ? "bill" : "bills"}`);
      notifyToast({
        tone: applied === 0 ? "neutral" : "ok",
        title: applied === 0 ? `No changes for “${name}”` : `Applied “${name}”`,
        body,
      });
      router.refresh();
    });
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={apply}
        disabled={pending}
        className="h-8 shrink-0 whitespace-nowrap rounded-[8px] bg-ink-950 px-3 text-[11.5px] font-semibold text-bg transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Applying…" : "Apply to class"}
      </button>
      {msg ? <span className="text-[11px] font-medium text-muted">{msg}</span> : null}
    </span>
  );
}

/** Consent toggle on a fee line — flipping it is an audited decision. */
export function ConsentToggle({ structureId, isOptional }: { structureId: string; isOptional: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function flip() {
    start(async () => {
      const r = await setFeeConsentAction({ id: Number(structureId), isOptional: !isOptional });
      if (r.ok) {
        notifyToast({
          tone: "ok",
          title: "Billing mode updated",
          body: isOptional ? "Switched to automatic billing." : "Switched to optional (consent-first).",
        });
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Could not update billing mode", body: r.error ?? "Failed" });
      }
    });
  }

  return (
    <button
      type="button"
      disabled={pending}
      onClick={flip}
      className="text-[11.5px] font-medium text-muted underline-offset-4 hover:text-ink-950 hover:underline disabled:opacity-50"
    >
      {pending ? "…" : isOptional ? "Make auto" : "Make optional"}
    </button>
  );
}

/** Consent desk — record the parent's answer on an optional levy for one learner. */
export function LevyConsentDesk({
  structures,
  learners,
}: {
  structures: { id: number; name: string }[];
  learners: LearnerOption[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [learnerId, setLearnerId] = useState("");

  function submit(fd: FormData) {
    const structureId = Number(fd.get("structureId"));
    const choice = String(fd.get("choice") ?? "") as "granted" | "declined";
    if (!structureId || !learnerId || !choice) {
      setMsg({ ok: false, text: "Pick the levy, the learner, and what the parent said." });
      return;
    }
    start(async () => {
      const r = await answerLevyAction({ structureId, learnerId, choice });
      const text = r.ok
        ? choice === "granted"
          ? "Consent granted — the levy bills."
          : "Declined — off the bill."
        : r.error ?? "Failed";
      setMsg({ ok: r.ok, text });
      notifyToast({
        tone: r.ok ? "ok" : "danger",
        title: r.ok ? "Consent recorded" : "Could not record consent",
        body: text,
      });
      if (r.ok) router.refresh();
    });
  }

  return (
    <Card>
      <CardHead title="Consent desk" sub="Record parent consent for an optional levy" />
      {structures.length === 0 ? (
        <p className="text-[12.5px] text-muted">No optional levies yet. Mark a structure as optional to record consent here.</p>
      ) : (
        <form
          className="grid gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            submit(new FormData(e.currentTarget));
          }}
        >
          <div>
            <label className={labelCx} htmlFor="cd-levy">Optional levy</label>
            <select id="cd-levy" name="structureId" className={inputCx}>
              <option value="">Choose the levy…</option>
              {structures.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <span className={labelCx}>Learner</span>
              <FilteredLearnerSelect
                learners={learners}
                value={learnerId}
                onChange={setLearnerId}
                placeholder="Choose learner…"
              />
            </div>
            <div>
              <label className={labelCx} htmlFor="cd-choice">Decision</label>
              <select id="cd-choice" name="choice" className={inputCx} defaultValue="">
                <option value="">Choose…</option>
                <option value="granted">Yes — bill it</option>
                <option value="declined">No — do not bill</option>
              </select>
            </div>
          </div>
          {msg ? <p className={msg.ok ? "text-[12.5px] font-semibold text-ok" : "text-[12.5px] font-semibold text-danger"} role="status">{msg.text}</p> : null}
          <Button type="submit" variant="secondary" size="sm" className="h-10 rounded-[12px]" disabled={pending}>
            {pending ? "Recording…" : "Record consent"}
          </Button>
        </form>
      )}
    </Card>
  );
}

export function DiscountActions({ id, name, active }: { id: string; name: string; active: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function toggle() {
    start(async () => {
      const r = await toggleFeeDiscountAction({ id, active: !active });
      if (r.ok) {
        notifyToast({ tone: "ok", title: active ? "Discount paused" : "Discount activated", body: name });
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Could not update discount", body: r.error ?? "Failed" });
      }
    });
  }

  function remove() {
    start(async () => {
      const r = await deleteFeeDiscountAction(id);
      if (r.ok) {
        notifyToast({ tone: "ok", title: "Discount deleted", body: name });
        router.refresh();
      } else {
        notifyToast({ tone: "danger", title: "Could not delete discount", body: r.error ?? "Failed" });
      }
    });
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <button
        type="button"
        disabled={pending}
        onClick={toggle}
        className="h-7 rounded-[8px] border border-border bg-paper-50 px-2 text-[11.5px] font-semibold text-ink-950 hover:bg-paper-100 disabled:opacity-50"
      >
        {active ? "Pause" : "Activate"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={remove}
        aria-label={`Delete ${name}`}
        className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-border bg-paper-50 px-2 text-[11.5px] font-semibold text-danger hover:bg-danger-bg disabled:opacity-50"
      >
        <Trash2 size={11} aria-hidden /> Delete
      </button>
    </span>
  );
}

export function DiscountForm({ classes }: { classes: { id: number; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  function submit(fd: FormData) {
    const name = String(fd.get("name") ?? "").trim();
    const nth = Number(fd.get("appliesFrom") ?? 2);
    const percent = Number(fd.get("percent") ?? 0);
    if (name.length < 2) return setErr("Name the rule — e.g. Second child.");
    if (!Number.isFinite(percent) || percent <= 0 || percent > 100) return setErr("Percent must be between 1 and 100.");
    setErr(null);
    start(async () => {
      const r = await upsertFeeDiscountAction({
        name,
        classId: String(fd.get("classId") ?? "") ? Number(fd.get("classId")) : null,
        appliesFrom: nth,
        percentOff: percent,
        active: true,
      });
      if (r && "error" in r) {
        const msg = r.error ?? "Could not save.";
        notifyToast({ tone: "danger", title: "Could not save discount rule", body: msg });
        return setErr(msg);
      }
      notifyToast({ tone: "ok", title: "Sibling discount saved", body: name });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHead title="Add sibling discount" sub="The Nth child in a family pays less" />
      <form action={submit} className="grid gap-2.5">
        <div>
          <label className={labelCx} htmlFor="disc-name">Rule name</label>
          <input id="disc-name" name="name" className={inputCx} placeholder="Second child" required />
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <div>
            <label className={labelCx} htmlFor="disc-class">Class scope</label>
            <select id="disc-class" name="classId" className={inputCx} defaultValue="">
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCx} htmlFor="disc-nth">From child #</label>
            <input id="disc-nth" name="appliesFrom" type="number" min={2} max={12} defaultValue={2} className={inputCx} />
          </div>
          <div>
            <label className={labelCx} htmlFor="disc-percent">Percent off</label>
            <input id="disc-percent" name="percent" inputMode="decimal" className={inputCx} placeholder="10" required />
          </div>
        </div>
        {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
        <Button type="submit" variant="primary" size="sm" className="h-10 rounded-[12px]" disabled={pending}>
          {pending ? "Saving…" : "Save rule"}
        </Button>
      </form>
    </Card>
  );
}

export function PlanForm({ learners }: { learners: LearnerOption[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [nParts, setNParts] = useState(3);
  const [learnerId, setLearnerId] = useState("");

  function submit(fd: FormData) {
    const name = String(fd.get("name") ?? "").trim() || "Term plan";
    if (!learnerId) return setErr("Pick the learner this plan is for.");
    const parts = Array.from({ length: nParts }, (_, i) => {
      const amount = Number(String(fd.get(`p${i + 1}-amount`) ?? "").replace(/,/g, ""));
      return {
        label: String(fd.get(`p${i + 1}-label`) ?? `Part ${i + 1}`),
        dueOn: String(fd.get(`p${i + 1}-due`) ?? ""),
        amountCents: Math.round((Number.isFinite(amount) ? amount : 0) * 100),
      };
    });
    if (parts.some((p) => !/^\d{4}-\d{2}-\d{2}$/.test(p.dueOn))) return setErr("Every part needs a due date.");
    if (parts.some((p) => p.amountCents <= 0)) return setErr("Every part needs an amount.");
    setErr(null);
    start(async () => {
      const r = await createFeePlanAction({ learnerId, name, parts });
      if (r && "error" in r) {
        const msg = r.error ?? "Could not save.";
        notifyToast({ tone: "danger", title: "Could not save instalment plan", body: msg });
        return setErr(msg);
      }
      setNParts(3);
      notifyToast({ tone: "ok", title: "Instalment plan saved", body: name });
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHead title="Add instalment plan" sub="Split a learner's balance into scheduled due dates" />
      <form action={submit} className="grid gap-2.5">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <span className={labelCx}>Learner</span>
            <FilteredLearnerSelect
              learners={learners}
              value={learnerId}
              onChange={setLearnerId}
              placeholder="Choose learner…"
            />
          </div>
          <div>
            <label className={labelCx} htmlFor="plan-name">Plan name</label>
            <input id="plan-name" name="name" className={inputCx} placeholder="Term plan · 3 parts" />
          </div>
        </div>
        <div>
          <label className={labelCx} htmlFor="plan-parts">Parts</label>
          <select id="plan-parts" value={nParts} onChange={(e) => setNParts(Number(e.target.value))} className={inputCx}>
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        {Array.from({ length: nParts }, (_, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <div>
              <label className={labelCx} htmlFor={`p${i + 1}-label`}>Part {i + 1} label</label>
              <input id={`p${i + 1}-label`} name={`p${i + 1}-label`} className={inputCx} defaultValue={`By ${["half-term", "end of term", "closing week"][i] ?? `week ${i + 4}`}`} />
            </div>
            <div>
              <label className={labelCx} htmlFor={`p${i + 1}-due`}>Due</label>
              <input id={`p${i + 1}-due`} name={`p${i + 1}-due`} type="date" className={inputCx} required />
            </div>
            <div>
              <label className={labelCx} htmlFor={`p${i + 1}-amount`}>Ksh</label>
              <input
                id={`p${i + 1}-amount`}
                name={`p${i + 1}-amount`}
                inputMode="decimal"
                onInput={(e) => { e.currentTarget.value = formatMoneyField(e.currentTarget.value); }}
                className={inputCx}
                placeholder="5,000"
                required
              />
            </div>
          </div>
        ))}
        {err ? <p className="text-[12.5px] font-semibold text-danger">{err}</p> : null}
        <Button type="submit" variant="primary" size="sm" className="h-10 rounded-[12px]" disabled={pending}>
          {pending ? "Saving…" : "Save plan"}
        </Button>
      </form>
    </Card>
  );
}

export function SiblingDiscountsTable({
  discounts,
}: {
  discounts: { id: string; name: string; applies_from: number; class_name: string | null; percent_off: string | number; active: boolean }[];
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? discounts.filter((d) => `${d.name} ${d.class_name ?? "all classes"}`.toLowerCase().includes(q)) : discounts;
  }, [discounts, search]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <div className="grid gap-2.5">
      {discounts.length > 5 ? (
        <input
          type="search"
          aria-label="Search sibling discounts"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder="Search discount rule or class…"
          className="h-9 w-full rounded-pill border border-border bg-paper-50 px-3.5 text-[12.5px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:bg-surface focus:outline-none"
        />
      ) : null}
      {filtered.length === 0 ? (
        <p className="py-3 text-[13px] text-muted">No discount rules match “{search}”.</p>
      ) : (
        <DataTable
          columns={[
            { key: "name", title: "Rule" },
            { key: "scope", title: "Scope" },
            { key: "off", title: "Off", align: "right" },
            { key: "status", title: "Status" },
            { key: "actions", title: "", align: "right" },
          ]}
          rows={visible.map((d) => ({
            name: (
              <div>
                <span className="font-semibold text-ink-950">{d.name}</span>
                <span className="block text-[11.5px] text-muted">From child #{d.applies_from}</span>
              </div>
            ),
            scope: d.class_name ?? "All classes",
            off: `${d.percent_off}%`,
            status: <StatusPill tone={d.active ? "ok" : "neutral"}>{d.active ? "Active" : "Paused"}</StatusPill>,
            actions: <DiscountActions id={d.id} name={d.name} active={d.active} />,
          }))}
        />
      )}
      <TablePaginationBar
        total={filtered.length}
        page={safePage}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        noun="rules"
      />
    </div>
  );
}

export function InstalmentPlansTable({
  plans,
}: {
  plans: { learner: string; class_name: string | null; plan_name: string; parts: number; paid_cents: string; total_cents: string; next_due: string | null }[];
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? plans.filter((p) => `${p.learner} ${p.class_name ?? ""} ${p.plan_name}`.toLowerCase().includes(q)) : plans;
  }, [plans, search]);

  const safePage = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <div className="grid gap-2.5">
      {plans.length > 5 ? (
        <input
          type="search"
          aria-label="Search instalment plans"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          placeholder="Search learner, class, or plan…"
          className="h-9 w-full rounded-pill border border-border bg-paper-50 px-3.5 text-[12.5px] text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:bg-surface focus:outline-none"
        />
      ) : null}
      {filtered.length === 0 ? (
        <p className="py-3 text-[13px] text-muted">No instalment plans match “{search}”.</p>
      ) : (
        <DataTable
          columns={[
            { key: "learner", title: "Learner" },
            { key: "class", title: "Class" },
            { key: "plan", title: "Plan" },
            { key: "progress", title: "Paid / scheduled", align: "right" },
            { key: "due", title: "Next due" },
          ]}
          rows={visible.map((p) => ({
            learner: p.learner,
            class: p.class_name ?? "—",
            plan: `${p.plan_name} · ${p.parts} parts`,
            progress: (
              <span className="tabular-nums">
                <Money cents={p.paid_cents} /> <span className="text-ink-400">/</span> <Money cents={p.total_cents} />
              </span>
            ),
            due: p.next_due ?? "—",
          }))}
        />
      )}
      <TablePaginationBar
        total={filtered.length}
        page={safePage}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        noun="plans"
      />
    </div>
  );
}
