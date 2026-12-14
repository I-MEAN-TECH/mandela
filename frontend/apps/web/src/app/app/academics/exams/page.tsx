import { requireSession, requireBootstrap, getExamCoverage, getLearners, getClasses, getKemisReadiness, getExamEntries } from "@/lib/api";
import { SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { AppLiveBar } from "../../LiveBar";
import { ButtonLink } from "@/components/ButtonLink";
import { ExamsDesk, type PickerLearner, type Tab } from "./ExamsClient";
import type { EntriesBundle } from "./EntriesPanel";
import type { ExamEntriesData, KemisReadinessData } from "@/lib/api";

/**
 * Exams, Entries & Report Cards — one desk for the three jobs: watch capture
 * coverage, generate and approve report cards, and keep exam entries
 * (KEMIS identity + candidate numbers) ready. Teachers see their timetable
 * classes; leadership sees the school. Cards stay draft until approved.
 */
export default async function ExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (["counter", "driver"].includes(me.principal.role ?? "")) redirect("/app");

  const role = me.principal.role ?? "";
  const canApprove = ["admin", "principal"].includes(role);
  const canManageEntries = canApprove;

  const [cov, classes, learners, kemis, entries] = await Promise.all([
    getExamCoverage(),
    getClasses(),
    getLearners(5000),
    canManageEntries ? getKemisReadiness() : Promise.resolve(null),
    canManageEntries ? getExamEntries() : Promise.resolve(null),
  ]);
  if ("error" in cov) redirect("/app/academics");

  const isTeacher = role === "teacher";
  const scopedNames = new Set(cov.classes.map((c) => c.class_name));
  const streamByClass = new Map(classes.classes.map((c) => [c.name, c.stream ?? null]));
  const picker: PickerLearner[] = learners.learners
    .filter((l) => l.status === "active")
    .filter((l) => !isTeacher || (l.class !== null && scopedNames.has(l.class)))
    .map((l) => ({
      id: l.id,
      name: l.name,
      admissionNo: l.admission_no,
      cls: l.class,
      stream: l.stream ?? (l.class ? streamByClass.get(l.class) ?? null : null),
    }));

  const bundle: EntriesBundle | null = canManageEntries
    ? {
        kemis: kemis && !("error" in kemis) ? (kemis as KemisReadinessData) : null,
        entries: entries && !("error" in entries) ? (entries as ExamEntriesData) : null,
      }
    : null;

  const sp = await searchParams;
  const defaultTab: Tab =
    sp.tab === "cards" || sp.tab === "entries" || sp.tab === "coverage"
      ? (sp.tab === "entries" && !canManageEntries ? "coverage" : sp.tab)
      : "coverage";

  return (
    <div className="grid min-w-0 gap-3.5">
      <SerifHeader
        crumb={`${boot.school.name} / Academics`}
        title={<>Exams &amp; report cards.</>}
        sub={
          isTeacher
            ? "Your classes — capture the marks, draft the cards, and hand parents the document they came for. Leadership approves before a card leaves."
            : "Capture happens in class; here you watch coverage, approve the cards, and hand parents the document they came for — in each curriculum's own words."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/class" variant="secondary" size="sm">
              Capture marks
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <ExamsDesk
        coverage={cov}
        classes={classes.classes}
        learners={picker}
        entries={bundle}
        canApprove={canApprove}
        canManageEntries={canManageEntries}
        defaultTab={defaultTab}
      />
    </div>
  );
}
