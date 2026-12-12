import { cn } from "../cn";

/**
 * Card — Schoolhouse UI surface: white, 20px radius, 1px border, no shadows.
 */
export function Card({ className, children, id }: { className?: string; children: React.ReactNode; id?: string }) {
  return (
    <section
      id={id}
      data-card=""
      className={cn(
        "rounded-[var(--radius)] border border-border bg-surface p-[18px]",
        className,
      )}
    >
      {children}
    </section>
  );
}

/**
 * CardHead — the reference's card header: Poppins 18px semibold title +
 * quiet sub, optional right action.
 */
export function CardHead({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <header className="mb-3.5 flex flex-wrap items-start justify-between gap-2.5">
      <div className="min-w-[180px] flex-1">
        <h2 className="font-display text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink-950">{title}</h2>
        {sub ? <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{sub}</p> : null}
      </div>
      {action ? <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </header>
  );
}

/** CardTitle — legacy API (uppercase micro title). Kept for older screens. */
export function CardTitle({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <header className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
      <h2 className="microlabel">{title}</h2>
      {action}
    </header>
  );
}

/**
 * Money — ALWAYS integer cents in, formatted once. Never floats in UI.
 * Mirrors backend schema: money is bigint cents serialized as string.
 */
export function Money({ cents, className }: { cents: number | bigint | string; className?: string }) {
  const raw = typeof cents === "string" ? Number(cents) : Number(cents);
  if (!Number.isFinite(raw) || !Number.isInteger(raw)) {
    throw new Error(`Money: expected integer cents, got ${String(cents)}`);
  }
  const value = raw / 100;
  const formatted = new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
  return <span className={cn("tabular-nums", className)}>{formatted}</span>;
}

export type StatusTone = "ok" | "warn" | "danger" | "neutral";

const dotTones: Record<StatusTone, string> = {
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-danger",
  neutral: "bg-ink-400",
};

/** StatusPill — Schoolhouse dot + plain words. Never a filled badge in tables. */
export function StatusPill({ tone, children }: { tone: StatusTone; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-950">
      <span aria-hidden className={cn("h-[7px] w-[7px] shrink-0 rounded-full", dotTones[tone])} />
      <span>{children}</span>
    </span>
  );
}

/** Microlabel — mono uppercase tracked label. */
export function Microlabel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("microlabel", className)}>{children}</p>;
}
