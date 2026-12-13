import {
  requireSession,
  requireBootstrap,
  getAdmissions,
  getAdmissionsAnalytics,
  getCurriculumSetup,
  getClassesResult,
  getGuardians,
} from "@/lib/api";
import { GraduationCap, PhoneCall, TrendingUp, UserPlus } from "lucide-react";
import { EmptyState, KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { FunnelBoard, NewInquiryForm } from "./AdmissionsClient";
import { AdmitLearnerCard } from "./AdmitLearnerCard";
import { AdmissionsCharts } from "./AdmissionsCharts";

/**
 * Admissions — the front desk funnel: inquiries, visits, assessments,
 * offers, and audited enrolment that mints admission numbers and auto-links siblings.
 */
export default async function AdmissionsPage() {
  const me = await requireSession();
  if (me.principal.kind !== "staff" || !["admin", "principal", "counter"].includes(me.principal.role ?? "")) {
    redirect("/app");
  }
  const boot = await requireBootstrap();
  const canEnrol = ["admin", "principal"].includes(me.principal.role ?? "");
  const [adm, cur, ana, classesRes, guardiansRes] = await Promise.all([
    getAdmissions(),
    getCurriculumSetup(),
    getAdmissionsAnalytics(),
    getClassesResult(),
    canEnrol ? getGuardians() : Promise.resolve(null),
  ]);
  if ("error" in adm) {
    return (
      <div className="pb-6">
        <SerifHeader
          crumb="People / Admissions"
          title="Admissions"
          sub="From first inquiry to enrolled learner."
          actions={<AppLiveBar />}
        />
        <div className="mt-4">
          <EmptyState title="Admissions unavailable" body={adm.error} />
        </div>
      </div>
    );
  }

  const open = adm.rows.filter((r) => r.stage !== "enrolled" && r.stage !== "lost");
  const enrolled = adm.rows.filter((r) => r.stage === "enrolled");
  const today = new Date().toISOString().slice(0, 10);
  const followups = adm.rows.filter(
    (r) => r.next_followup_on && r.stage !== "enrolled" && r.stage !== "lost" && r.next_followup_on <= today,
  );
  const classRows = "error" in classesRes ? [] : classesRes.classes;
  const classOptions = "error" in cur ? [] : cur.classes.map((c) => ({ id: c.id, name: c.name }));
  const existingGuardians =
    guardiansRes && !("error" in guardiansRes)
      ? guardiansRes.guardians.map((g) => ({ id: g.id, full_name: g.full_name, phone: g.phone }))
      : [];
  const packOptions = "error" in cur ? [] : cur.packs.filter((p) => p.enabled).map((p) => ({ code: p.code, name: p.name }));
  const conversion = "ok" in ana && ana.ok ? ana.conversion : 0;

  return (
    <div className="pb-6">
      <SerifHeader
        crumb={`${boot.school.name} / People / Admissions`}
        title={<>Admissions funnel.</>}
        sub="From first phone call to registered learner — one funnel, one audited enrolment."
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
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            hot
            icon={<UserPlus size={18} strokeWidth={1.9} />}
            label="Open inquiries"
            value={open.length}
            note="Families in the funnel"
            tone="neutral"
          />
          <KpiCard
            icon={<GraduationCap size={18} strokeWidth={1.9} />}
            label="Enrolled all-time"
            value={enrolled.length}
            note={`${adm.rows.length} total inquiries`}
            tone="ok"
          />
          <KpiCard
            hot
            icon={<TrendingUp size={18} strokeWidth={1.9} />}
            label="Inquiry to enrolment"
            value={`${conversion}%`}
            note="Conversion, all-time"
            tone={conversion >= 40 ? "ok" : "neutral"}
          />
          <KpiCard
            icon={<PhoneCall size={18} strokeWidth={1.9} />}
            label="Follow-ups due"
            value={followups.length}
            tone={followups.length > 0 ? "warn" : "ok"}
            note={followups.length > 0 ? "Call them today" : "All caught up"}
          />
        </div>

        {"ok" in ana && ana.ok ? <AdmissionsCharts data={ana} /> : null}

        <FunnelBoard rows={adm.rows} classes={classOptions} />

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
          {canEnrol ? <AdmitLearnerCard classes={classRows} existingGuardians={existingGuardians} /> : null}
          <NewInquiryForm packs={packOptions} />
        </div>
      </div>
    </div>
  );
}
