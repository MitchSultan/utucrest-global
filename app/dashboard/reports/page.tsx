import { ReportsClient } from "@/components/dashboard/ReportsClient";
import { requireAdmin } from "@/lib/admin";

export default async function ReportsPage() {
  const { supabase } = await requireAdmin();

  const [candidatesRes, jobsRes, appsRes, placementsRes, assessmentsRes, trainingRes] =
    await Promise.all([
      supabase.from("candidates").select("source, destination_preference, open_to_international").limit(1000),
      supabase.from("jobs").select("id, posted_date, filled_at, status"),
      supabase.from("job_applications").select("status"),
      supabase.from("placements").select("zero_fee_confirmed"),
      supabase.from("candidate_assessments").select("passed"),
      supabase.from("training_records").select("status"),
    ]);

  const candidates = candidatesRes.data ?? [];
  const jobs = jobsRes.data ?? [];
  const apps = appsRes.data ?? [];
  const placements = placementsRes.error ? [] : (placementsRes.data ?? []);
  const assessments = assessmentsRes.error ? [] : (assessmentsRes.data ?? []);
  const training = trainingRes.error ? [] : (trainingRes.data ?? []);

  const corridorMap = new Map<string, number>([
    ["Kenya", 0],
    ["Europe", 0],
    ["Middle East", 0],
    ["Asia", 0],
  ]);
  const sourceMap = new Map<string, number>();

  for (const c of candidates) {
    const src = (c.source || "talent_pool").replace(/_/g, " ");
    const label = src[0].toUpperCase() + src.slice(1);
    sourceMap.set(label, (sourceMap.get(label) ?? 0) + 1);

    const prefs: string[] =
      Array.isArray(c.destination_preference) && c.destination_preference.length
        ? c.destination_preference
        : c.open_to_international
        ? ["Kenya", "Europe", "Middle East", "Asia"]
        : ["Kenya"];
    for (const p of prefs) {
      if (corridorMap.has(p)) corridorMap.set(p, (corridorMap.get(p) ?? 0) + 1);
    }
  }

  const filledJobs = jobs.filter((j) => j.status === "filled" && j.filled_at);
  const avgTimeToFillDays = filledJobs.length
    ? Math.round(
        filledJobs.reduce(
          (sum, j) =>
            sum +
            Math.max(
              1,
              (new Date(j.filled_at!).getTime() - new Date(j.posted_date).getTime()) /
                (1000 * 60 * 60 * 24),
            ),
          0,
        ) / filledJobs.length,
      )
    : 0;

  const assessmentPassRate = assessments.length
    ? Math.round((assessments.filter((a) => a.passed).length / assessments.length) * 100)
    : 100;

  const zeroFeeRate = placements.length
    ? Math.round((placements.filter((p) => p.zero_fee_confirmed).length / placements.length) * 100)
    : 100;

  const funnelStages = [
    { label: "Submitted", count: apps.filter((a) => a.status === "submitted").length },
    { label: "Under review", count: apps.filter((a) => a.status === "under_review").length },
    { label: "Shortlisted", count: apps.filter((a) => a.status === "shortlisted").length },
    { label: "Interview", count: apps.filter((a) => ["interview_scheduled", "interviewed"].includes(a.status)).length },
    { label: "Offered", count: apps.filter((a) => a.status === "offered").length },
    { label: "Accepted / Placed", count: apps.filter((a) => a.status === "accepted").length },
  ];

  return (
    <ReportsClient
      summary={{
        totalCandidates: candidates.length,
        totalJobs: jobs.length,
        totalApplications: apps.length,
        totalPlacements: placements.length,
        zeroFeeRate,
        avgTimeToFillDays,
        assessmentPassRate,
      }}
      corridorData={Array.from(corridorMap.entries()).map(([name, count]) => ({ name, count }))}
      sourceData={Array.from(sourceMap.entries()).map(([name, count]) => ({ name, count }))}
      funnelStages={funnelStages}
      readiness={{
        completed: training.filter((t) => t.status === "completed").length + assessments.filter((a) => a.passed).length,
        inProgress: training.filter((t) => t.status === "in_progress").length,
        notStarted: training.filter((t) => t.status === "enrolled").length + assessments.filter((a) => !a.passed).length,
      }}
    />
  );
}
