import { requireSession, requireBootstrap, getLibrary, getLearners } from "@/lib/api";
import { KpiCard, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { AppLiveBar } from "../../LiveBar";
import { LibraryClient } from "./LibraryClient";

export default async function LibraryPage() {
  const me = await requireSession();
  if (me.principal.kind !== "staff") redirect("/app");
  await requireBootstrap();

  const [data, learners] = await Promise.all([getLibrary(), getLearners(5000)]);
  if ("error" in data) {
    return (
      <div className="flex flex-col gap-s6">
        <SerifHeader crumb="Operations / Library" title="The library." sub="The library desk did not respond." />
      </div>
    );
  }
  const roster = learners.learners
    .filter((l) => l.status === "active")
    .map((l) => ({ id: l.id, name: l.name, class: l.class, stream: l.stream ?? null, admissionNo: l.admission_no }));

  return (
    <div className="flex flex-col gap-s6">
      <AppLiveBar />
      <SerifHeader
        crumb="Operations / Library"
        title="The library."
        sub="Walk the shelves, find a book by title, author or shelf, and issue in two taps. Fines ride the levy rails — the desk stays money-free."
      />
      <div className="grid gap-s4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Titles" value={data.titles} />
        <KpiCard label="On shelf" value={data.on_shelf} note={`of ${data.copies} copies`} />
        <KpiCard label="Out now" value={data.out} tone={data.out > 0 ? "warn" : "ok"} />
        <KpiCard label="Overdue" value={data.overdue_count} tone={data.overdue_count > 0 ? "warn" : "ok"} />
      </div>
      <LibraryClient data={data} learners={roster} canManage />
    </div>
  );
}
