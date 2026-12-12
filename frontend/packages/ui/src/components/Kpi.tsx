import { cn } from "../cn";

/**
 * KpiCard — one shared hierarchy across every dashboard:
 * metric at the upper-left, icon at the upper-right, then label and support
 * detail below. A quiet fallback glyph keeps legacy KPI call sites balanced.
 *
 * `ink` renders the deep-green anchor card (one per screen). Numbers
 * shrink fluidly (text-num) so "Ksh 1,000,000" never spills its card.
 */
export function KpiCard({
  label,
  value,
  note,
  tone,
  ink,
  hot,
  meter,
  delta,
  icon,
  action,
  className,
  children,
}: {
  label: string;
  value: React.ReactNode;
  note?: string;
  tone?: "ok" | "danger" | "warn" | "neutral";
  ink?: boolean;
  /** Schoolhouse UI: the ONE marigold gradient stat tile per screen. */
  hot?: boolean;
  meter?: { value: number; ok?: boolean }; // 0..100
  delta?: { text: string; tone: "ok" | "warn" | "danger" | "neutral" };
  /** Icon rendered in the card's upper-right metric well. */
  icon?: React.ReactNode;
  /** Reference layout: quiet top-right action (⋯ menu slot). */
  action?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  const toneText =
    hot ? "text-ink-950" : tone === "ok" ? "text-ok" : tone === "danger" ? "text-danger" : tone === "warn" ? "text-warn" : undefined;

  return (
    <section
      data-kpi=""
      className={cn(
        "flex min-w-0 flex-col rounded-[var(--radius)] border p-3.5 sm:p-4",
        hot
          ? "schoolhouse-hot border-0 text-ink-950"
          : ink
            ? "border-brand-deep bg-brand-deep text-brand-deep-contrast"
            : "border-border bg-paper-50",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2 sm:gap-s3">
        <div className="min-w-0">
          <p className={cn("text-[12px] font-medium sm:text-[13px]", hot ? "text-ink-950/75" : ink ? "text-white/75" : "text-muted")}>{label}</p>
          <p className={cn("numeral mt-1 min-w-0 text-[clamp(1.375rem,1.1rem+1.1vw,1.875rem)] font-bold tracking-[-0.02em]", toneText ?? (ink ? "text-brand-deep-contrast" : "text-ink-950"))}>
            {value}
          </p>
        </div>
        <div className="flex shrink-0 items-start gap-1.5 sm:gap-2">
          {action ? <div className={cn("text-ink-400", ink && "text-white/60")}>{action}</div> : null}
          {icon ? (
            <span
              aria-hidden
              className={cn(
                "grid h-7 w-7 place-items-center rounded-[9px] sm:h-10 sm:w-10 sm:rounded-[var(--radius-sm)] [&>svg]:h-3.5 [&>svg]:w-3.5 sm:[&>svg]:h-[18px] sm:[&>svg]:w-[18px]",
                hot ? "bg-white/45 text-ink-950" : ink ? "bg-white/10 text-accent" : "border border-border bg-surface text-ink-950",
              )}
            >
              {icon}
            </span>
          ) : null}
        </div>
      </div>
      {note ? <p className={cn("mt-1.5 text-[12px] leading-snug", hot ? "text-ink-950/80" : ink ? "text-white/70" : "text-muted")}>{note}</p> : null}
      {meter ? (
        <div className={cn("mt-auto pt-s3", meter.value >= 0 && "w-full")}>
          <Meter value={meter.value} ok={meter.ok} onInk={ink} />
        </div>
      ) : null}
      {delta ? (
        <div className="mt-s3">
          <Delta tone={delta.tone}>{delta.text}</Delta>
        </div>
      ) : null}
      {children ? <div className="mt-s3">{children}</div> : null}
    </section>
  );
}

function MetricGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 19V11M12 19V5M19 19v-7" strokeLinecap="round" />
    </svg>
  );
}

/** Meter — Schoolhouse 12px pill: hatched track + solid marigold fill. */
export function Meter({ value, ok, onInk, className }: { value: number; ok?: boolean; onInk?: boolean; className?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-3 w-full overflow-hidden rounded-pill", onInk ? "bg-white/15" : "schoolhouse-hatch", className)}
    >
      <div
        className={cn("h-full rounded-pill", ok === false ? "bg-danger" : "bg-accent")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

const deltaTones: Record<"ok" | "warn" | "danger" | "neutral", string> = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-paper-100 text-muted",
};

/** Delta — the reference's small change-pill under a KPI. */
export function Delta({ tone = "neutral", children }: { tone?: "ok" | "warn" | "danger" | "neutral"; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-xs font-semibold", deltaTones[tone])}>{children}</span>;
}
