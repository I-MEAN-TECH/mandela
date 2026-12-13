"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, UserPlus } from "lucide-react";
import { Button, Card, CardHead } from "@mandela/ui";
import { notifyToast } from "@/components/ToastHost";
import type { ClassRow } from "@/lib/api";
import { AddLearnerDialog, type SimpleGuardian } from "../learners/AddLearnerDialog";

/**
 * One enrolment form for the whole school. This card opens the same 3-step
 * learner wizard used on People › Learners, so the office has a single
 * walk-in flow in the admissions funnel.
 */
export function AdmitLearnerCard({
  classes,
  existingGuardians = [],
}: {
  classes: ClassRow[];
  existingGuardians?: SimpleGuardian[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | null>(null);

  return (
    <Card className="self-start">
      <CardHead
        title="Admit a walk-in learner"
        sub="Walk-in enrolment — issues a one-time family link code and WhatsApp welcome."
        action={
          <Button
            type="button"
            size="sm"
            variant="primary"
            className="min-h-[36px] whitespace-nowrap sm:min-h-[32px]"
            onClick={() => setOpen(true)}
            disabled={classes.length === 0}
          >
            <UserPlus size={14} className="mr-1.5" />
            Open enrolment form
          </Button>
        }
      />

      <ol className="grid gap-2 text-[12.5px] text-ink-700">
        {[
          "Step 1 — Child details, admission number and class placement.",
          "Step 2 — Parents or guardians, plus the SOS emergency contact.",
          "Step 3 — Health and medical intake, then save and enrol.",
        ].map((line) => (
          <li key={line} className="rounded-[10px] border border-border bg-paper-50 px-3 py-2">
            {line}
          </li>
        ))}
      </ol>

      {classes.length === 0 ? (
        <p className="mt-3 text-[12.5px] text-muted">
          No classes are set up yet. Ask the admin to create classes before you enrol a walk-in learner.
        </p>
      ) : (
        <p className="mt-3 text-[12.5px] text-muted">
          The same form as People › Learners. The learner joins the roll, the guardians are saved, and the family
          link code appears on an office slip when you finish.
        </p>
      )}

      {lastSaved ? (
        <p className="mt-3 flex items-start gap-1.5 text-[12.5px] font-semibold text-ink-900" role="status">
          <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-pine-700" />
          {lastSaved}
        </p>
      ) : null}

      {open ? (
        <AddLearnerDialog
          classes={classes}
          existingGuardians={existingGuardians}
          onClose={() => setOpen(false)}
          onSaved={(text) => {
            notifyToast({ tone: "ok", title: "Learner enrolled", body: text });
            setLastSaved(text);
            setOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </Card>
  );
}
