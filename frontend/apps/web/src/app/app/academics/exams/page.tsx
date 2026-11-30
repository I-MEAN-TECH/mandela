import { requireSession, requireBootstrap, getExamCoverage, getLearners } from "@/lib/api";
import { KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ClipboardCheck, BookOpen, Clock } from "lucide-react";
import { TwinLinks } from "@/components/TwinLinks";
import { AppLiveBar } from "../../LiveBar";
import { ApprovalQueue, CardDesk, CoverageMeters, GenerateCard } from "./ExamsClient";

/**
 * Exams & Report Cards — coverage, approval queue, card generation.
 * Teachers capture; leadership approves; this screen shows the whole picture.
 * Counter and driver roles are redirected; all other staff may view coverage.
 */
export default async function ExamsPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (["counter", "driver"].includes(me.principal.role ?? "")) redirect("/app");

  const [cov, learners] = await Promise.all([getExamCoverage(), getLearners()]);
  if ("error" in cov) redirect("/app/academics");

  const isTeacher = me.principal.role === "teacher";
  const scopedNames = new Set(cov.classes.map((c) => c.class_name));
  const learnerList = learners.learners
    .filter((l) => l.status === "active")
    .filter((l) => !isTeacher || (l.class !== null && scopedNames.has(l.class)))
    .map((l) => ({ id: l.id, name: l.name, admissionNo: l.admission_no, cls: l.class }));

  return (
    <div>
      <SerifHeader
        crumb={`${boot.school.name} / Academics`}
        title={<>Exams &amp; report cards.</>}
        sub={
          isTeacher
            ? "Your classes — capture the marks, draft the cards, and hand parents the document they came for. Leadership approves before a card leaves."
            : "Capture happens in class; here you watch coverage, approve the cards, and hand parents the document they came for — in each curriculum's own words."
        }
        actions={<AppLiveBar />}
      />

      <div className="mt-s7 grid gap-s3h">
        <TwinLinks
          label="Exams"
          twins={[
            { href: "/app/academics/exams", label: "Coverage & cards" },
            { href: "/app/people/exam-entries", label: "KEMIS entries" },
          ]}
        />
        <div className="grid gap-s3h sm:grid-cols-2 xl:grid-cols-3">
          <KpiCard
            ink
            label="Capture coverage"
            value={`${cov.overallPct}%`}
            note="Learners with records this term"
            icon={<ClipboardCheck size={20} strokeWidth={1.8} />}
          />
          <KpiCard
            label="Classes"
            value={cov.classes.length}
            note="Per-class meters below"
            icon={<BookOpen size={20} strokeWidth={1.8} />}
          />
          <KpiCard
            label="Pending approvals"
            value={cov.pendingApprovals.length}
            note="Draft cards waiting"
            tone={cov.pendingApprovals.length > 0 ? "warn" : "neutral"}
            icon={<Clock size={20} strokeWidth={1.8} />}
          />
        </div>

        <div className="grid gap-s3h xl:grid-cols-[1fr_380px]">
          <div className="flex min-w-0 flex-col gap-s3h">
            <CoverageMeters classes={cov.classes} overall={cov.overallPct} />
            <ApprovalQueue
              pending={cov.pendingApprovals}
              canApprove={["admin", "principal"].includes(me.principal.role ?? "")}
            />
            <CardDesk cards={cov.recentCards ?? []} />
          </div>
          <GenerateCard learners={learnerList} />
        </div>
      </div>
    </div>
  );
}
