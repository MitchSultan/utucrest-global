import { ScheduleClient, type ScheduleInterviewRow } from "@/components/dashboard/ScheduleClient";
import { requireAdmin } from "@/lib/admin";
import { unwrapRelation } from "@/lib/audit";

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: openNew } = await searchParams;
  const { supabase } = await requireAdmin();

  const [interviewsRes, candidatesRes, jobsRes] = await Promise.all([
    supabase
      .from("interviews")
      .select("*, candidates(first_name, last_name, email), jobs(title)")
      .order("scheduled_at", { ascending: true })
      .limit(150),
    supabase
      .from("candidates")
      .select("id, first_name, last_name")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("jobs")
      .select("id, title")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const interviews: ScheduleInterviewRow[] = interviewsRes.error
    ? []
    : (interviewsRes.data ?? []).map((iv) => {
        const cand = unwrapRelation(iv.candidates);
        const job = unwrapRelation(iv.jobs);
        return {
          ...iv,
          candidateName: cand ? `${cand.first_name} ${cand.last_name}` : "Candidate",
          candidateEmail: cand?.email ?? "",
          jobTitle: job?.title ?? null,
        };
      });

  return (
    <ScheduleClient
      interviews={interviews}
      candidatesList={candidatesRes.data ?? []}
      jobsList={jobsRes.data ?? []}
      openNewOnMount={openNew === "1"}
    />
  );
}
