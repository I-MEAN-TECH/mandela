"use client";

import { Card, CardHead, CashflowChart, DonutLegend, StatisticDonut } from "@mandela/ui";
import type { AdmissionsAnalyticsData } from "@/lib/api";

const STAGE_LABELS: Record<string, string> = {
  inquiry: "Inquiry",
  visit: "Visit",
  assessment: "Assessment",
  offered: "Offered",
  enrolled: "Enrolled",
  lost: "Lost",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthLabel(m: string): string {
  const [y, mm] = m.split("-");
  return `${MONTHS[Number(mm ?? "1") - 1] ?? m} ${(y ?? m).slice(2)}`;
}

export function AdmissionsCharts({ data }: { data: AdmissionsAnalyticsData }) {
  const stageOrder = ["inquiry", "visit", "assessment", "offered", "enrolled"];
  const byStage = new Map(data.funnel.map((f) => [f.stage, f.n]));
  const maxStage = Math.max(...stageOrder.map((s) => byStage.get(s) ?? 0), 1);
  const totalSources = data.sources.reduce((a, b) => a + b.n, 0);

  return (
    <div className="grid gap-3.5 lg:grid-cols-3">
      <Card>
        <CardHead title="Funnel conversion" sub="How many survive to each stage" />
        <div className="flex flex-col gap-2.5">
          {stageOrder.map((s, i) => {
            const n = byStage.get(s) ?? 0;
            const prev = i > 0 ? byStage.get(stageOrder[i - 1]!) ?? 0 : n;
            const pct = prev > 0 ? Math.round((100 * n) / prev) : 0;
            return (
              <div key={s} className="flex items-center gap-2">
                <span className="w-20 shrink-0 text-[12px] font-medium text-ink-700">{STAGE_LABELS[s] ?? s}</span>
                <div className="h-4 flex-1 overflow-hidden rounded-full bg-paper-100">
                  <div
                    className="h-full rounded-full bg-pine-700 transition-[width] duration-500"
                    style={{ width: `${Math.max(4, Math.round((100 * n) / maxStage))}%` }}
                  />
                </div>
                <span className="w-16 shrink-0 text-right font-mono text-[11px] text-muted">
                  {n} · {i === 0 ? "100%" : `${pct}%`}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHead title="Inquiry sources" sub="Where families hear about the school" />
        {data.sources.length === 0 ? (
          <p className="py-6 text-center text-[12.5px] text-muted">
            No inquiries yet — the chart fills as the desk logs families.
          </p>
        ) : (
          <>
            <div className="grid place-items-center">
              <StatisticDonut
                slices={data.sources.map((s) => ({ label: s.source, value: s.n }))}
                centerLabel="all families"
                centerValue={totalSources}
                size={148}
                thickness={22}
              />
            </div>
            <div className="mt-2">
              <DonutLegend
                slices={data.sources.map((s) => ({ label: s.source, value: s.n }))}
                total={totalSources}
              />
            </div>
          </>
        )}
      </Card>

      <Card>
        <CardHead title="Enrolment trend" sub="Last 6 months · inquiries vs enrolled" />
        <CashflowChart
          months={data.trend.map((t) => ({
            label: monthLabel(t.month),
            up: t.inquiries,
            down: t.enrolled,
          }))}
          upLabel="Inquiries"
          downLabel="Enrolled"
        />
      </Card>
    </div>
  );
}
