"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, CardHead, Meter, StatusPill } from "@mandela/ui";
import type { OnboardingState } from "@/lib/api";

/**
 * OnboardingWizard — Phase 4: a fresh school finishes setup without a manual.
 * A 5-step deep-link checklist on the admin Pulse (school profile → curriculum
 * pack → open term → fee structure → learners CSV import). Every step reuses an
 * existing screen — the wizard is the map, not new forms. Visible until 5/5;
 * after completion it flips to a dismissible "setup complete" card (dismiss is
 * per-admin via localStorage).
 */
const DISMISS_KEY = "mandela_onboarding_dismissed";

export function OnboardingWizard({ state }: { state: OnboardingState }) {
  const router = useRouter();
  const [dismissed, setDismissed] = useState(true); // SSR-safe: hidden until mounted
  useEffect(() => {
    setDismissed(window.localStorage.getItem(DISMISS_KEY) === "1");
  }, []);

  if (dismissed) return null;

  const done = state.steps_done >= 5;
  const steps = [
    {
      label: "School profile",
      hint: state.profile_done ? "Name, county and phone saved" : "Add the school name, county and phone",
      done: state.profile_done,
      href: "/app/settings",
    },
    {
      label: "Curriculum pack",
      hint: state.pack_code ? `Attached: ${state.pack_code}` : "Attach the CBC pack for your school",
      done: Boolean(state.pack_code),
      href: "/app/academics/curriculum",
    },
    {
      label: "Open term",
      hint: state.term_open ? "A term is running today" : "Set the term dates so billing can start",
      done: state.term_open,
      href: "/app/settings",
    },
    {
      label: "Fee structure",
      hint: state.structures > 0 ? `${state.structures} structure${state.structures === 1 ? "" : "s"} saved` : "Set class fees, then apply them",
      done: state.structures > 0,
      href: "/app/money/fees",
    },
    {
      label: "Learners on roll",
      hint: state.learners > 0 ? `${state.learners} active — import more any time` : "Import learners from a CSV in one go",
      done: state.learners > 0,
      href: "/app/people/learners",
    },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[15px] font-bold text-ink-950">
            {done ? "Setup complete" : "Finish setting up your school"}
          </p>
          <p className="mt-0.5 text-[12px] text-muted">
            {done ? "Every step is done — you can dismiss this card." : `${state.steps_done} of 5 steps done — pick up where you left off.`}
          </p>
        </div>
        <span className="text-[12px] font-semibold tabular-nums text-ink-950">{Math.round((state.steps_done / 5) * 100)}%</span>
      </div>
      <Meter value={(state.steps_done / 5) * 100} className="my-3" />
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s) => (
          <li key={s.label}>
            <Link
              href={s.href}
              className="flex h-full flex-col justify-between gap-2 rounded-[var(--radius-sm)] border border-border bg-paper-50 p-3 no-underline transition-colors hover:border-paper-400 hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
            >
              <span className="min-w-0">
                <span className="block text-[13px] font-bold text-ink-950">{s.label}</span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">{s.hint}</span>
              </span>
              <StatusPill tone={s.done ? "ok" : "warn"}>{s.done ? "Done" : "To do"}</StatusPill>
            </Link>
          </li>
        ))}
      </ol>
      {done ? (
        <div className="mt-s3 flex items-center justify-between border-t border-border pt-s3">
          <p className="text-[12px] text-muted">Dismissing keeps everything where it is — the screens never move.</p>
          <button
            type="button"
            onClick={() => {
              window.localStorage.setItem(DISMISS_KEY, "1");
              setDismissed(true);
              router.refresh();
            }}
            className="rounded-sm border border-border bg-surface px-s3 py-s1.5 text-[12.5px] font-semibold text-ink-900 hover:border-pine-300"
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </Card>
  );
}
