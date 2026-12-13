import { requireSession, requireBootstrap, getStaffDirectory, getHrOverview } from "@/lib/api";
import { CalendarClock, CalendarDays, CalendarOff, UsersRound } from "lucide-react";
import { EmptyState, KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { PeopleSubNav } from "../PeopleSubNav";
import { HrClient } from "./HrClient";

/**
 * HR & Leave — who is out today, what awaits a decision, days taken vs
 * entitlement per BOM policy. Every decision carries a mandatory reason.
 */
export default async function HrPage() {
  const me = await requireSession();
  if (!me) redirect("/login");
  if (me.principal.kind !== "staff") redirect("/app");
  if (!["admin", "principal"].includes(me.principal.role ?? "")) redirect("/app");
  await requireBootstrap();

  const [hr, staffRes] = await Promise.all([getHrOverview(), getStaffDirectory()]);
  const activeStaff = staffRes.staff ?? [];
  if ("error" in hr) {
    return (
      <div className="pb-6">
        <SerifHeader
          crumb="People / HR & Leave"
          title="HR & Leave"
          sub="Staff leave ledger and entitlements."
          actions={<AppLiveBar />}
        />
        <div className="mt-4">
          <EmptyState title="Leave ledger unavailable" body="Could not load the leave ledger — check that the API is running." />
        </div>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const outToday = hr.onLeaveToday.length;
  const pending = hr.pending.length;
  const activeCount = activeStaff.filter((s) => s.active).length;
  const annual = hr.balances.filter((b) => b.kind === "annual").reduce((a, b) => a + b.taken, 0);

  return (
    <div className="pb-6">
      <SerifHeader
        crumb="People / HR & Leave"
        title={<>HR &amp; Leave.</>}
        sub="Who is out today, what awaits a decision, and days taken against entitlement."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/people" variant="secondary" size="sm">
              People overview
            </ButtonLink>
            <ButtonLink href="/app/people/staff" variant="secondary" size="sm">
              Staff register
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <PeopleSubNav activeHref="/app/people/hr" role={me.principal.role} />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            icon={<CalendarOff size={18} strokeWidth={1.9} />}
            label="On leave today"
            value={outToday}
            note={`${today} · approved leave`}
            tone={outToday > 0 ? "warn" : "ok"}
          />
          <KpiCard
            hot={pending > 0}
            icon={<CalendarClock size={18} strokeWidth={1.9} />}
            label="Awaiting decision"
            value={pending}
            note={pending ? "Decision reason mandatory" : "Nothing waiting"}
            tone={pending > 0 ? "warn" : "ok"}
          />
          <KpiCard
            icon={<UsersRound size={18} strokeWidth={1.9} />}
            label="Active staff"
            value={activeCount}
            note="On the register"
            tone="neutral"
          />
          <KpiCard
            icon={<CalendarDays size={18} strokeWidth={1.9} />}
            label="Annual days taken"
            value={annual}
            note="All staff, this year"
            tone="neutral"
          />
        </div>

        <HrClient
          data={hr}
          staff={activeStaff.filter((s) => s.active).map((s) => ({ id: s.id, name: s.full_name, role: s.role }))}
          canDecide={me.principal.role === "admin" || me.principal.role === "principal"}
        />
      </div>
    </div>
  );
}
