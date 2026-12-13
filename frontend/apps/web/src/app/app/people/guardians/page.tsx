import { requireSession, requireBootstrap, getGuardians } from "@/lib/api";
import { Link2, MessageCircle, MessageSquareOff, Users } from "lucide-react";
import { EmptyState, KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { PeopleSubNav } from "../PeopleSubNav";
import { Guardians } from "../Guardians";

/**
 * People › Guardians & Parents — contact-book vitals, searchable/paginated
 * register with CSV import/export, WhatsApp opt-in status, and add/edit forms.
 */
export default async function GuardiansPage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  const role = me.principal.role;
  if (!(role === "admin" || role === "principal")) redirect("/app/people");

  const guardians = await getGuardians();
  const data = guardians && !("error" in guardians) ? guardians : null;
  const total = data ? Number(data.stats.total) : 0;
  const wa = data ? Number(data.stats.wa) : 0;
  const withChildren = data ? Number(data.stats.with_children) : 0;
  const noWa = Math.max(total - wa, 0);

  return (
    <div className="pb-6">
      <SerifHeader
        crumb="People / Guardians & Parents"
        title={<>Every family, reachable.</>}
        sub="Maintain family contact details, learner links, and recorded WhatsApp consent."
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
        <PeopleSubNav activeHref="/app/people/guardians" role={role} />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            hot
            icon={<Users size={18} strokeWidth={1.9} />}
            value={data ? total : "—"}
            label="Guardians on file"
            note={data ? "Family contact book" : "Register unavailable"}
            tone="ok"
          />
          <KpiCard
            icon={<MessageCircle size={18} strokeWidth={1.9} />}
            value={data ? wa : "—"}
            label="WhatsApp opted in"
            note={data ? (total ? `${Math.round((wa / total) * 100)}% opted in` : "0% opted in") : "Register unavailable"}
            tone={wa > 0 ? "ok" : "neutral"}
          />
          <KpiCard
            icon={<Link2 size={18} strokeWidth={1.9} />}
            value={data ? withChildren : "—"}
            label="Linked to children"
            note={data ? `${Math.max(total - withChildren, 0)} unlinked` : "Register unavailable"}
            tone="neutral"
          />
          <KpiCard
            icon={<MessageSquareOff size={18} strokeWidth={1.9} />}
            value={data ? noWa : "—"}
            label="No WhatsApp opt-in"
            note={data ? "Use SMS or phone call" : "Register unavailable"}
            tone={noWa > 0 ? "warn" : "neutral"}
          />
        </div>

        {data ? (
          <Guardians initial={data} />
        ) : (
          <EmptyState
            title="Guardian register unavailable"
            body="We could not load contact records. Try again shortly; the counts above are not shown as zero."
          />
        )}
      </div>
    </div>
  );
}
