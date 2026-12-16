import { requireSession, requireBootstrap, getAlumni, getLearners, markAlumniAction } from "@/lib/api";
import { CalendarDays, GraduationCap, Handshake } from "lucide-react";
import { Card, CardHead, EmptyState, KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { AlumniClient, AlumniRegisterCard } from "./AlumniClient";

/**
 * Alumni — graduated learners, final class, and mentor availability.
 */
export default async function AlumniPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");

  const [alumni, learners] = await Promise.all([getAlumni(), getLearners(5000)]);
  const rows = alumni && "alumni" in alumni ? alumni.alumni : [];
  const mentors = rows.filter((r) => r.mentor_available).length;
  const years = new Set(rows.map((r) => r.graduated_on.slice(0, 4))).size;
  const roster = learners.learners
    .filter((l) => l.status === "active")
    .map((l) => ({ id: l.id, name: `${l.name} · ${l.admission_no}`, class: l.class, stream: l.stream ?? null }));

  return (
    <div className="pb-6">
      <SerifHeader
        crumb={`${boot.school.name} / People / Alumni`}
        title={<>Those who went before.</>}
        sub="The alumni register — who graduated, who mentors, and who stays reachable."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/people" variant="secondary" size="sm">
              People overview
            </ButtonLink>
            <ButtonLink href="/app/people/learners" variant="secondary" size="sm">
              Learners
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <KpiCard
            hot
            icon={<GraduationCap size={18} strokeWidth={1.9} />}
            label="Alumni on register"
            value={rows.length}
            note="Marked graduated"
            tone="ok"
          />
          <KpiCard
            icon={<Handshake size={18} strokeWidth={1.9} />}
            label="Mentors available"
            value={mentors}
            note="Give talks, host visits"
            tone={mentors > 0 ? "ok" : "neutral"}
          />
          <KpiCard
            icon={<CalendarDays size={18} strokeWidth={1.9} />}
            label="Graduation years"
            value={years}
            note="Distinct cohorts"
            tone="neutral"
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.8fr)]">
          <AlumniRegisterCard rows={rows} canManage={me.principal.role === "admin" || me.principal.role === "principal"} />

          <Card className="self-start">
            <CardHead title="Mark a learner graduated" sub="Moves learner off the active roll to Alumni" />
            {roster.length === 0 ? (
              <EmptyState title="No learners to mark" body="Alumni arrive from the active roll." />
            ) : (
              <AlumniClient learners={roster} action={markAlumniAction} canManage={me.principal.role === "admin" || me.principal.role === "principal"} />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
