import { requireSession, requireBootstrap, getKemisReadiness, getExamEntries } from "@/lib/api";
import { ClipboardCheck, FileText, IdCard, UsersRound } from "lucide-react";
import { EmptyState, KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { noun } from "@/lib/plural";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { PeopleSubNav } from "../PeopleSubNav";
import { ExamEntriesPanel } from "../ExamEntries";
import { CandidatesPanel } from "./CandidatesClient";

/**
 * People › Exam Entries — KEMIS readiness vitals, missing-field fix-lists
 * with kemis.go.ke CSV export, and per-curriculum candidate number register.
 */
export default async function ExamEntriesPage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  const role = me.principal.role;
  if (!(role === "admin" || role === "principal")) redirect("/app/people");

  const [kemis, candidates] = await Promise.all([getKemisReadiness(), getExamEntries()]);

  return (
    <div className="pb-6">
      <SerifHeader
        crumb="People / Exam Entries"
        title={<>Exam-ready, every learner.</>}
        sub="UPI, birth-certificate entry numbers, and candidate numbers — checked live against KEMIS rules."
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
        <PeopleSubNav activeHref="/app/people/exam-entries" role={role} />
        {!kemis || "error" in kemis ? (
          <EmptyState title="Readiness unavailable" body="Could not load KEMIS readiness. Try again shortly." />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <KpiCard
                hot
                icon={<ClipboardCheck size={18} strokeWidth={1.9} />}
                value={kemis.learners.with_upi}
                label="UPI assigned"
                note={
                  kemis.learners.total === 0
                    ? "No learners"
                    : `${Math.round((kemis.learners.with_upi / kemis.learners.total) * 100)}% of ${kemis.learners.total} ${noun(kemis.learners.total, "learner")}`
                }
                tone={kemis.learners.with_upi >= kemis.learners.total ? "ok" : "warn"}
              />
              <KpiCard
                icon={<FileText size={18} strokeWidth={1.9} />}
                value={kemis.learners.with_birth_cert}
                label="Birth cert entry no"
                note={
                  kemis.learners.total === 0
                    ? "No learners"
                    : `${Math.round((kemis.learners.with_birth_cert / kemis.learners.total) * 100)}% on file`
                }
                tone={kemis.learners.with_birth_cert >= kemis.learners.total ? "ok" : "warn"}
              />
              <KpiCard
                icon={<UsersRound size={18} strokeWidth={1.9} />}
                value={kemis.learners.with_guardian}
                label="Guardian on file"
                note={
                  kemis.learners.total === 0
                    ? "No learners"
                    : `${Math.round((kemis.learners.with_guardian / kemis.learners.total) * 100)}% linked`
                }
                tone={kemis.learners.with_guardian >= kemis.learners.total ? "ok" : "warn"}
              />
              <KpiCard
                icon={<IdCard size={18} strokeWidth={1.9} />}
                value={kemis.staff.with_national_id}
                label="Staff National ID"
                note={
                  kemis.staff.total === 0
                    ? "No staff"
                    : `${Math.round((kemis.staff.with_national_id / kemis.staff.total) * 100)}% of ${kemis.staff.total} staff`
                }
                tone={kemis.staff.with_national_id >= kemis.staff.total ? "ok" : "warn"}
              />
            </div>

            <ExamEntriesPanel data={kemis} />
            <CandidatesPanel
              data={!("error" in candidates) && candidates.ok ? candidates : { ok: true, rows: [], learners: [] }}
            />
          </>
        )}
      </div>
    </div>
  );
}
