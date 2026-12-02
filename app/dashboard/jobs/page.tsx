import { JobsManagerClient, type JobWithStats } from "@/components/dashboard/JobsManagerClient";
import { requireAdmin } from "@/lib/admin";

export default async function DashboardJobsPage() {
  const { supabase } = await requireAdmin();
  const [jobsRes, appsRes] = await Promise.all([
    supabase.from("jobs").select("*").order("created_at", { ascending: false }),
    supabase.from("job_applications").select("job_id"),
  ]);

  if (jobsRes.error) {
    console.error("Could not load dashboard jobs:", jobsRes.error.message);
    throw new Error("Jobs could not be loaded.");
  }

  const countMap = new Map<string, number>();
  for (const app of appsRes.data ?? []) {
    countMap.set(app.job_id, (countMap.get(app.job_id) ?? 0) + 1);
  }

  const jobs: JobWithStats[] = (jobsRes.data ?? []).map((job) => ({
    ...job,
    applicantCount: countMap.get(job.id) ?? 0,
  }));

  return <JobsManagerClient jobs={jobs} />;
}
