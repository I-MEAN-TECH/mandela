import { requireSession, requireBootstrap, getGuardians } from "@/lib/api";
import { ArrowRight, Users, MessageCircle, Link2, MessageSquareOff } from "lucide-react";
import { EmptyState, KpiCard, SerifHeader, CountUp } from "@mandela/ui";
import { Guardians } from "../Guardians";
import { redirect } from "next/navigation";
import Link from "next/link";

/**
 * People › Guardians & Parents — its own screen: the contact-book vitals,
 * then the full register with CSV import/export and the WhatsApp opt-in.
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

  return (
    <div>
      <SerifHeader
        crumb="People / Guardians & Parents"
        title={<>Every family, reachable.</>}
        sub="Maintain family contact details and recorded WhatsApp consent."
        actions={
          <Link href="/app/people" className="inline-flex h-11 items-center text-[12.5px] font-semibold underline decoration-paper-300 underline-offset-4 hover:decoration-primary">
            People overview
            <ArrowRight aria-hidden size={14} strokeWidth={2} className="inline align-[-2px]" />
          </Link>
        }
      />

      <div className="mt-s7 grid gap-s3h">
        <div className="grid grid-cols-2 gap-s3h xl:grid-cols-4">
          <KpiCard icon={<Users size={20} strokeWidth={1.75} aria-hidden />} value={data ? <CountUp value={total} /> : "—"} label="Guardians on file" note={data ? undefined : "register unavailable"} />
          <KpiCard
            icon={<MessageCircle size={20} strokeWidth={1.75} aria-hidden />}
            delta={data ? { text: total ? `${Math.round((wa / total) * 100)}% opted in` : "—", tone: "neutral" } : undefined}
            value={data ? <CountUp value={wa} /> : "—"}
            label="WhatsApp opt-in recorded"
            note={data ? "consent status, not delivery status" : "register unavailable"}
          />
          <KpiCard icon={<Link2 size={20} strokeWidth={1.75} aria-hidden />} value={data ? <CountUp value={withChildren} /> : "—"} label="Linked to children" note={data ? "via the family table" : "register unavailable"} />
          <KpiCard icon={<MessageSquareOff size={20} strokeWidth={1.75} aria-hidden />} value={data ? <CountUp value={Math.max(total - wa, 0)} /> : "—"} label="No WhatsApp opt-in" note={data ? "use an approved contact path" : "register unavailable"} />
        </div>

        {data ? (
          <Guardians initial={data} />
        ) : (
          <EmptyState title="Guardian register unavailable" body="We could not load contact records. Try again shortly; the counts above are not shown as zero." />
        )}
      </div>
    </div>
  );
}

