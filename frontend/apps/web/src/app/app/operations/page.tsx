import { requireSession, requireBootstrap } from "@/lib/api";
import { ArrowRight } from "lucide-react";
import { SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import Link from "next/link";

/**
 * Operations hub — pilot-critical doors first.
 * Non-pilot specialist modules are listed as coming-soon so the page is
 * honest about what is built and verified, not a feature catalogue.
 */

/** Doors that are built and verified for the pilot. */
const PILOT_DOORS = [
  {
    href: "/app/operations/library",
    title: "Library",
    desc: "Issue and return in two taps. Overdue chase list. Fines become levies — no desk cash.",
  },
  {
    href: "/app/operations/consent",
    title: "Media consent",
    desc: "One row per guardian and learner — record the decision once, see it everywhere.",
  },
  {
    href: "/app/operations/vault",
    title: "Document vault",
    desc: "Issue official letters, templates, and certificates. Each issue is audited.",
  },
];

/** Specialist doors — built but not verified for the pilot scope. */
const SPECIALIST_DOORS = [
  { title: "Sections & Patrons", desc: "Lab, sports, drama, mess — the sections engine." },
  { title: "Events & Calendar", desc: "Fixtures, term calendar, guardian announcements." },
  { title: "Duty Rosters", desc: "Recurring assigned tasks by section and term." },
  { title: "Facilities & Repairs", desc: "Report and track the repair-vs-replace queue." },
  { title: "Transport", desc: "Routes, buses, trip logs, driver dashboard." },
  { title: "Asset Archive", desc: "Accession register — books, equipment, furniture." },
];

export default async function OperationsPage() {
  const me = await requireSession();
  if (!me) redirect("/login");
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");

  return (
    <div className="flex flex-col gap-s6">
      <SerifHeader
        crumb={`${boot.school.name} / Operations`}
        title="The school beyond the classroom."
        sub="Library, consent, documents — and the specialist modules the school runs in term."
      />

      {/* Pilot-ready modules */}
      <div className="grid gap-s3h sm:grid-cols-2 xl:grid-cols-3">
        {PILOT_DOORS.map((d) => (
          <Link
            key={d.href}
            href={d.href}
            className="group flex flex-col gap-s2 rounded-card border border-border bg-surface p-s5 transition-colors hover:border-pine-300 hover:bg-paper-50"
          >
            <span className="text-[15px] font-semibold text-ink-950">{d.title}</span>
            <span className="text-[13px] leading-relaxed text-ink-600">{d.desc}</span>
            <span className="mt-auto inline-flex items-center gap-1.5 pt-s2 text-[13px] font-semibold text-pine-700">
              Open{" "}
              <ArrowRight
                aria-hidden
                size={14}
                strokeWidth={2}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </span>
          </Link>
        ))}
      </div>

      {/* Specialist modules — visible but clearly not yet active */}
      <section aria-label="Specialist modules">
        <p className="mb-s3 text-[12px] font-semibold uppercase tracking-wide text-muted">
          Specialist modules — not yet active for this pilot
        </p>
        <div className="grid gap-s2 sm:grid-cols-2 xl:grid-cols-3">
          {SPECIALIST_DOORS.map((d) => (
            <div
              key={d.title}
              className="flex flex-col gap-1.5 rounded-card border border-border bg-paper-50 p-s4 opacity-60"
              aria-disabled="true"
            >
              <span className="text-[14px] font-semibold text-ink-700">{d.title}</span>
              <span className="text-[12.5px] leading-relaxed text-muted">{d.desc}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
