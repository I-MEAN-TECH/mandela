import { requireSession, requireBootstrap, getClasses, getLearners, getStaffDirectory, getAttendanceDay, getAttendanceRegister, getRoster } from "@/lib/api";
import { redirect } from "next/navigation";
import { MarkingClient } from "./MarkingClient";

function nairobiToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function shiftDay(day: string, days: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Classroom Marking — the write desk for attendance, now a submodule of
 * Academics. Teachers take the roll; leadership can backfill a past day and
 * audit every mark through the register. Attendance Oversight stays read-only.
 */
export default async function MarkingPage({
  searchParams,
}: {
  searchParams?: Promise<{ classId?: string; day?: string }>;
}) {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");

  const params = await searchParams;
  const today = nairobiToday();
  const requestedDay = params?.day ?? "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(requestedDay) && requestedDay <= today ? requestedDay : today;

  const [classesPayload, learnersPayload, staffPayload, stats, register] = await Promise.all([
    getClasses(),
    getLearners(5000),
    getStaffDirectory(),
    getAttendanceDay(day),
    getAttendanceRegister({ from: shiftDay(day, -13), to: day }),
  ]);

  const classes = classesPayload.classes;
  const requested = Number(params?.classId);
  const selected = classes.find((c) => c.id === requested) ?? classes[0];
  const roster = selected ? (await getRoster(selected.id, day)).roster : [];

  return (
    <MarkingClient
      schoolName={boot.school.name}
      day={day}
      today={today}
      canEditAnyDay={["admin", "principal", "bursar"].includes(me.principal.role ?? "")}
      classes={classes}
      learners={learnersPayload.learners}
      staff={staffPayload.staff.map((s) => ({
        id: s.id,
        name: s.full_name,
        role: s.role,
        department: s.department,
        classes: s.classes,
      }))}
      initialClassId={selected?.id ?? null}
      initialRoster={roster}
      stats={"error" in stats ? null : stats}
      register={"error" in register ? null : register}
    />
  );
}
