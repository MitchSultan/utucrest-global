import { notFound } from "next/navigation";
import {
  JobDetailAdminClient,
  type JobApplicantRow,
} from "@/components/dashboard/JobDetailAdminClient";
import { requireAdmin } from "@/lib/admin";
import { isUuid, unwrapRelation } from "@/lib/audit";
import { computeSkillsMatch } from "@/lib/kenya";

export default async function JobDetailAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
  if (!isUuid(id)) notFound();

  const { supabase } = await requireAdmin();

  const { data: job, error } = await supabase
    .from("jobs")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !job) notFound();

  const [appsRes, activityRes] = await Promise.all([
    supabase
      .from("job_applications")
      .select(
        "id, status, applied_at, cover_letter, match_score, candidates(id, first_name, last_name, email, phone, current_title, years_experience, county, location, rating, professional_summary)",
      )
      .eq("job_id", id)
      .order("applied_at", { ascending: false }),
    supabase
      .from("activity_log")
      .select("*")
      .eq("entity_type", "job")
      .eq("entity_id", id)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);

  const candidateIds = (appsRes.data ?? [])
    .map((a) => unwrapRelation(a.candidates)?.id)
    .filter((cid): cid is string => Boolean(cid));

  const skillsRes = candidateIds.length
    ? await supabase
        .from("candidate_skills")
        .select("candidate_id, skill_name")
        .in("candidate_id", candidateIds)
    : { data: [] };

  const skillsMap = new Map<string, string[]>();
  for (const s of skillsRes.data ?? []) {
    const arr = skillsMap.get(s.candidate_id) ?? [];
    arr.push(s.skill_name);
    skillsMap.set(s.candidate_id, arr);
  }

  const applicants: JobApplicantRow[] = (appsRes.data ?? []).map((app) => {
    const candidate = unwrapRelation(app.candidates);
    const candidateSkills = candidate ? skillsMap.get(candidate.id) ?? [] : [];
    const computed = computeSkillsMatch(
      candidateSkills,
      candidate?.professional_summary,
      job.requirements ?? [],
      job.required_skills ?? [],
    );
    return {
      id: app.id,
      status: app.status,
      applied_at: app.applied_at,
      matchScore: app.match_score ?? computed.score,
      matchedSkills: computed.matched,
      cover_letter: app.cover_letter ?? null,
      candidate: candidate
        ? {
            id: candidate.id,
            first_name: candidate.first_name,
            last_name: candidate.last_name,
            email: candidate.email,
            phone: candidate.phone,
            current_title: candidate.current_title,
            years_experience: candidate.years_experience,
            county: candidate.county ?? null,
            location: candidate.location,
            rating: candidate.rating,
          }
        : null,
    };
  });

  const daysOpen = Math.max(
    1,
    Math.round(
      ((job.filled_at ? new Date(job.filled_at).getTime() : Date.now()) -
        new Date(job.posted_date).getTime()) /
        (1000 * 60 * 60 * 24),
    ),
  );

  return (
    <JobDetailAdminClient
      job={job}
      applicants={applicants}
      activity={activityRes.error ? [] : (activityRes.data ?? [])}
      daysOpen={daysOpen}
      initialTab={tab}
    />
  );
}
