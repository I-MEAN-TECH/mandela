"use client";

import { useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Wizard } from "@mandela/ui";
import {
  setGuardianRelationshipAction,
  unlinkGuardianAction,
  linkGuardianAction,
  moveLearnerClassAction,
} from "@/lib/api";

/**
 * Learner 360 actions (flank batch E) — the relationship editor and the
 * class move. Leaders only (the API enforces it too); every write audited.
 */

const inputCx = "h-9 rounded-sm border border-paper-300 bg-surface px-2.5 text-[12.5px] text-ink-950";

export function GuardianRelationshipRow({
  learnerId,
  guardianId,
  guardianName,
  relationship,
  isPrimary,
}: {
  learnerId: string;
  guardianId: string;
  guardianName: string;
  relationship: string;
  isPrimary: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [rel, setRel] = useState(relationship);

  function save(nextPrimary: boolean) {
    start(async () => {
      const r = await setGuardianRelationshipAction({ learnerId, guardianId, relationship: rel, isPrimary: nextPrimary });
      setMsg(r.ok ? "Saved" : r.error ?? "Failed");
      if (r.ok) {
        setEditing(false);
        router.refresh();
      }
    });
  }

  function unlink() {
    if (!window.confirm(`Remove ${guardianName} from this learner? The history stays in the audit trail.`)) return;
    start(async () => {
      const r = await unlinkGuardianAction({ learnerId, guardianId });
      setMsg(r.ok ? "Link removed" : r.error ?? "Failed");
      if (r.ok) router.refresh();
    });
  }

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" disabled={pending} onClick={() => setEditing(true)}>Edit</Button>
        <Button variant="ghost" disabled={pending} onClick={unlink}>Unlink</Button>
        {msg ? <span className="text-[11.5px] text-ink-500">{msg}</span> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input value={rel} onChange={(e) => setRel(e.target.value)} maxLength={40} aria-label="Relationship" className={inputCx} />
      <label className="flex items-center gap-1.5 text-[12px] text-ink-700">
        <input type="checkbox" defaultChecked={isPrimary} className="h-3.5 w-3.5 accent-primary" onChange={(e) => save(e.target.checked)} />
        primary
      </label>
      <Button variant="secondary" disabled={pending} onClick={() => save(isPrimary)}>{pending ? "Saving…" : "Save"}</Button>
      <Button variant="ghost" disabled={pending} onClick={() => setEditing(false)}>Cancel</Button>
      {msg ? <span className="text-[11.5px] text-ink-500">{msg}</span> : null}
    </div>
  );
}

export function LinkGuardianForm({ learnerId, guardians }: { learnerId: string; guardians: { id: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [guardianId, setGuardianId] = useState("");
  const [relationship, setRelationship] = useState("");
  const [key, setKey] = useState(0);

  async function submit() {
    const rel = relationship.trim() || "guardian";
    if (!guardianId) return { error: "Pick a guardian." };
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await linkGuardianAction({ learnerId, guardianId, relationship: rel });
        setMsg(r.ok ? "Guardian linked" : r.error ?? "Failed");
        if (r.ok) {
          setOpen(false);
          router.refresh();
        }
        if (!r.ok) return resolve({ error: r.error ?? "Failed" });
        resolve("Guardian linked.");
      });
    });
  }

  if (!open) {
    return (
      <div className="flex items-center gap-2">
        <Button variant="secondary" disabled={pending} onClick={() => setOpen(true)}>Link a guardian…</Button>
        {msg ? <span className="text-[11.5px] text-ink-500">{msg}</span> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Wizard
        key={key}
        doneTitle="Guardian linked"
        doneHint="The family link is recorded."
        renderDoneActions={() => <Button size="sm" onClick={() => { setGuardianId(""); setRelationship(""); setOpen(false); }}>Done</Button>}
        steps={[
          {
            title: "Guardian",
            hint: "Which guardian?",
            content: (
              <select value={guardianId} onChange={(e) => setGuardianId(e.target.value)} required className={inputCx}>
                <option value="">Guardian…</option>
                {guardians.map((g) => (
                  <option key={g.id} value={g.id}>{g.label}</option>
                ))}
              </select>
            ),
            validate: () => (!guardianId ? "Pick a guardian." : null),
            answers: [{ label: "Guardian", value: guardians.find((g) => g.id === guardianId)?.label ?? guardianId }],
          },
          {
            title: "Relationship",
            hint: "How are they related?",
            content: (
              <input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="Relationship (mother, father…)" maxLength={40} className={inputCx} />
            ),
            answers: [{ label: "Relationship", value: relationship.trim() || "guardian" }],
          },
        ]}
        onConfirm={submit}
      />
      <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      {msg ? <span className="text-[11.5px] text-ink-500">{msg}</span> : null}
    </div>
  );
}

export function ClassMoveForm({
  learnerId,
  classes,
  currentClassId,
}: {
  learnerId: string;
  classes: { id: number; name: string }[];
  currentClassId: number | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [toClassId, setToClassId] = useState("");
  const [kind, setKind] = useState("promotion");
  const [reason, setReason] = useState("");
  const [key, setKey] = useState(0);

  async function submit() {
    const id = Number(toClassId);
    if (!id || id === currentClassId) return { error: "Pick a different class." };
    if (kind !== "correction" && !reason.trim()) return { error: "Promotions and transfers need a reason — corrections don't." };
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await moveLearnerClassAction({ learnerId, toClassId: id, kind, reason: reason.trim() || undefined });
        const d = r.ok && r.data && typeof r.data === "object" ? (r.data as { from?: string; to?: string }) : null;
        setMsg(r.ok ? { ok: true, text: `Moved: ${d?.from ?? "none"} → ${d?.to ?? "done"}` } : { ok: false, text: r.error ?? "Failed" });
        if (r.ok) router.refresh();
        if (!r.ok) return resolve({ error: r.error ?? "Failed" });
        resolve(`Moved: ${d?.from ?? "none"} → ${d?.to ?? "done"}`);
      });
    });
  }

  return (
    <Wizard
      key={key}
      doneTitle="Class moved"
      doneHint="The learner's class is updated."
      renderDoneActions={() => <Button size="sm" onClick={() => { setToClassId(""); setReason(""); setKey((k) => k + 1); }}>Move another</Button>}
      steps={[
        {
          title: "Destination",
          hint: "Where is the learner going?",
          content: (
            <div className="grid gap-2">
              <select value={toClassId} onChange={(e) => setToClassId(e.target.value)} required className={inputCx}>
                <option value="">Move to class…</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select value={kind} onChange={(e) => setKind(e.target.value)} className={inputCx}>
                <option value="promotion">promotion</option>
                <option value="transfer">transfer</option>
                <option value="correction">correction</option>
              </select>
            </div>
          ),
          validate: () => {
            const id = Number(toClassId);
            if (!id) return "Pick a destination class.";
            if (id === currentClassId) return "Pick a different class.";
            return null;
          },
          answers: [{ label: "To class", value: classes.find((c) => String(c.id) === toClassId)?.name ?? toClassId }, { label: "Kind", value: kind }],
        },
        {
          title: "Reason",
          hint: "Required for promotions and transfers.",
          content: (
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required for promotions & transfers)" maxLength={200} className={inputCx} />
          ),
          answers: [{ label: "Reason", value: reason || "—" }],
        },
      ]}
      onConfirm={submit}
    />
  );
}
