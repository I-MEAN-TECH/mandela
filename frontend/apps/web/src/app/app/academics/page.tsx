import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, CheckCheck, ClipboardPen, GraduationCap, LibraryBig } from "lucide-react";
import { redirect } from "next/navigation";
import { requireSession, requireBootstrap, getAdminPulse, getClassesResult } from "@/lib/api";
import { Card, CardHead, KpiCard, SchoolhouseStackedChart, SerifHeader } from "@mandela/ui";

const MODULES = [
  {
    href: "/app/academics/curriculum",
    title: "Curriculum Setup",
    desc: "Curriculum packs and class ladder placement.",
    roles: ["admin", "principal"],
    icon: BookOpen,
  },
  {
    href: "/app/academics/timetable",
    title: "Timetable",
    desc: "Mon–Fri grid with clash detection.",
    roles: null,
    icon: CalendarDays,
  },
  {
    href: "/app/academics/marking",
    title: "Classroom Marking",
    desc: "Take the roll, backfill a day, and audit who marked it.",
    roles: null,
    excludedRoles: ["counter", "driver"],
    icon: ClipboardPen,
  },
  {
    href: "/app/academics/attendance",
    title: "Attendance Oversight",
    desc: "Today %, 7-day trend, and chronic absentees.",
    roles: ["admin", "principal"],
    icon: CheckCheck,
  },
  {
    href: "/app/academics/exams",
    title: "Exams & Report Cards",
    desc: "Capture coverage, approvals, and report cards.",
    roles: null,
    excludedRoles: ["counter", "driver"],
    icon: GraduationCap,
  },
  {
    href: "/app/operations/library",
    title: "Library",
    desc: "Issue, return, overdue lists, and the catalogue.",
    roles: null,
    excludedRoles: ["counter", "driver"],
    icon: LibraryBig,
  },
];

export default async function AcademicsPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");

  const role = me.principal.role ?? "";
  if (!(boot.nav[role] ?? []).includes("Academics")) redirect("/app");
  const isLeader = ["admin", "principal"].includes(role);
  const visible = MODULES.filter(
    (m) => (!m.roles || m.roles.includes(role)) && !m.excludedRoles?.includes(role),
  );

  const [classes, pulse] = await Promise.all([
    getClassesResult(),
    isLeader ? getAdminPulse() : Promise.resolve(null),
  ]);
  const classRows = "error" in classes ? [] : classes.classes;
  const p = pulse && !("error" in pulse) ? pulse : null;
  const expected = p?.attendance_today.expected ?? 0;
  const marked = p?.attendance_today.marked ?? 0;
  const present = p?.attendance_today.present ?? 0;
  const rate = expected > 0 ? Math.round((marked / expected) * 100) : null;

  return (
    <div className="grid min-w-0 gap-3.5">
      <SerifHeader
        crumb="Academics"
        title="Learning, overseen."
        sub="Curriculum, timetable, attendance, and report cards in one compact workspace."
      />

      {p ? (
        <div className="grid min-w-0 grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)]">
          <div className="grid grid-cols-2 gap-3">
            <KpiCard
              hot
              label="Attendance today"
              value={rate === null ? "—" : `${rate}%`}
              note={expected > 0 ? `${marked} of ${expected} marked` : "No active rosters"}
              icon={<CheckCheck size={18} strokeWidth={1.9} />}
            />
            <KpiCard
              label="Classes"
              value={classRows.length}
              note="Active streams"
              icon={<BookOpen size={18} strokeWidth={1.9} />}
            />
            <KpiCard
              label="Active learners"
              value={p.learners_active}
              note="On roll"
              icon={<GraduationCap size={18} strokeWidth={1.9} />}
            />
            <KpiCard
              label="Active staff"
              value={p.staff_active}
              note={`of ${p.staff_total} total`}
              icon={<CalendarDays size={18} strokeWidth={1.9} />}
            />
          </div>

          <Card className="min-w-0">
            <CardHead title="Attendance snapshot" sub="Present vs remaining rosters today" />
            <SchoolhouseStackedChart
              title="Today's roll"
              primaryLabel="Present"
              secondaryLabel="Unmarked / other"
              items={[
                { label: "Present", primary: present, secondary: Math.max(0, expected - present) },
                { label: "Marked", primary: marked, secondary: Math.max(0, expected - marked) },
                { label: "Staff", primary: p.staff_active, secondary: Math.max(0, p.staff_total - p.staff_active) },
              ]}
            />
          </Card>
        </div>
      ) : null}

      <Card className="min-w-0">
        <CardHead title="Academic tools" sub="Open the screen you need" />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {visible.map((m) => {
            const Icon = m.icon;
            return (
              <Link
                key={m.href}
                href={m.href}
                className="group flex flex-col justify-between rounded-[var(--radius-sm)] border border-border bg-paper-50 p-3.5 transition-colors hover:border-paper-400 hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
              >
                <div>
                  <span className="grid h-9 w-9 place-items-center rounded-[12px] bg-surface text-ink-950 border border-border">
                    <Icon size={17} strokeWidth={1.8} aria-hidden />
                  </span>
                  <p className="mt-2.5 text-[14px] font-bold text-ink-950">{m.title}</p>
                  <p className="mt-1 text-[12px] leading-snug text-muted">{m.desc}</p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-ink-950">
                  Open <ArrowRight size={13} aria-hidden />
                </span>
              </Link>
            );
          })}
        </div>
      </Card>

      {!isLeader && visible.length > 0 && (
        <p className="text-[12px] text-muted">
          Some academic screens are restricted to admin and principal roles.
        </p>
      )}
    </div>
  );
}
