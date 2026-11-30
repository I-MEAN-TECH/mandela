import { requireSession, requireBootstrap, getClasses, getRoster, markAttendanceAction } from "@/lib/api";
import { Card, CardHead, EmptyState, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { MarkButtons } from "./MarkButtons";
import { AttendanceClassSelector } from "./AttendanceClassSelector";

/** Teacher attendance workbench. */
export default async function MarkPage({
  searchParams,
}: {
  searchParams?: Promise<{ classId?: string }>;
}) {
  const me = await requireSession();
  await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");

  const classes = await getClasses();
  const params = await searchParams;
  const requestedId = Number(params?.classId);
  const selected = classes.classes.find((item) => item.id === requestedId) ?? classes.classes[0];
  const roster = selected ? (await getRoster(selected.id)).roster : [];
  const today = new Intl.DateTimeFormat("en-KE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Nairobi",
  }).format(new Date());

  return (
    <div>
      <SerifHeader
        crumb={`Classroom / Attendance · ${today}`}
        title={<>Mark today&apos;s roll.</>}
        sub="Choose your class, then record each learner’s attendance. Unmarked learners stay unmarked until you choose a status."
      />

      <div className="mt-s7 grid gap-s4">
        {classes.classes.length === 0 ? (
          <Card>
            <EmptyState title="No classes yet" body="Ask the school office to add your class before taking attendance." />
          </Card>
        ) : selected ? (
          <>
            <Card>
              <CardHead title="Choose a class" sub="Your selection stays in the page address so you can return to the same roll." />
              <AttendanceClassSelector classes={classes.classes} selectedId={selected.id} />
            </Card>

            <Card>
              <CardHead
                title={`${selected.name} roll`}
                sub={`${roster.length} ${roster.length === 1 ? "learner" : "learners"} · today’s attendance`}
              />
              {roster.length === 0 ? (
                <EmptyState title="No learners in this class" body="Ask the school office to check the class roster. No attendance has been saved." />
              ) : (
                <MarkButtons key={selected.id} roster={roster} action={markAttendanceAction} />
              )}
            </Card>
          </>
        ) : null}
      </div>
    </div>
  );
}
