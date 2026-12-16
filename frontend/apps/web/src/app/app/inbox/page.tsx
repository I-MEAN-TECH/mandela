import { requireSession, requireBootstrap, getApprovals, getTasks, getStaffDirectory } from "@/lib/api";
import { CheckCircle2, Clock3, ClipboardList } from "lucide-react";
import { EmptyState, KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { AppLiveBar } from "../LiveBar";
import { RequestForm, ApprovalsBoard, TasksBoard } from "./InboxClient";

/**
 * Inbox — Approvals (36) + Tasks (37) under one roof (blueprint 215 folds
 * them into one Inbox tab; the calm-IA structure lands here first). The
 * two-leaders hinge: requests wait in ONE queue, decisions carry a mandatory
 * reason, tasks are the operating rhythm.
 */
export default async function InboxPage() {
  const me = await requireSession();
  if (me.principal.kind !== "staff") redirect("/app");
  const boot = await requireBootstrap();
  const role = me.principal.role ?? "";
  if (!["admin", "principal", "teacher", "bursar", "counter"].includes(role)) redirect("/app");
  const canDecide = role === "admin" || role === "principal";
  const [apr, tsk, dir] = await Promise.all([
    getApprovals(),
    getTasks(),
    canDecide ? getStaffDirectory() : Promise.resolve(null),
  ]);
  const approvalsUnavailable = "error" in apr;
  const tasksUnavailable = "error" in tsk;
  const pending = "error" in apr ? [] : apr.pending;
  const decided = "error" in apr ? [] : apr.decided;
  const openTasks = "error" in tsk ? [] : tsk.open;
  const doneTasks = "error" in tsk ? [] : tsk.done;
  const staffUnavailable = dir !== null && "error" in dir;
  const staff = dir && !("error" in dir)
    ? (dir.staff ?? []).filter((s) => s.active).map((s) => ({ id: s.id, name: s.full_name, role: s.role, department: s.department ?? null }))
    : [];

  const oldest = pending.length > 0 ? Math.max(...pending.map((p) => p.age_days)) : null;
  const overdue = openTasks.filter((t) => t.days_left !== null && t.days_left < 0).length;
  const waitingOnRole = canDecide
    ? pending.filter((request) => request.can_decide).length
    : pending.length;

  return (
    <>
      <SerifHeader
        crumb="Today"
        title={<>Requests and tasks.</>}
        sub="See what needs a decision, what needs doing, and what has been closed."
        actions={<AppLiveBar />}
      />
      <div className="mt-s6 grid gap-s3 sm:grid-cols-3">
        <KpiCard
          ink
          label={canDecide ? "Requests for your role" : "Your open requests"}
          value={approvalsUnavailable ? "—" : waitingOnRole}
          note={approvalsUnavailable ? "request list unavailable" : oldest !== null && oldest > 0 ? `oldest request ${oldest}d` : "none waiting"}
          icon={<Clock3 size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Open tasks"
          value={tasksUnavailable ? "—" : openTasks.length}
          note={tasksUnavailable ? "task list unavailable" : `${overdue} overdue`}
          tone={overdue > 0 ? "warn" : "neutral"}
          icon={<ClipboardList size={20} strokeWidth={1.8} />}
        />
        <KpiCard
          label="Closed · last 7 days"
          value={tasksUnavailable ? "—" : doneTasks.length}
          note="completed or cancelled"
          icon={<CheckCircle2 size={20} strokeWidth={1.8} />}
        />
      </div>

      <div className="mt-s6 grid gap-s6">
        {approvalsUnavailable ? (
          <EmptyState title="Requests unavailable" body="We couldn't load approval requests. Try again shortly." />
        ) : (
          <ApprovalsBoard
            pending={pending}
            decided={decided}
            canDecide={canDecide}
          />
        )}
        {tasksUnavailable ? (
          <EmptyState title="Tasks unavailable" body="We couldn't load tasks. Try again shortly." />
        ) : (
          <TasksBoard open={openTasks} done={doneTasks} canEdit={canDecide} staff={staff} staffUnavailable={staffUnavailable} />
        )}
        <RequestForm />
      </div>
    </>
  );
}
