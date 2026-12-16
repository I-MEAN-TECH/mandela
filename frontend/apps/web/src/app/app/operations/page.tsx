import Link from "next/link";
import { ArrowRight, Archive, BookMarked, CalendarDays, FileCheck2, Flag, ShieldAlert, Truck, Wrench } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { redirect } from "next/navigation";
import { requireSession, requireBootstrap, getAdminPulse } from "@/lib/api";
import { Card, CardHead, KpiCard, SchoolhouseStackedChart, SerifHeader } from "@mandela/ui";

const MODULES: {
  href: string;
  title: string;
  desc: string;
  roles: string[] | null;
  icon: LucideIcon;
  action: string;
}[] = [
  {
    href: "/app/operations/sections",
    title: "Sections & patrons",
    desc: "Run library sections, shelves, and borrower activity.",
    roles: null,
    icon: BookMarked,
    action: "Open sections desk",
  },
  {
    href: "/app/operations/events",
    title: "Events & calendar",
    desc: "Keep school events, dates, and shared commitments visible.",
    roles: null,
    icon: CalendarDays,
    action: "Open calendar",
  },
  {
    href: "/app/operations/rosters",
    title: "Duty rosters",
    desc: "Assign coverage and turn today’s duties into staff tasks.",
    roles: null,
    icon: Flag,
    action: "Open rosters",
  },
  {
    href: "/app/operations/facilities",
    title: "Facilities & repairs",
    desc: "Track rooms, faults, owners, and work that needs closing.",
    roles: null,
    icon: Wrench,
    action: "Open repairs",
  },
  {
    href: "/app/operations/transport",
    title: "Transport",
    desc: "Keep routes, manifests, and daily movement records together.",
    roles: null,
    icon: Truck,
    action: "Open transport",
  },
  {
    href: "/app/operations/archive",
    title: "Asset archive",
    desc: "Find the official records and assets the office relies on.",
    roles: null,
    icon: Archive,
    action: "Open archive",
  },
];

export default async function OperationsPage() {
  const me = await requireSession();
  if (!me) redirect("/login");
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  const role = me.principal.role ?? "";
  if (!(boot.nav[role] ?? []).includes("Operations") && !(boot.nav[role] ?? []).some((t) => ["Transport", "Facilities", "Store", "Library", "Sections", "Houses", "Events"].includes(t))) redirect("/app");
  const isLeader = ["admin", "principal"].includes(role);
  const visible = MODULES.filter((module) => !module.roles || module.roles.includes(role));
  const pulse = isLeader ? await getAdminPulse() : null;
  const p = pulse && !("error" in pulse) ? pulse : null;

  return (
    <div className="grid min-w-0 gap-3.5">
      <SerifHeader
        crumb="Operations"
        title="The school beyond the classroom."
        sub="A practical desk for the people, places, dates, and resources that keep school moving."
      />

      {p ? (
        <div className="grid min-w-0 grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)]">
          <div className="grid grid-cols-2 gap-3">
            <KpiCard
              hot
              label="Sections enabled"
              value={p.sections.sections_enabled}
              note="Active modules"
              icon={<Wrench size={18} strokeWidth={1.9} />}
            />
            <KpiCard
              label="Events (7d)"
              value={p.sections.events_week}
              note="Logged this week"
              icon={<BookMarked size={18} strokeWidth={1.9} />}
            />
            <KpiCard
              label="Kit low"
              value={p.sections.kit_low}
              note="Items needing restock"
              tone={p.sections.kit_low > 0 ? "warn" : "ok"}
              icon={<ShieldAlert size={18} strokeWidth={1.9} />}
            />
            <KpiCard
              label="Approvals"
              value={p.approvals.pending}
              note="Waiting review"
              tone={p.approvals.pending > 0 ? "warn" : "ok"}
              icon={<FileCheck2 size={18} strokeWidth={1.9} />}
            />
          </div>
          <Card className="min-w-0">
            <CardHead title="Operations snapshot" sub="Active vs pending items this week" />
            <SchoolhouseStackedChart
              title="Weekly status"
              primaryLabel="Active / clear"
              secondaryLabel="Needs action"
              items={[
                { label: "Sections", primary: p.sections.sections_enabled, secondary: p.sections.kit_low },
                { label: "Events", primary: p.sections.events_week, secondary: 0 },
                { label: "Approvals", primary: Math.max(0, 10 - Math.min(10, p.approvals.pending)), secondary: Math.min(10, p.approvals.pending) },
              ]}
            />
          </Card>
        </div>
      ) : null}

      <Card className="min-w-0">
        <CardHead title="Operations desks" sub="Start with the task you own today" />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((d) => {
            const Icon = d.icon;
            return (
              <Link
                key={d.href}
                href={d.href}
                className="group flex flex-col justify-between rounded-[var(--radius-sm)] border border-border bg-paper-50 p-3.5 transition-colors hover:border-paper-400 hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
              >
                <div>
                  <span className="grid h-9 w-9 place-items-center rounded-[12px] border border-border bg-surface text-ink-950">
                    <Icon size={17} strokeWidth={1.8} aria-hidden />
                  </span>
                  <p className="mt-2.5 text-[14px] font-bold text-ink-950">{d.title}</p>
                  <p className="mt-1 text-[12px] leading-snug text-muted">{d.desc}</p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-ink-950">
                  {d.action} <ArrowRight size={13} aria-hidden />
                </span>
              </Link>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
