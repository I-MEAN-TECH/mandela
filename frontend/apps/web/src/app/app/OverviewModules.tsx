import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardHead } from "@mandela/ui";
import { iconForTab, labelForRoleTab, tabToHref } from "./navModules";

const SHORTCUT_LIMIT = 6;

export function OverviewModules({ tabs, role }: { tabs: string[]; role: string }) {
  const modules = tabs
    .map((tab) => ({ tab, label: labelForRoleTab(tab, role) }))
    .filter(({ label }) => label !== "Overview" && label !== "Home")
    .slice(0, SHORTCUT_LIMIT);

  if (modules.length === 0) return null;

  const hasMore = tabs.filter((tab) => {
    const label = labelForRoleTab(tab, role);
    return label !== "Overview" && label !== "Home";
  }).length > modules.length;

  return (
    <Card>
      <CardHead title="Your modules" sub="Shortcuts to your school work." />
      <nav aria-label="Your modules" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {modules.map(({ tab, label }) => (
          <Link
            key={tab}
            href={tabToHref(tab)}
            className="group flex min-h-12 items-center gap-2 rounded-sm border border-border bg-surface px-3 py-2 text-ink-950 transition-colors hover:border-primary hover:bg-paper-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-paper-100 text-ink-700 group-hover:text-primary">
              {iconForTab(label)}
            </span>
            <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold">{label}</span>
            <ArrowRight aria-hidden size={13} className="shrink-0 text-muted" />
          </Link>
        ))}
      </nav>
      {hasMore ? <p className="mt-2 text-xs text-muted">Your other modules are available in the main navigation.</p> : null}
    </Card>
  );
}
