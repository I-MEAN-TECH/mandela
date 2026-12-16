import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowRight, BedDouble, HeartPulse, ShieldQuestion, Shirt, Stethoscope, Trophy } from "lucide-react";
import { Card, CardHead, SerifHeader } from "@mandela/ui";
import { requireSession, requireBootstrap } from "@/lib/api";
import { AppLiveBar } from "../LiveBar";

const MODULES: { href: string; title: string; desc: string; icon: ReactNode }[] = [
  { href: "/app/care/conduct", title: "Conduct & Welfare", desc: "Conduct records and confidential counselling.", icon: <HeartPulse size={17} aria-hidden /> },
  { href: "/app/operations/hostel", title: "Hostel & Mess", desc: "Dorms, rollcall, exeats, and dining.", icon: <BedDouble size={17} aria-hidden /> },
  { href: "/app/laundry", title: "Laundry", desc: "Laundry custody and garment handover.", icon: <Shirt size={17} aria-hidden /> },
  { href: "/app/operations/infirmary", title: "Infirmary & Security", desc: "Clinic visits, visitors, and gate passes.", icon: <Stethoscope size={17} aria-hidden /> },
  { href: "/app/operations/houses", title: "Houses & Co-curricular", desc: "Houses, points, and activities.", icon: <Trophy size={17} aria-hidden /> },
  { href: "/app/operations/consent", title: "Media Consent", desc: "Guardian consent for photos and media.", icon: <ShieldQuestion size={17} aria-hidden /> },
];

/** Care landing — one door to every learner welfare and boarding desk. */
export default async function CarePage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  const role = me.principal.role ?? "";
  if (!(boot.nav[role] ?? []).includes("Care")) redirect("/app");

  return (
    <div className="grid min-w-0 gap-3.5">
      <SerifHeader
        crumb="Care"
        title="Learner care, boarding and welfare."
        sub="Conduct, counselling, hostel, laundry, health, houses and consent in one place."
        actions={<AppLiveBar />}
      />
      <Card className="min-w-0">
        <CardHead title="Care desks" sub="Open the task you need" />
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className="group flex flex-col justify-between rounded-[var(--radius-sm)] border border-border bg-paper-50 p-3.5 transition-colors hover:border-paper-400 hover:bg-paper-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-2"
            >
              <div>
                <span className="grid h-9 w-9 place-items-center rounded-[12px] border border-border bg-surface text-ink-950">
                  {m.icon}
                </span>
                <p className="mt-2.5 text-[14px] font-bold text-ink-950">{m.title}</p>
                <p className="mt-1 text-[12px] leading-snug text-muted">{m.desc}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-ink-950">
                Open <ArrowRight size={13} aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
