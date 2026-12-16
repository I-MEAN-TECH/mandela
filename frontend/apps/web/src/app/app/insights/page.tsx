import { requireSession, requireBootstrap, getInsights, type InsightsData } from "@/lib/api";
import { Card, CardHead, KpiCard, Meter, Money, DataTable, EmptyState, SchoolhouseStackedChart, SerifHeader } from "@mandela/ui";
import { redirect } from "next/navigation";
import { noun } from "@/lib/plural";
import { AiDrafts } from "./AiDrafts";

/** Insights — the school's health on one screen, every number from the DB. */
export default async function InsightsPage() {
  const me = await requireSession();
  const boot = await requireBootstrap();
  if (me.principal.kind !== "staff") redirect("/app");
  if (!(boot.nav[me.principal.role ?? ""] ?? []).includes("Insights")) redirect("/app");
  const data = (await getInsights()) as InsightsData;

  if ("error" in data) {
    return (
      <EmptyState title="Insights unavailable" body="The school database did not respond. Try again shortly." />
    );
  }

  const totalBilled = data.collection.reduce((s, c) => s + Number(c.billed_cents), 0);
  const totalPaid = data.collection.reduce((s, c) => s + Number(c.paid_cents), 0);
  const rate = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;
  const waRate = Number(data.learners.active) > 0
    ? Math.round((Number(data.guardians.wa) / Math.max(Number(data.guardians.total), 1)) * 100)
    : 0;

  return (
    <div>
      <SerifHeader
        crumb="School / This term"
        title={<>Is the school healthy?</>}
        sub="People, money and mood — the term's vital signs in one view."
      />

      <div className="mt-s7 grid gap-s3h">
        <div className="grid gap-s3h sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard hot label="Active learners" value={data.learners.active} note={`${data.learners.boarding} boarding`} />
          <KpiCard label="Collection rate" tone={rate >= 80 ? "ok" : rate >= 50 ? "warn" : "danger"} value={<>{rate}<span className="text-xl font-medium text-ink-500">%</span></>} note="of billed this term" meter={{ value: rate, ok: rate >= 80 }} />
          <KpiCard label="Parents on WhatsApp" value={<>{waRate}<span className="text-xl font-medium text-ink-500">%</span></>} note={`${data.guardians.total} ${noun(Number(data.guardians.total), "guardian")} connected`} />
          <KpiCard label="Money · this term" tone="neutral" value={<Money cents={totalPaid} />} note={`collected of Ksh ${new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(totalBilled / 100)} billed`} />
        </div>

        <Card>
          <CardHead title="Attendance — last 7 days" sub="Present rate per day" />
          {data.attendance7.length === 0 ? (
            <EmptyState title="No marks yet" body="Attendance appears here the moment teachers start marking." />
          ) : (
            <>
              <SchoolhouseStackedChart
                title="Last 7 days"
                primaryLabel="Present"
                secondaryLabel="Absent / other"
                items={data.attendance7.map((d) => ({
                  label: d.day,
                  primary: Number(d.present),
                  secondary: Math.max(0, Number(d.total) - Number(d.present)),
                }))}
              />
              <div className="mt-s4">
                <DataTable
                  columns={[
                    { key: "day", title: "Day" },
                    { key: "present", title: "Present", align: "right" },
                    { key: "total", title: "Marked", align: "right" },
                    { key: "pct", title: "Rate", align: "right" },
                  ]}
                  rows={data.attendance7.map((d) => ({
                    day: d.day,
                    present: d.present,
                    total: d.total,
                    pct: `${Math.round((Number(d.present) / Math.max(Number(d.total), 1)) * 100)}%`,
                  }))}
                />
              </div>
            </>
          )}
        </Card>

        {data.collection.length > 0 ? (
          <Card>
            <CardHead title="Fee collection by class" sub="Confirmed solid vs outstanding hatched" />
            <SchoolhouseStackedChart
              title="Term collections"
              primaryLabel="Collected"
              secondaryLabel="Outstanding"
              items={data.collection.slice(0, 8).map((c) => ({
                label: c.class,
                primary: Number(c.paid_cents),
                secondary: Math.max(0, Number(c.billed_cents) - Number(c.paid_cents)),
              }))}
            />
          </Card>
        ) : null}

        <AiDrafts />
      </div>
    </div>
  );
}
