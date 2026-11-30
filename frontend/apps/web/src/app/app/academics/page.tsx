import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { redirect } from "next/navigation";
import { requireSession, requireBootstrap } from "@/lib/api";
import { SerifHeader } from "@mandela/ui";

/**
 * Academics hub — admin/principal sees the whole academic engine:
 * curriculum, timetable, oversight, exams & cards.
 * Library lives under Operations and links from there.
 * Role gate: staff only; all staff roles that reach this area get the hub.
 */

const MODULES = [
  {
    href: "/app/academics/curriculum",
    title: "Curriculum Setup",
    desc: "Enable curriculum packs, place classes on the ladder, and see how forms adapt.",
    roles: ["admin", "principal"],
  },
  {
    href: "/app/academics/timetable",
    title: "Timetable",
    desc: "The Mon–Fri grid — subjects, teachers, rooms. Clashes refused by name.",
    roles: null, // all staff
  },
  {
    href: "/app/academics/attendance",
    title: "Attendance Oversight",
    desc: "School-wide today %, 7-day trend, chronic absentees, and per-class compare. Read-only — marking stays with teachers.",
    roles: ["admin", "principal"],
  },
  {
    href: "/app/academics/exams",
    title: "Exams & Report Cards",
    desc: "Capture coverage, the approval queue, and report cards rendered in each curriculum's own words.",
    roles: null,
    excludedRoles: ["counter", "driver"],
  },
];

export default async function AcademicsPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");

  const role = me.principal.role ?? "";
  const isLeader = ["admin", "principal"].includes(role);

  const visible = MODULES.filter(
    (m) => (!m.roles || m.roles.includes(role)) && !m.excludedRoles?.includes(role),
  );

  return (
    <div>
      <SerifHeader
        crumb={`${boot.school.name} / Academics`}
        title={<>Learning, overseen.</>}
        sub="Curriculum, timetable, attendance, and report cards — the whole academic engine."
      />
      {visible.length === 0 ? (
        <p className="mt-s7 text-[13px] text-muted">
          Your role does not have access to academic administration screens.
        </p>
      ) : (
        <div className="mt-s7 grid gap-s3h sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className="group flex flex-col gap-s2 rounded-card border border-border bg-surface p-s5 transition-colors hover:border-pine-300 hover:bg-paper-50"
            >
              <p className="text-[15px] font-semibold text-ink-950">{m.title}</p>
              <p className="text-[13px] leading-relaxed text-ink-600">{m.desc}</p>
              <p className="mt-auto inline-flex items-center gap-1.5 pt-s2 text-[13px] font-semibold text-pine-700">
                Open{" "}
                <ArrowRight
                  aria-hidden
                  size={14}
                  strokeWidth={2}
                  className="transition-transform group-hover:translate-x-0.5"
                />
              </p>
            </Link>
          ))}
        </div>
      )}

      {/* Only show the leadership note to non-leaders to explain gating */}
      {!isLeader && visible.length > 0 && (
        <p className="mt-s5 text-[12px] text-muted">
          Some academic screens are restricted to admin and principal roles.
        </p>
      )}
    </div>
  );
}
