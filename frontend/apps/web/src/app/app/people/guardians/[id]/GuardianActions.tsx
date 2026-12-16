"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Wizard } from "@mandela/ui";
import { FilteredLearnerSelect } from "@/components/FilteredLearnerSelect";
import { linkGuardianAction, setGuardianActiveAction, unlinkGuardianAction } from "@/lib/api";

const inputCx = "h-9 rounded-sm border border-paper-300 bg-surface px-2.5 text-[12.5px] text-ink-950";

/** Deactivate or reactivate the family contact. Leaders only; audited. */
export function GuardianStatusToggle({
  guardianId,
  name,
  active,
}: {
  guardianId: string;
  name: string;
  active: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  function toggle() {
    const next = !active;
    if (!next && !window.confirm(`Deactivate ${name}? They stay on the register and keep their children.`)) return;
    start(async () => {
      const r = await setGuardianActiveAction({ id: guardianId, active: next });
      setMsg(r.ok ? (next ? "Reactivated" : "Deactivated") : r.error ?? "Failed");
      if (r.ok) router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant={active ? "ghost" : "secondary"} disabled={pending} onClick={toggle}>
        {pending ? "Saving…" : active ? "Deactivate" : "Reactivate"}
      </Button>
      {msg ? <span className="text-[11.5px] text-ink-500">{msg}</span> : null}
    </div>
  );
}

/** Link one more child to this guardian. */
export function LinkChildForm({
  guardianId,
  learners,
}: {
  guardianId: string;
  learners: { id: string; name: string; class?: string | null }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [learnerId, setLearnerId] = useState("");
  const [relationship, setRelationship] = useState("");
  const [key, setKey] = useState(0);

  async function submit() {
    const rel = relationship.trim() || "guardian";
    if (!learnerId) return { error: "Pick a learner." };
    return new Promise<string | null | { error: string }>((resolve) => {
      start(async () => {
        const r = await linkGuardianAction({ learnerId, guardianId, relationship: rel });
        setMsg(r.ok ? "Child linked" : r.error ?? "Failed");
        if (r.ok) {
          setOpen(false);
          router.refresh();
        }
        if (!r.ok) return resolve({ error: r.error ?? "Failed" });
        resolve("Child linked.");
      });
    });
  }

  if (!open) {
    return (
      <div className="flex items-center gap-2">
        <Button variant="secondary" disabled={pending} onClick={() => setOpen(true)}>
          Link a child…
        </Button>
        {msg ? <span className="text-[11.5px] text-ink-500">{msg}</span> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Wizard
        key={key}
        doneTitle="Child linked"
        doneHint="The family link is recorded."
        renderDoneActions={() => <Button size="sm" onClick={() => { setLearnerId(""); setRelationship(""); setOpen(false); }}>Done</Button>}
        steps={[
          {
            title: "Learner",
            hint: "Which child?",
            content: (
              <div className="w-full">
                <FilteredLearnerSelect learners={learners} value={learnerId} onChange={setLearnerId} placeholder="Learner…" />
              </div>
            ),
            validate: () => (!learnerId ? "Pick a learner." : null),
            answers: [{ label: "Learner", value: learners.find((l) => l.id === learnerId)?.name ?? learnerId }],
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

/** Remove one child from this guardian. The learner record stays. */
export function UnlinkChildButton({
  guardianId,
  learnerId,
  learnerName,
}: {
  guardianId: string;
  learnerId: string;
  learnerName: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();

  function unlink() {
    if (!window.confirm(`Remove ${learnerName} from this guardian? The learner record stays.`)) return;
    start(async () => {
      const r = await unlinkGuardianAction({ learnerId, guardianId });
      if (r.ok) router.refresh();
    });
  }

  return (
    <Button variant="ghost" disabled={pending} onClick={unlink}>
      Unlink
    </Button>
  );
}
