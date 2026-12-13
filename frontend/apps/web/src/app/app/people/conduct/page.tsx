import { requireSession, requireBootstrap, getLearners } from "@/lib/api";
import { SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { PeopleSubNav } from "../PeopleSubNav";
import { ConductClient } from "./ConductClient";

/**
 * Conduct & Welfare — Discipline & Merits alongside confidential Counselling
 * (DPA-strict: admin/teachers see counts only unless they hold counselling access).
 */
export default async function ConductPage() {
  const me = await requireSession();
  if (!me) redirect("/login");
  if (me.principal.kind !== "staff") redirect("/app");
  if (!["admin", "principal", "teacher"].includes(me.principal.role ?? "")) redirect("/app");
  await requireBootstrap();

  const learners = await getLearners();
  const roster = learners.learners ?? [];

  return (
    <div className="pb-6">
      <SerifHeader
        crumb="People / Conduct & Welfare"
        title={<>Conduct &amp; Welfare.</>}
        sub="Merits, demerits, and parent alerts beside the confidential counselling register."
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
        <PeopleSubNav activeHref="/app/people/conduct" role={me.principal.role} />
        <ConductClient learners={roster.map((l) => ({ id: l.id, name: l.name, class: l.class }))} />
      </div>
    </div>
  );
}
