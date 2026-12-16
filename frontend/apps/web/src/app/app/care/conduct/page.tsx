import { requireSession, requireBootstrap, getLearners } from "@/lib/api";
import { SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { ConductClient } from "./ConductClient";

export default async function ConductPage() {
  const me = await requireSession();
  if (!me) redirect("/login");
  if (me.principal.kind !== "staff") redirect("/app");
  if (!["admin", "principal", "teacher"].includes(me.principal.role ?? "")) redirect("/app");
  await requireBootstrap();

  const learners = await getLearners(5000);
  const roster = learners.learners ?? [];

  return (
    <div className="pb-6">
      <SerifHeader
        crumb="Care / Conduct & Welfare"
        title={<>Conduct &amp; Welfare.</>}
        sub="Record conduct and manage counselling work in separate tasks."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/people/learners" variant="secondary" size="sm">
              Learners
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />
      <div className="mt-4">
        <ConductClient
          learners={roster.map((l) => ({ id: l.id, name: l.name, class: l.class, stream: l.stream }))}
          canManage={me.principal.role === "admin" || me.principal.role === "principal"}
        />
      </div>
    </div>
  );
}
