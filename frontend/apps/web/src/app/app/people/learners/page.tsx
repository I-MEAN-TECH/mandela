import { requireSession, requireBootstrap, getLearnersResult, getClassesResult, getGuardians } from "@/lib/api";
import { DoorOpen, GraduationCap, Mars, Venus } from "lucide-react";
import { Card, CardHead, EmptyState, KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { ButtonLink } from "@/components/ButtonLink";
import { AppLiveBar } from "../../LiveBar";
import { ImportClient } from "./ImportClient";
import { LearnerRoster } from "./LearnerActions";

/**
 * People › Learners — its own screen: roll call vitals, the roster, the
 * classes they sit in. Read path for all staff; RLS scopes rows by role.
 */
export default async function LearnersPage() {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");

  const [learners, classes, guardiansRes] = await Promise.all([
    getLearnersResult(),
    getClassesResult(),
    me.principal.role === "admin" || me.principal.role === "principal" ? getGuardians() : Promise.resolve(null),
  ]);
  if ("error" in learners) {
    return (
      <div className="pb-6">
        <SerifHeader
          crumb="People / Learners"
          title="Learners"
          sub="The learner register could not be loaded."
          actions={<AppLiveBar />}
        />
        <div className="mt-4">
          <EmptyState title="Learner register unavailable" body="We could not load learner records. Try again shortly." />
        </div>
      </div>
    );
  }

  const rows = learners.learners;
  const active = rows.filter((l) => l.status === "active");
  const classRows = "error" in classes ? [] : classes.classes;
  const existingGuardians =
    guardiansRes && !("error" in guardiansRes)
      ? guardiansRes.guardians.map((g) => ({ id: g.id, full_name: g.full_name, phone: g.phone }))
      : [];
  const canEdit = (me.principal.role === "admin" || me.principal.role === "principal") && !("error" in classes);
  const girls = active.filter((l) => l.gender === "F").length;
  const boys = active.filter((l) => l.gender === "M").length;
  const totalInClasses = classRows.reduce((s, c) => s + (Number(c.learners) || 0), 0);

  return (
    <div className="pb-6">
      <SerifHeader
        crumb="People / Learners"
        title={<>Every learner, on one roll.</>}
        sub="Admission numbers, classes, and status — the school's roll, live from the database."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/app/people" variant="secondary" size="sm">
              People overview
            </ButtonLink>
            <ButtonLink href="/app/people/admissions" variant="secondary" size="sm">
              Admissions
            </ButtonLink>
            <AppLiveBar />
          </div>
        }
      />

      <div className="mt-4 grid gap-3.5">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <KpiCard
            hot
            icon={<GraduationCap size={18} strokeWidth={1.9} />}
            value={active.length}
            label="On roll"
            note={`${rows.length - active.length} inactive`}
            tone="ok"
          />
          <KpiCard
            icon={<Venus size={18} strokeWidth={1.9} />}
            value={girls}
            label="Girls"
            note={active.length ? `${Math.round((girls / active.length) * 100)}% of active roll` : "No active learners"}
            tone="neutral"
          />
          <KpiCard
            icon={<Mars size={18} strokeWidth={1.9} />}
            value={boys}
            label="Boys"
            note={active.length ? `${Math.round((boys / active.length) * 100)}% of active roll` : "No active learners"}
            tone="neutral"
          />
          <KpiCard
            icon={<DoorOpen size={18} strokeWidth={1.9} />}
            value={"error" in classes ? "—" : classRows.length}
            label="Classes"
            note={"error" in classes ? "Class list unavailable" : `${totalInClasses} active learners`}
            tone={"error" in classes ? "warn" : "neutral"}
          />
        </div>

        {"error" in classes ? (
          <p className="rounded-[10px] border border-warn/30 bg-warn-bg p-3 text-[13px] text-warn" role="status">
            Class options are unavailable. Add and edit actions are paused until the list loads.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,0.75fr)]">
          <LearnerRoster rows={rows} classes={classRows} existingGuardians={existingGuardians} canEdit={canEdit} />

          <Card className="self-start">
            <CardHead
              title="Classes"
              sub={"error" in classes ? "Unavailable" : `${classRows.length} running`}
              action={
                <ButtonLink href="/app/academics" variant="ghost" size="sm">
                  Timetable
                </ButtonLink>
              }
            />
            {"error" in classes ? (
              <EmptyState title="Class list unavailable" body="Try again shortly. Learner records remain visible." />
            ) : classRows.length === 0 ? (
              <EmptyState title="No classes yet" body="Add classes to start enrolling learners." />
            ) : (
              <ul className="grid max-h-[420px] gap-2 overflow-y-auto pr-0.5">
                {classRows.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-[10px] border border-border bg-paper-50 px-3.5 py-2.5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-ink-950">{c.name}</span>
                      <span className="block font-mono text-[11px] text-muted">{c.code}</span>
                    </span>
                    <span className="numeral shrink-0 rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-semibold text-pine-700">
                      {c.learners}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <ImportClient />
      </div>
    </div>
  );
}
