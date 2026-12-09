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
        {crumb ? <p className="microlabel mb-s1">{crumb}</p> : null}
        <h2 className="display text-display text-ink-950">{title}</h2>
        {sub ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{sub}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-s2.5">{actions}</div> : null}
    </div>
  );
}

/** PageCrumb — standalone mono eyebrow for surfaces without a serif title. */
export function PageCrumb({ children }: { children: React.ReactNode }) {
  return <p className="microlabel">{children}</p>;
}
