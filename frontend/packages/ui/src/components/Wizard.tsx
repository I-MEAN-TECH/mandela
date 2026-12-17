"use client";

import { useMemo, useRef, useState } from "react";

/**
 * Wizard — docs/SIMPLICITY.md Rule 3 made code.
 * A step-based form for anything with more than 3 inputs:
 *
 *   ① Who  →  ② How much  →  ③ Check answers  →  ✔ done
 *
 * Evidence base (NN/g, GOV.UK): one question per screen, Back is always
 * safe, a check-answers step before the write, Change links per answer,
 * and a success state that shows the artifact (receipt number) plus the
 * next action. Zero dependencies; works without JS motion on 3G phones.
 */

export interface WizardStep {
  /** Shown in the progress strip and the check-answers Change links. */
  title: string;
  /** One-line reassurance under the title (plain language, no jargon). */
  hint?: string;
  /** The step's content. Render your inputs; use useWizardStep() to go next. */
  content: React.ReactNode;
  /** Return an error message to keep the user here; null to advance. */
  validate?: () => string | null;
  /** Answers shown on the check-answers step (label → value). */
  answers?: { label: string; value: string }[];
}

export interface WizardProps {
  steps: WizardStep[];
  /** Called on the final Continue — return the success artifact. */
  onConfirm: () => Promise<string | null | { error: string }>;
  /** Headline of the done state. `receipt` shows in the big mono box. */
  doneTitle: string;
  doneHint?: string;
  /** Renders the next-action buttons on the done screen (start again, etc). */
  renderDoneActions?: (actions: { restart: () => void }) => React.ReactNode;
}

export function Wizard({ steps, onConfirm, doneTitle, doneHint, renderDoneActions }: WizardProps) {
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The check-answers screen comes AFTER every content step — a separate
  // index, not the last content step's slot (which used to swallow the final
  // step's content when a wizard had 3+ steps).
  const last = steps.length - 1;
  const isCheck = index > last;
  const step = steps[Math.min(index, last)]!;

  const focusHeading = () => {
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const restart = () => {
    setIndex(0);
    setError(null);
    setReceipt(null);
    setBusy(false);
    focusHeading();
  };

  if (receipt !== null) {
    return (
      <div className="rounded-[var(--radius-sm)] border border-ok/30 bg-ok-bg/40 p-4 text-center sm:p-5" role="status">
        <p className="text-2xl font-bold text-ok" aria-hidden>
          <DoneGlyph />
        </p>
        <h3 className="mt-1.5 text-[16px] font-bold text-ink-950">{doneTitle}</h3>
        <p className="mx-auto mt-1.5 max-w-sm break-words font-mono text-[14px] font-semibold tracking-wide text-ink-950 sm:text-[16px]">{receipt}</p>
        {doneHint ? <p className="mt-1.5 text-[12.5px] text-muted">{doneHint}</p> : null}
        {renderDoneActions ? <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{renderDoneActions({ restart })}</div> : null}
      </div>
    );
  }

  return (
    <div>
      {/* Progress strip — the user always knows where they are */}
      <ol className="flex flex-wrap items-center gap-2" aria-label={`Step ${Math.min(index + 1, steps.length + 1)} of ${steps.length + 1}`}>
        {steps.map((s, i) => (
          <li key={s.title} className="flex items-center gap-2">
            <span
              aria-current={i === index ? "step" : undefined}
              className={`flex h-7 items-center gap-1.5 rounded-pill px-3 text-[12px] font-semibold ${
                i === index
                  ? "bg-primary text-on-primary"
                  : i < index
                    ? "bg-ok/10 text-ok"
                    : "border border-border text-muted"
              }`}
            >
              <span
                aria-hidden
                className="grid h-[18px] w-[18px] place-items-center rounded-full bg-white/25 text-[11px] font-bold leading-none"
              >
                {i + 1}
              </span>{" "}
              {s.title}
            </span>
            {i < steps.length - 1 ? <span aria-hidden className="text-muted">›</span> : null}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span className={`flex h-7 items-center rounded-pill px-3 text-[12px] font-semibold ${isCheck ? "bg-primary text-on-primary" : "border border-border text-muted"}`}>
            Check
          </span>
        </li>
      </ol>

      <div className="mt-3">
        <h3 ref={headingRef} tabIndex={-1} className="text-[15px] font-bold text-ink-950 outline-none">
          {isCheck ? "Check everything is right" : step.title}
        </h3>
        {!isCheck && step.hint ? <p className="mt-0.5 text-[12.5px] text-muted">{step.hint}</p> : null}

        {error ? (
          <p role="alert" className="mt-2.5 rounded-[12px] border-l-4 border-danger bg-danger-bg px-3.5 py-2.5 text-[13px] font-semibold text-danger">
            {error}
          </p>
        ) : null}

        <div className="mt-3">{isCheck ? <CheckAnswers steps={steps} /> : step.content}</div>
      </div>

      <div className="mt-4 flex items-center gap-2.5">
        {index > 0 ? (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setIndex(index - 1);
              focusHeading();
            }}
              className="h-11 rounded-[12px] border border-border bg-paper-50 px-4 text-[13px] font-semibold text-ink-950 hover:bg-paper-100"
          >
            ‹ Back
          </button>
        ) : null}
        {!isCheck ? (
          <button
            type="button"
            onClick={() => {
              const err = step.validate?.() ?? null;
              if (err) {
                setError(err);
                return;
              }
              setError(null);
              setIndex(index + 1);
              focusHeading();
            }}
            className="h-11 rounded-[12px] bg-ink-950 px-5 text-[13px] font-semibold text-bg hover:opacity-90"
          >
            Continue
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setError(null);
              Promise.resolve()
                .then(onConfirm)
                .then((result) => {
                  if (result === null) setError("Could not save — check the details and try again");
                  else if (typeof result === "string") setReceipt(result);
                  else setError(result.error);
                })
                .catch(() => setError("Could not confirm the save. Check the record before trying again."))
                .finally(() => setBusy(false));
            }}
            className="h-11 rounded-[12px] bg-ink-950 px-5 text-[13px] font-semibold text-bg hover:opacity-90 disabled:opacity-60"
          >
            {busy ? "Saving…" : "Yes — save it"}
          </button>
        )}
      </div>
    </div>
  );
}

function CheckAnswers({ steps }: { steps: WizardStep[] }) {
  const rows = useMemo(() => steps.flatMap((s) => s.answers ?? []), [steps]);
  return (
    <dl className="overflow-hidden rounded-sm border border-border">
      {rows.map((r) => (
        <div key={r.label} className="flex items-baseline justify-between gap-4 border-b border-border px-4 py-3 last:border-b-0">
          <dt className="text-sm text-muted">{r.label}</dt>
          <dd className="text-sm font-semibold">{r.value}</dd>
        </div>
      ))}
      <div className="bg-paper-100 px-4 py-2.5 text-xs text-muted">
        Something wrong? Tap ‹ Back to change any line.
      </div>
    </dl>
  );
}


/** Dependency-free done glyph (ui package carries no icon deps). */
function DoneGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ display: "inline" }}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
