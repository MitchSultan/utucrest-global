"use client";

import { Download } from "lucide-react";
import { toast } from "sonner";
import {
  CandidatesBySourceChart,
  CorridorBreakdownChart,
  ReadinessDonutChart,
} from "@/components/dashboard/OverviewCharts";
import { toCsvCell } from "@/lib/audit";

export function ReportsClient({
  summary,
  corridorData,
  sourceData,
  funnelStages,
  readiness,
}: {
  summary: {
    totalCandidates: number;
    totalJobs: number;
    totalApplications: number;
    totalPlacements: number;
    zeroFeeRate: number;
    avgTimeToFillDays: number;
    assessmentPassRate: number;
  };
  corridorData: { name: string; count: number }[];
  sourceData: { name: string; count: number }[];
  funnelStages: { label: string; count: number }[];
  readiness: { completed: number; inProgress: number; notStarted: number };
}) {
  const handleExportSummary = () => {
    const rows = [
      ["Metric", "Value"],
      ["Total Candidates", summary.totalCandidates],
      ["Total Jobs", summary.totalJobs],
      ["Total Applications", summary.totalApplications],
      ["Total Placements", summary.totalPlacements],
      ["Zero-Fee Ethical Compliance (%)", `${summary.zeroFeeRate}%`],
      ["Avg Time to Fill (Days)", summary.avgTimeToFillDays],
      ["Assessment Pass Rate (%)", `${summary.assessmentPassRate}%`],
      ...corridorData.map((c) => [`Corridor: ${c.name}`, c.count]),
      ...funnelStages.map((f) => [`Funnel: ${f.label}`, f.count]),
    ];
    const csv = rows.map((r) => r.map(toCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `utucrest-recruitment-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Report exported as CSV");
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-deep-teal">Analytics & NEA Reporting</p>
          <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
            Reports & Analytics
          </h1>
          <p className="mt-1 text-sm text-charcoal/70">
            Agency funnel conversion, corridor distribution, time-to-fill, and ethical compliance reporting.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportSummary}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white hover:bg-deep-teal-hover"
        >
          <Download className="size-4" /> Export Report CSV
        </button>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="admin-card p-5">
          <p className="text-xs text-charcoal/65">Placements Recorded</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{summary.totalPlacements}</p>
        </div>
        <div className="admin-card p-5">
          <p className="text-xs text-charcoal/65">Avg Time-to-Fill</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{summary.avgTimeToFillDays} days</p>
        </div>
        <div className="admin-card p-5">
          <p className="text-xs text-charcoal/65">Assessment Pass Rate</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{summary.assessmentPassRate}%</p>
        </div>
        <div className="admin-card p-5">
          <p className="text-xs text-charcoal/65">Zero-Fee Compliance</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">{summary.zeroFeeRate}%</p>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <article className="admin-card p-6">
          <h2 className="font-semibold text-ink">Candidates by Destination Corridor</h2>
          <p className="mt-1 text-xs text-charcoal/60">Kenya, Europe, Middle East, and Asia</p>
          <div className="mt-4">
            <CorridorBreakdownChart data={corridorData} />
          </div>
        </article>
        <article className="admin-card p-6">
          <h2 className="font-semibold text-ink">Acquisition Sources</h2>
          <p className="mt-1 text-xs text-charcoal/60">How talent enters the UtuCrest pool</p>
          <div className="mt-4">
            <CandidatesBySourceChart data={sourceData} />
          </div>
        </article>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <article className="admin-card p-6 space-y-4">
          <h2 className="font-semibold text-ink">Application Conversion Funnel</h2>
          {funnelStages.map((stage) => {
            const pct = summary.totalApplications
              ? Math.round((stage.count / summary.totalApplications) * 100)
              : 0;
            return (
              <div key={stage.label}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-medium text-ink">{stage.label}</span>
                  <span className="tabular-nums text-charcoal/75">{stage.count} ({pct}%)</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-mist">
                  <div className="h-full rounded-full bg-deep-teal" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </article>
        <article className="admin-card p-6">
          <h2 className="font-semibold text-ink">Training & Readiness Completion</h2>
          <p className="mt-1 text-xs text-charcoal/60">Worker-readiness modules & assessment pass status</p>
          <div className="mt-5">
            <ReadinessDonutChart
              completed={readiness.completed}
              inProgress={readiness.inProgress}
              notStarted={readiness.notStarted}
            />
          </div>
        </article>
      </section>
    </div>
  );
}
