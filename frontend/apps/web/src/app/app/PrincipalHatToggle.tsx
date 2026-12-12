"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { togglePrincipalHatAction } from "@/lib/api";

/**
 * PrincipalHatToggle — §6.1: "If the admin holds the Principal hat, a
 * Principal view toggle surfaces the §6.2 sections inside this same Pulse —
 * one account, both worlds." Toggling writes staff_duty (duty_key 'principal')
 * via the API; router.refresh() re-renders the Pulse with/without the
 * PrincipalSections card.
 */
export function PrincipalHatToggle({ on }: { on: boolean }) {
  const router = useRouter();
  const [checked, setChecked] = useState(on);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  async function flip() {
    const next = !checked;
    setBusy(true);
    const r = await togglePrincipalHatAction(next);
    setBusy(false);
    if (r.ok) {
      setChecked(next);
      startTransition(() => router.refresh());
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-[var(--radius)] border border-border bg-surface px-4 py-3">
      <div>
        <p className="text-[13.5px] font-bold text-ink-950">Principal view</p>
        <p className="mt-0.5 text-[12px] text-muted">
          {checked
            ? "Principal sections are visible on Overview."
            : "Show Principal sections on Overview."}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label="Toggle Principal view"
        disabled={busy || pending}
        onClick={flip}
        className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2 ${
          checked ? "border-ink-950 bg-ink-950" : "border-border bg-paper-100"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full transition-transform ${
            checked ? "translate-x-[22px] bg-accent" : "translate-x-0.5 bg-surface border border-border"
          }`}
        />
      </button>
    </div>
  );
}
