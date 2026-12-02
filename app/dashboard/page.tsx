import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  ClipboardList,
  Inbox,
  UserPlus,
  UserRound,
  Users,
} from "lucide-react";
import {
  ApplicationActivityChart,
  CandidatesBySourceChart,
  CorridorBreakdownChart,
  JobsByCategoryChart,
  ReadinessDonutChart,
} from "@/components/dashboard/OverviewCharts";
import { FollowUpTasksWidget } from "@/components/dashboard/FollowUpTasksWidget";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { requireAdmin } from "@/lib/admin";
import { unwrapRelation } from "@/lib/audit";
import type { DbFollowUpTask } from "@/lib/database.types";
import { formatDateKE, formatDateTimeKE, getNairobiDayBounds } from "@/lib/kenya";

const weekMilliseconds = 7 * 24 * 60 * 60 * 1000;

const applicationStages = [
  { label: "Applied", statuses: ["submitted"] },
  { label: "In review", statuses: ["under_review"] },
  { label: "Shortlisted", statuses: ["shortlisted"] },
  { label: "Interview", statuses: ["interview_scheduled", "interviewed"] },
  { label: "Offer", statuses: ["offered"] },
  { label: "Accepted", statuses: ["accepted"] },
  { label: "Closed / withdrawn", statuses: ["rejected", "withdrawn"] },
];

