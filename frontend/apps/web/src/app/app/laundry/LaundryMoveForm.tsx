"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, CardHead, Wizard } from "@mandela/ui";
import { FilteredLearnerSelect, type LearnerOption } from "@/components/FilteredLearnerSelect";
import { notifyToast } from "@/components/ToastHost";

const INPUT = "h-11 w-full rounded-sm border border-border bg-surface px-3 text-[13px] text-ink-950 outline-none focus:border-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12px] font-semibold text-ink-700">{label}</span>
      {children}
    </label>
  );
}

/** Laundry handover — a 3-step form: learner, garments, check. */
export function LaundryMoveForm({
  action,
  learners,
}: {
  action: (input: { learnerId: string; direction: "out" | "in"; items?: string | null; bagRef?: string | null }) => Promise<unknown>;
  learners: LearnerOption[];
}) {
  const router = useRouter();
  const [key, setKey] = useState(0);
  const [learnerId, setLearnerId] = useState("");
  const [direction, setDirection] = useState<"out" | "in">("out");
  const [items, setItems] = useState("");
  const [bagRef, setBagRef] = useState("");

  async function submit() {
    try {
      const res = (await action({
        learnerId: learnerId.trim(),
        direction,
        items: items.trim() || undefined,
        bagRef: bagRef.trim() || undefined,
      })) as { ok?: boolean; error?: string } | undefined;
      if (res && res.error) return { error: res.error };
      const name = learners.find((l) => l.id === learnerId)?.name ?? "Learner";
      const text = `${name}: garments ${direction === "out" ? "sent out to wash" : "returned clean"}${bagRef.trim() ? ` (${bagRef.trim()})` : ""}.`;
      notifyToast({ title: "Laundry recorded", body: text, tone: "ok" });
      setLearnerId(""); setItems(""); setBagRef("");
      setKey((k) => k + 1);
      router.refresh();
      return text;
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Failed to record laundry handover" };
    }
  }

  return (
    <Card>
      <CardHead title="Record garment handover" sub="Send garments out to wash or return clean items to the learner." />
      <Wizard
        key={key}
        doneTitle="Handover recorded"
        doneHint="The laundry custody list is updated."
        renderDoneActions={() => <Button size="sm" onClick={() => setKey((k) => k + 1)}>Record another</Button>}
        steps={[
          {
            title: "Learner & type",
            hint: "Choose the learner and whether clothes are going out or coming back.",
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
                      {d === "out" ? "Send out (wash)" : "Return in (clean)"}
                    </button>
                  ))}
                </div>
                <FilteredLearnerSelect learners={learners} value={learnerId} onChange={setLearnerId} placeholder="Choose learner" size="touch" />
              </div>
            ),
            validate: () => (!learnerId ? "Choose a learner." : null),
            answers: [
              { label: "Learner", value: learners.find((l) => l.id === learnerId)?.name ?? "—" },
              { label: "Type", value: direction === "out" ? "Send out (wash)" : "Return in (clean)" },
            ],
          },
          {
            title: "Garments",
            hint: "Add the bag tag and what is inside.",
            content: (
              <div className="grid gap-3">
                <Field label="Bag / tag ref"><input className={INPUT} value={bagRef} onChange={(e) => setBagRef(e.target.value)} placeholder="e.g. BAG-04" /></Field>
                <Field label="Garment description"><input className={INPUT} value={items} onChange={(e) => setItems(e.target.value)} placeholder="e.g. 2 shirts, 1 trouser, 2 socks" /></Field>
              </div>
            ),
            answers: [{ label: "Bag / tag", value: bagRef || "—" }, { label: "Garments", value: items || "—" }],
          },
        ]}
        onConfirm={submit}
      />
    </Card>
  );
}
