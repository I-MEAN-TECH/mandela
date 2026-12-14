import { requireSession, requireBootstrap, getCurriculumSetup } from "@/lib/api";
import { KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { BookOpen, Layers, AlertCircle, Grid3X3 } from "lucide-react";
import { AppLiveBar } from "../../LiveBar";
import { PackToggles, ClassLadder, ResolverProbe } from "./CurriculumClient";

/**
 * Curriculum Setup — admin/principal only.
 * The school's curriculum pack switches; forms, words, and report cards follow.
 */
export default async function CurriculumSetupPage() {
  const me = await requireSession();
  if (me.principal.kind !== "staff" || !["admin", "principal"].includes(me.principal.role ?? "")) {
    redirect("/app");
  }
  const data = await getCurriculumSetup();
  if ("error" in data) {
    return (
      <>
        <SerifHeader title="Curriculum Setup" />
        <p className="mt-4 text-[13px] text-muted">{data.error}</p>
      </>
    );
  }
  const boot = await requireBootstrap();

  const enabled = data.packs.filter((p) => p.enabled).length;
  const attached = data.classes.filter((c) => c.level_code).length;
  const unattached = data.classes.length - attached;

  return (
    <>
      <SerifHeader
        crumb={`${boot.school.name} / Academics`}
        title="Curriculum Setup"
        sub="The school runs the packs you switch on — forms, words, and report cards follow."
        actions={<AppLiveBar />}
      />
      <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          ink
          label="Packs enabled"
          value={`${enabled} of ${data.packs.length}`}
          note={data.packs.find((p) => p.is_default)?.code.toUpperCase()}
          icon={<BookOpen size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Classes on a ladder"
          value={attached}
          tone="ok"
          icon={<Layers size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Not attached"
          value={unattached}
          tone={unattached > 0 ? "warn" : "neutral"}
          note={unattached > 0 ? "Need a curriculum level" : "All classes placed"}
          icon={<AlertCircle size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Areas in use"
          value={data.packs.reduce((n, p) => n + (p.enabled ? p.area_count : 0), 0)}
          note="across enabled packs"
          icon={<Grid3X3 size={20} strokeWidth={1.8} />}
        />
      </div>

      <div className="mt-3.5 grid gap-3.5">
        <PackToggles packs={data.packs} />
        <ClassLadder data={data} />
        {data.classes.length > 0 ? (
          <ResolverProbe classIds={data.classes.map((c) => ({ id: c.id, name: c.name }))} />
        ) : null}
      </div>
    </>
  );
}