export default async function DashboardPage() {
  const { supabase } = await requireAdmin();
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const previousMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const weekAgo = new Date(now.getTime() - weekMilliseconds);
  const twoWeeksAgo = new Date(now.getTime() - 2 * weekMilliseconds);
  const nextWeek = new Date(now.getTime() + weekMilliseconds);

  const activityStart = new Date(now);
  activityStart.setUTCDate(activityStart.getUTCDate() - 83);
  activityStart.setUTCHours(0, 0, 0, 0);

  const { startIso: todayStart, endIso: todayEnd } = getNairobiDayBounds(now);

  const [
    totalCandidatesRes,
    candidatesThisWeekRes,
    candidatesPrevWeekRes,
    openJobsRes,
    jobsThisMonthRes,
    jobsLastMonthRes,
    activeAppsRes,
    appsThisMonthRes,
    appsLastMonthRes,
    interviewsWeekRes,
    interviewsLastWeekRes,
    placementsMonthRes,
    placementsLastMonthRes,
    newInquiriesRes,
    draftJobsRes,
    registeredCandidatesRes,
    activityRowsRes,
    sectorsRes,
    topJobsRes,
    recentApplicantsRes,
    recentInquiriesRes,
    candidateBreakdownsRes,
    todayInterviewsRes,
    assessmentsRes,
    trainingRes,
    tasksRes,
  ] = await Promise.all([
    supabase.from("candidates").select("id", { count: "exact", head: true }),
    supabase.from("candidates").select("id", { count: "exact", head: true }).gte("created_at", weekAgo.toISOString()),
    supabase.from("candidates").select("id", { count: "exact", head: true }).gte("created_at", twoWeeksAgo.toISOString()).lt("created_at", weekAgo.toISOString()),
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("status", "published").gte("created_at", monthStart.toISOString()).lt("created_at", nextMonthStart.toISOString()),
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("status", "published").gte("created_at", previousMonthStart.toISOString()).lt("created_at", monthStart.toISOString()),
    supabase.from("job_applications").select("id", { count: "exact", head: true }).not("status", "in", "(rejected,withdrawn,accepted)"),
    supabase.from("job_applications").select("id", { count: "exact", head: true }).gte("applied_at", monthStart.toISOString()).lt("applied_at", nextMonthStart.toISOString()),
    supabase.from("job_applications").select("id", { count: "exact", head: true }).gte("applied_at", previousMonthStart.toISOString()).lt("applied_at", monthStart.toISOString()),
    supabase.from("interviews").select("id", { count: "exact", head: true }).eq("status", "scheduled").gte("scheduled_at", now.toISOString()).lte("scheduled_at", nextWeek.toISOString()),
    supabase.from("interviews").select("id", { count: "exact", head: true }).gte("scheduled_at", weekAgo.toISOString()).lt("scheduled_at", now.toISOString()),
    supabase.from("placements").select("id", { count: "exact", head: true }).gte("deployment_date", monthStart.toISOString().slice(0, 10)),
    supabase.from("placements").select("id", { count: "exact", head: true }).gte("deployment_date", previousMonthStart.toISOString().slice(0, 10)).lt("deployment_date", monthStart.toISOString().slice(0, 10)),
    supabase.from("inquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("status", "draft"),
    supabase.from("candidates").select("id", { count: "exact", head: true }).eq("status", "registered"),
    supabase.from("job_applications").select("applied_at, status").gte("applied_at", activityStart.toISOString()).order("applied_at", { ascending: true }),
    supabase.from("sectors").select("name").order("name"),
    supabase.from("jobs").select("id, slug, title, sector_name, location, status, view_count").eq("status", "published").order("view_count", { ascending: false }).limit(5),
    supabase.from("job_applications").select("id, status, applied_at, candidates(id, first_name, last_name, current_title), jobs(id, title)").order("applied_at", { ascending: false }).limit(6),
    supabase.from("inquiries").select("id, name, type, subject, organization, created_at").order("created_at", { ascending: false }).limit(5),
    supabase.from("candidates").select("id, open_to_international, source, destination_preference, status").limit(1000),
    supabase.from("interviews").select("id, title, interview_type, scheduled_at, location_or_link, status, candidates(id, first_name, last_name), jobs(title)").gte("scheduled_at", todayStart).lte("scheduled_at", todayEnd).order("scheduled_at", { ascending: true }).limit(6),
    supabase.from("candidate_assessments").select("passed"),
    supabase.from("training_records").select("status"),
    supabase.from("follow_up_tasks").select("*").order("is_completed", { ascending: true }).order("created_at", { ascending: false }).limit(8),
  ]);

  const [categoryCounts, topJobApplicationCounts, stageCounts, allAppsCountRes] = await Promise.all([
    Promise.all(
      (sectorsRes.data ?? []).map((sector) =>
        supabase
          .from("jobs")
          .select("id", { count: "exact", head: true })
          .eq("status", "published")
          .eq("sector_name", sector.name),
      ),
    ),
    Promise.all(
      (topJobsRes.data ?? []).map((job) =>
        supabase
          .from("job_applications")
          .select("id", { count: "exact", head: true })
          .eq("job_id", job.id),
      ),
    ),
    Promise.all(
      applicationStages.map((stage) =>
        supabase
          .from("job_applications")
          .select("id", { count: "exact", head: true })
          .in("status", stage.statuses),
      ),
    ),
    supabase.from("job_applications").select("id", { count: "exact", head: true }),
  ]);

  const activity = Array.from({ length: 12 }, (_, index) => {
    const weekStart = new Date(activityStart.getTime() + index * weekMilliseconds);
    return {
      week: new Intl.DateTimeFormat("en-KE", {
        month: "short",
        day: "numeric",
        timeZone: "Africa/Nairobi",
      }).format(weekStart),
      applications: 0,
      accepted: 0,
    };
  });

  for (const application of activityRowsRes.data ?? []) {
    const week = Math.min(
      activity.length - 1,
      Math.max(
        0,
        Math.floor((new Date(application.applied_at).getTime() - activityStart.getTime()) / weekMilliseconds),
      ),
    );
    activity[week].applications += 1;
    if (application.status === "accepted") activity[week].accepted += 1;
  }

  const categories = (sectorsRes.data ?? [])
    .map((sector, index) => ({ name: sector.name, count: categoryCounts[index].count ?? 0 }))
    .filter((sector) => sector.count > 0)
    .sort((a, b) => b.count - a.count);

  const totalLiveJobs = openJobsRes.count ?? 0;
  const topPerformingJobs = (topJobsRes.data ?? []).map((job, index) => ({
    ...job,
    applicationCount: topJobApplicationCounts[index].count ?? 0,
  }));

  const totalApplicationsCount = allAppsCountRes.count ?? 0;
  const stages = applicationStages.map((stage, index) => ({
    ...stage,
    count: stageCounts[index].count ?? 0,
  }));

  // Source & corridor aggregations
  const candidateRows = candidateBreakdownsRes.error
    ? []
    : (candidateBreakdownsRes.data ?? []);

  const sourceMap = new Map<string, number>();
  const corridorMap = new Map<string, number>([
    ["Kenya", 0],
    ["Europe", 0],
    ["Middle East", 0],
    ["Asia", 0],
  ]);

  for (const c of candidateRows) {
    const srcLabel = (c.source || "talent_pool").replace(/_/g, " ");
    const formattedSrc = srcLabel[0].toUpperCase() + srcLabel.slice(1);
    sourceMap.set(formattedSrc, (sourceMap.get(formattedSrc) ?? 0) + 1);

    const prefs: string[] = Array.isArray(c.destination_preference) && c.destination_preference.length
      ? c.destination_preference
      : c.open_to_international
      ? ["Kenya", "Europe", "Middle East", "Asia"]
      : ["Kenya"];
    for (const corridor of prefs) {
      if (corridorMap.has(corridor)) {
        corridorMap.set(corridor, (corridorMap.get(corridor) ?? 0) + 1);
      }
    }
  }

  const sourceData = Array.from(sourceMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const corridorData = Array.from(corridorMap.entries()).map(([name, count]) => ({
    name,
    count,
  }));

  // Readiness & Assessment donut counts
  const trainingRows = trainingRes.error ? [] : (trainingRes.data ?? []);
  const assessmentRows = assessmentsRes.error ? [] : (assessmentsRes.data ?? []);
  const completedCount =
    trainingRows.filter((t) => t.status === "completed").length +
    assessmentRows.filter((a) => a.passed).length;
  const inProgressCount = trainingRows.filter((t) => t.status === "in_progress").length;
  const notStartedCount =
    trainingRows.filter((t) => t.status === "enrolled").length +
    assessmentRows.filter((a) => !a.passed).length +
    (trainingRows.length === 0 && assessmentRows.length === 0
      ? registeredCandidatesRes.count ?? 0
      : 0);

  const monthName = new Intl.DateTimeFormat("en-KE", {
    month: "long",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  }).format(now);

  const metrics = [
    {
      label: "Total candidates",
      value: totalCandidatesRes.count ?? 0,
      icon: Users,
      currentPeriod: candidatesThisWeekRes.count ?? 0,
      previousPeriod: candidatesPrevWeekRes.count ?? 0,
      periodLabel: "This week",
      accent: "violet" as const,
    },
    {
      label: "New this week",
      value: candidatesThisWeekRes.count ?? 0,
      icon: UserPlus,
      currentPeriod: candidatesThisWeekRes.count ?? 0,
      previousPeriod: candidatesPrevWeekRes.count ?? 0,
      periodLabel: "7 days",
      accent: "teal" as const,
    },
    {
      label: "Open jobs",
      value: totalLiveJobs,
      icon: BriefcaseBusiness,
      currentPeriod: jobsThisMonthRes.count ?? 0,
      previousPeriod: jobsLastMonthRes.count ?? 0,
      periodLabel: "This month",
      accent: "blue" as const,
    },
    {
      label: "Active applications",
      value: activeAppsRes.count ?? 0,
      icon: ClipboardList,
      currentPeriod: appsThisMonthRes.count ?? 0,
      previousPeriod: appsLastMonthRes.count ?? 0,
      periodLabel: "This month",
      accent: "terracotta" as const,
    },
    {
      label: "Interviews this week",
      value: interviewsWeekRes.error ? 0 : (interviewsWeekRes.count ?? 0),
      icon: CalendarClock,
      currentPeriod: interviewsWeekRes.error ? 0 : (interviewsWeekRes.count ?? 0),
      previousPeriod: interviewsLastWeekRes.error ? 0 : (interviewsLastWeekRes.count ?? 0),
      periodLabel: "Next 7 days",
      accent: "sand" as const,
    },
    {
      label: "Placements this month",
      value: placementsMonthRes.error ? 0 : (placementsMonthRes.count ?? 0),
      icon: CheckCheck,
      currentPeriod: placementsMonthRes.error ? 0 : (placementsMonthRes.count ?? 0),
      previousPeriod: placementsLastMonthRes.error ? 0 : (placementsLastMonthRes.count ?? 0),
      periodLabel: "This month",
      accent: "teal" as const,
    },
  ];

  const todayInterviews = todayInterviewsRes.error ? [] : (todayInterviewsRes.data ?? []);
  const followUpTasks: DbFollowUpTask[] = tasksRes.error ? [] : (tasksRes.data ?? []);

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-deep-teal">Recruitment Command Centre</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-[1.8rem]">
            UtuCrest Global Workforce Overview
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-charcoal/65">
            Ethical recruitment, worker readiness & placement activity for {monthName} (EAT · Africa/Nairobi).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/dashboard/candidates?new=1"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-deep-teal-hover"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            Add candidate
          </Link>
          <Link
            href="/dashboard/jobs"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-ink transition hover:bg-mist"
          >
            <BriefcaseBusiness className="size-4" aria-hidden="true" />
            Post job
          </Link>
          <Link
            href="/dashboard/schedule?new=1"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-ink transition hover:bg-mist"
          >
            <CalendarClock className="size-4" aria-hidden="true" />
            Schedule interview
          </Link>
        </div>
      </header>

      <section aria-label="Key recruitment KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {metrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} />
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)]">
        <article className="admin-card min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-ink">Applications over time</h3>
              <p className="mt-1 text-xs text-charcoal/60">Applications received vs accepted · last 12 weeks</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-mist px-3 py-1.5 text-xs font-medium text-charcoal/75">
              <CalendarDays className="size-3.5" aria-hidden="true" />
              12-week trend
            </span>
          </div>
          <div className="mt-5">
            <ApplicationActivityChart data={activity} />
          </div>
        </article>

        <article className="admin-card min-w-0 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-ink">Candidates by source</h3>
              <p className="mt-1 text-xs text-charcoal/60">Recruitment format & intake channel breakdown</p>
            </div>
            <Link href="/dashboard/candidates" className="text-xs font-semibold text-deep-teal hover:underline">
              Directory
            </Link>
          </div>
          <div className="mt-4">
            <CandidatesBySourceChart data={sourceData} />
          </div>
        </article>
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <article className="admin-card min-w-0 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-ink">Pipeline funnel</h3>
              <p className="mt-1 text-xs text-charcoal/60">Active applications across stages</p>
            </div>
            <Link href="/dashboard/pipeline" className="inline-flex items-center gap-1 text-xs font-semibold text-deep-teal hover:underline">
              Board <ArrowRight className="size-3.5" />
            </Link>
          </div>
          <div className="mt-5 space-y-3.5">
            {stages.map((stage) => {
              const percentage = totalApplicationsCount
                ? Math.round((stage.count / totalApplicationsCount) * 100)
                : 0;
              return (
                <div key={stage.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-charcoal/80">{stage.label}</span>
                    <span className="font-semibold tabular-nums text-ink">
                      {stage.count.toLocaleString()} <span className="font-normal text-charcoal/50">· {percentage}%</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-mist">
                    <div className="h-full rounded-full bg-deep-teal transition-[width]" style={{ width: `${percentage}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="admin-card min-w-0 p-5 sm:p-6">
          <div>
            <h3 className="font-semibold text-ink">Destination corridors</h3>
            <p className="mt-1 text-xs text-charcoal/60">Candidate interest: Kenya, Europe, Middle East, Asia</p>
          </div>
          <div className="mt-4">
            <CorridorBreakdownChart data={corridorData} />
          </div>
        </article>

        <article className="admin-card min-w-0 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-ink">Assessment & readiness</h3>
              <p className="mt-1 text-xs text-charcoal/60">Training & evaluation completion</p>
            </div>
            <Link href="/dashboard/training" className="text-xs font-semibold text-deep-teal hover:underline">
              Academy
            </Link>
          </div>
          <div className="mt-4">
            <ReadinessDonutChart
              completed={completedCount}
              inProgress={inProgressCount}
              notStarted={notStartedCount}
            />
          </div>
          <div className="mt-5 border-t pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-charcoal/60">Jobs by sector</h4>
            <div className="mt-2">
              <JobsByCategoryChart data={categories} total={totalLiveJobs} />
            </div>
          </div>
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-3">
        {/* Today's interviews */}
        <article className="admin-card min-w-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h3 className="font-semibold text-ink">Today&apos;s interviews</h3>
              <p className="mt-0.5 text-xs text-charcoal/60">Nairobi time · {formatDateKE(now)}</p>
            </div>
            <Link href="/dashboard/schedule" className="text-xs font-semibold text-deep-teal hover:underline">
              Calendar
            </Link>
          </div>
          {todayInterviews.length ? (
            <ul className="divide-y divide-border">
              {todayInterviews.map((item) => {
                const candidate = unwrapRelation(item.candidates);
                const job = unwrapRelation(item.jobs);
                return (
                  <li key={item.id} className="px-5 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {candidate ? `${candidate.first_name} ${candidate.last_name}` : item.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-charcoal/65">
                          {job?.title || item.title} · {item.interview_type.replace(/_/g, " ")}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-deep-teal/10 px-2.5 py-0.5 text-[11px] font-medium text-deep-teal">
                        {formatDateTimeKE(item.scheduled_at).split(",")[1]?.trim() || "Today"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-5 py-10 text-center">
              <CalendarClock className="mx-auto size-7 text-charcoal/35" />
              <p className="mt-2 text-sm font-medium text-ink">No interviews scheduled today</p>
              <Link href="/dashboard/schedule?new=1" className="mt-2 inline-block text-xs font-semibold text-deep-teal hover:underline">
                Schedule an interview
              </Link>
            </div>
          )}
        </article>

        {/* Recent applicants */}
        <article className="admin-card min-w-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h3 className="font-semibold text-ink">Recent applicants</h3>
              <p className="mt-0.5 text-xs text-charcoal/60">Latest job submissions</p>
            </div>
            <Link href="/dashboard/applications" className="text-xs font-semibold text-deep-teal hover:underline">
              All applications
            </Link>
          </div>
          {recentApplicantsRes.data?.length ? (
            <ul className="divide-y divide-border">
              {recentApplicantsRes.data.map((app) => {
                const candidate = unwrapRelation(app.candidates);
                const job = unwrapRelation(app.jobs);
                return (
                  <li key={app.id} className="px-5 py-3.5 hover:bg-mist/30">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        {candidate ? (
                          <Link
                            href={`/dashboard/candidates/${candidate.id}`}
                            className="block truncate text-sm font-semibold text-ink hover:text-deep-teal"
                          >
                            {candidate.first_name} {candidate.last_name}
                          </Link>
                        ) : (
                          <p className="text-sm font-semibold text-ink">Candidate</p>
                        )}
                        <p className="mt-0.5 truncate text-xs text-charcoal/65">
                          {job?.title || "Vacancy"} · {formatDateKE(app.applied_at)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-medium capitalize text-ink">
                        {app.status.replace(/_/g, " ")}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-5 py-10 text-center">
              <UserRound className="mx-auto size-7 text-charcoal/35" />
              <p className="mt-2 text-sm text-charcoal/65">No applications received yet.</p>
            </div>
          )}
        </article>

        {/* Follow-up tasks */}
        <article className="admin-card min-w-0 p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-ink">Follow-up tasks</h3>
              <p className="mt-0.5 text-xs text-charcoal/60">Recruiter action checklist</p>
            </div>
            <span className="flex size-8 items-center justify-center rounded-full bg-golden-sand/20 text-ink">
              <CheckCheck className="size-4" />
            </span>
          </div>
          <FollowUpTasksWidget initialTasks={followUpTasks} />
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.8fr)]">
        <article className="admin-card min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
            <div>
              <h3 className="font-semibold text-ink">Top performing jobs</h3>
              <p className="mt-1 text-xs text-charcoal/60">Published vacancies ranked by total job views</p>
            </div>
            <Link href="/dashboard/jobs" className="inline-flex items-center gap-1 text-xs font-semibold text-deep-teal hover:underline">
              All jobs <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          {topPerformingJobs.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-mist/50 text-[11px] uppercase tracking-wide text-charcoal/60">
                  <tr>
                    <th className="px-5 py-3 font-semibold sm:px-6">Job title</th>
                    <th className="px-4 py-3 font-semibold">Views</th>
                    <th className="px-4 py-3 font-semibold">Applications</th>
                    <th className="px-4 py-3 font-semibold">View-to-apply</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {topPerformingJobs.map((job) => {
                    const conversion = job.view_count > 0
                      ? ((job.applicationCount / job.view_count) * 100).toFixed(1)
                      : "0.0";
                    return (
                      <tr key={job.id} className="transition hover:bg-mist/30">
                        <td className="max-w-[260px] px-5 py-4 sm:px-6">
                          <Link href={`/dashboard/jobs/${job.id}`} className="block truncate font-medium text-ink hover:text-deep-teal">
                            {job.title}
                          </Link>
                          <span className="mt-1 block truncate text-xs text-charcoal/60">{job.sector_name} · {job.location}</span>
                        </td>
                        <td className="px-4 py-4 tabular-nums text-charcoal/80">{(job.view_count ?? 0).toLocaleString()}</td>
                        <td className="px-4 py-4 tabular-nums text-charcoal/80">{job.applicationCount.toLocaleString()}</td>
                        <td className="px-4 py-4 tabular-nums text-charcoal/80">{conversion}%</td>
                        <td className="px-4 py-4">
                          <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">Published</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <BriefcaseBusiness className="mx-auto size-8 text-charcoal/35" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-ink">No published jobs yet</p>
              <Link href="/dashboard/jobs" className="mt-4 inline-flex text-sm font-semibold text-deep-teal hover:underline">Create a job</Link>
            </div>
          )}
        </article>

        <article className="admin-card min-w-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h3 className="font-semibold text-ink">Action queue & inquiries</h3>
              <p className="mt-1 text-xs text-charcoal/60">Unreviewed items & recent messages</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 border-b bg-mist/35 p-4 text-center">
            <Link href="/dashboard/candidates?status=registered" className="rounded-lg bg-white p-2.5 hover:bg-mist">
              <p className="text-lg font-semibold tabular-nums text-ink">{registeredCandidatesRes.count ?? 0}</p>
              <p className="text-[11px] text-charcoal/65">Unreviewed</p>
            </Link>
            <Link href="/dashboard/jobs" className="rounded-lg bg-white p-2.5 hover:bg-mist">
              <p className="text-lg font-semibold tabular-nums text-ink">{draftJobsRes.count ?? 0}</p>
              <p className="text-[11px] text-charcoal/65">Draft jobs</p>
            </Link>
            <div className="rounded-lg bg-white p-2.5">
              <p className="text-lg font-semibold tabular-nums text-ink">{newInquiriesRes.count ?? 0}</p>
              <p className="text-[11px] text-charcoal/65">New inquiries</p>
            </div>
          </div>
          {recentInquiriesRes.data?.length ? (
            <ul className="divide-y divide-border">
              {recentInquiriesRes.data.map((inquiry) => (
                <li key={inquiry.id} className="px-5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {inquiry.organization || inquiry.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-charcoal/65">
                        {inquiry.subject || `${inquiry.type} inquiry`}
                      </p>
                    </div>
                    <time className="shrink-0 text-[10px] text-charcoal/55" dateTime={inquiry.created_at}>
                      {formatDateKE(inquiry.created_at)}
                    </time>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-5 py-8 text-center">
              <Inbox className="mx-auto size-7 text-charcoal/35" />
              <p className="mt-2 text-sm text-charcoal/65">No inquiries received yet.</p>
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
