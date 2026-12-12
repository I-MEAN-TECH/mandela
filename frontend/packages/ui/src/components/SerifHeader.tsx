import { cn } from "../cn";

/**
 * PageHeader (kept name SerifHeader for callers) — the reference's page
 * opening: Poppins display headline with pine `<em>` emphasis, quiet sub,
 * optional right-side actions.
 */
export function SerifHeader({
  crumb,
  title,
  sub,
  actions,
  className,
}: {
  crumb?: string;
  title: React.ReactNode; // wrap emphasis words in <em>
  sub?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-s4", className)}>
      <div className="min-w-0">
        {crumb ? <p className="mb-1 text-[12.5px] font-medium text-muted">{crumb}</p> : null}
        <h2 className="font-display text-[24px] font-bold leading-tight tracking-[-0.02em] text-ink-950 md:text-[32px]">{title}</h2>
        {sub ? <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-muted">{sub}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-s2.5">{actions}</div> : null}
    </div>
  );
}

/** PageCrumb — standalone mono eyebrow for surfaces without a serif title. */
export function PageCrumb({ children }: { children: React.ReactNode }) {
  return <p className="microlabel">{children}</p>;
}
