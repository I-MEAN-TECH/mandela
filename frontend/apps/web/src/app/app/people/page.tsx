import Link from "next/link";
import { ArrowRight, BookUser, BriefcaseBusiness, ShieldCheck, Users } from "lucide-react";
import { redirect } from "next/navigation";
import {
  requireSession,
  requireBootstrap,
  getLearnersResult,
  getClassesResult,
  getStaffDirectoryResult,
  getKemisReadiness,
  getGuardians,
} from "@/lib/api";
import {
  Card,
  CardHead,
  EmptyState,
  KpiCard,
  SchoolhouseStackedChart,
  SerifHeader,
} from "@mandela/ui";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../LiveBar";
import { PeopleClassesCard } from "./PeopleClassesCard";
import { noun } from "@/lib/plural";

const MODULES = [
  { href: "/app/people/staff", label: "Staff Register", desc: "Contacts, TSC/ID, and active status." },
  { href: "/app/people/learners", label: "Learners", desc: "Search by admission number, class, or status." },
  { href: "/app/people/admissions", label: "Admissions", desc: "Family inquiries and enrollment progress." },
  { href: "/app/people/guardians", label: "Guardians", desc: "Family contacts and communication consent." },
  { href: "/app/people/exam-entries", label: "Exam Entries", desc: "KEMIS and identity readiness." },
  { href: "/app/people/hr", label: "HR & Leave", desc: "Leave requests and recorded days." },
  { href: "/app/people/conduct", label: "Conduct", desc: "Welfare records with role-based access." },
  { href: "/app/people/alumni", label: "Alumni", desc: "Graduated learners and mentor directory." },
];

export default async function PeoplePage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  const role = me.principal.role;
  const canManageStaff = role === "admin" || role === "principal";

  const [learners, classes, staff, kemis, guardians] = await Promise.all([
    getLearnersResult(),
    getClassesResult(),
    canManageStaff ? getStaffDirectoryResult() : Promise.resolve(null),
    canManageStaff ? getKemisReadiness() : Promise.resolve(null),
    canManageStaff ? getGuardians() : Promise.resolve(null),
  ]);

  const activeStaff = staff && !("error" in staff) ? staff.staff.filter((s) => s.active).length : null;
  const activeLearners = !("error" in learners) ? learners.learners.filter((l) => l.status === "active").length : null;
  const upiPct =
    kemis && !("error" in kemis) && kemis.learners.total > 0
      ? Math.round((kemis.learners.with_upi / kemis.learners.total) * 100)
      : null;
  const guardianTotal = guardians && !("error" in guardians) ? Number(guardians.stats.total) : null;
  const classRows = "error" in classes ? [] : classes.classes;

  const visibleModules = MODULES.filter((module) => {
    if (canManageStaff) return true;
    if (module.href === "/app/people/learners" || module.href === "/app/people/alumni") return true;
    if (role === "counter" && module.href === "/app/people/admissions") return true;
    if (role === "teacher" && module.href === "/app/people/conduct") return true;
    return false;
  });

  return (
    <div className="grid min-w-0 gap-3.5">
      <SerifHeader
        crumb="People"
        title="Everyone, in one place."
        sub="Learners, staff, guardians, and admissions organized for fast action."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/people/learners" variant="secondary" size="sm">
              Learners
            </ButtonLink>
            {canManageStaff ? (
              <ButtonLink href="/app/people/staff" variant="primary" size="sm">
                Staff register
              </ButtonLink>
            ) : null}
            <AppLiveBar />
          </div>
        }
      />

      <div className="grid min-w-0 grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)]">
        <div className="grid grid-cols-2 gap-3">
          <KpiCard
            hot
            label="Active learners"
            value={activeLearners ?? "—"}
            note="Currently enrolled"
            icon={<BookUser size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Active staff"
            value={activeStaff ?? "—"}
            note={canManageStaff ? "On the register" : "Leaders only"}
            icon={<BriefcaseBusiness size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="Guardians"
            value={guardianTotal ?? "—"}
            note={canManageStaff ? "Family contacts" : "Leaders only"}
            icon={<Users size={18} strokeWidth={1.9} />}
          />
          <KpiCard
            label="UPI ready"
            value={upiPct === null ? "—" : `${upiPct}%`}
            note="Exam identity"
            tone={upiPct !== null && upiPct >= 80 ? "ok" : "warn"}
            icon={<ShieldCheck size={18} strokeWidth={1.9} />}
          />
        </div>

        <Card className="min-w-0">
          <CardHead
            title="Enrollment by class"
            sub={"error" in classes ? "Class list unavailable" : `${classRows.length} ${noun(classRows.length, "class", "classes")}`}
          />
          {classRows.length > 0 ? (
            <SchoolhouseStackedChart
              title="Class roll"
              primaryLabel="Learners"
              secondaryLabel="Empty"
              items={classRows.slice(0, 8).map((c) => {
                const count = Number(c.learners);
                return { label: c.code || c.name, primary: count, secondary: 0 };
              })}
            />
          ) : (
            <EmptyState title="No classes yet" body="Add classes to start enrolling learners." />
          )}
        </Card>
      </div>

      <Card className="min-w-0">
        <CardHead title="Registers & workflows" sub="Jump straight to a people task" />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleModules.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className="group flex flex-col justify-between rounded-[var(--radius-sm)] border border-border bg-paper-50 p-3.5 transition-colors hover:border-paper-400 hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
            >
              <div>
                <p className="text-[14px] font-bold text-ink-950">{m.label}</p>
                <p className="mt-1 text-[12px] leading-snug text-muted">{m.desc}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-ink-950">
                Open <ArrowRight size={13} aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      </Card>

      <PeopleClassesCard classes={classRows} error={"error" in classes} />
    </div>
  );
}
