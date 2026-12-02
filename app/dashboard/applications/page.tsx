import { ApplicationsClient, type ApplicationRowItem } from "@/components/dashboard/ApplicationsClient";
import { requireAdmin } from "@/lib/admin";
import { unwrapRelation } from "@/lib/audit";
import { computeSkillsMatch } from "@/lib/kenya";

export default async function ApplicationsPage() {
  const { supabase } = await requireAdmin();

  const { data: appsData, error } = await supabase
    .from("job_applications")
    .select(
      "id, status, applied_at, cv_url, match_score, candidates(id, first_name, last_name, email, phone, current_title, professional_summary), jobs(id, title, employer, sector_name, requirements, required_skills)",
    )
    .order("applied_at", { ascending: false })
    .limit(200);

  if (error) {
    console.error("Failed loading applications:", error.message);
    throw new Error("Applications could not be loaded.");
  }

  const candidateIds = Array.from(
    new Set(
      (appsData ?? [])
        .map((a) => unwrapRelation(a.candidates)?.id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const skillsRes = candidateIds.length
    ? await supabase.from("candidate_skills").select("candidate_id, skill_name").in("candidate_id", candidateIds)
    : { data: [] };

  const skillsMap = new Map<string, string[]>();
  for (const s of skillsRes.data ?? []) {
    const arr = skillsMap.get(s.candidate_id) ?? [];
    arr.push(s.skill_name);
    skillsMap.set(s.candidate_id, arr);
  }

  const rows: ApplicationRowItem[] = (appsData ?? []).map((app) => {
    const candidate = unwrapRelation(app.candidates);
    const job = unwrapRelation(app.jobs);
    const candidateSkills = candidate ? skillsMap.get(candidate.id) ?? [] : [];
    const match = computeSkillsMatch(
      candidateSkills,
      candidate?.professional_summary,
      job?.requirements ?? [],
      job?.required_skills ?? [],
    );

    return {
      id: app.id,
      status: app.status,
      applied_at: app.applied_at,
      matchScore: app.match_score ?? match.score,
      cv_url: app.cv_url,
      candidate: candidate
        ? {
            id: candidate.id,
            first_name: candidate.first_name,
            last_name: candidate.last_name,
            email: candidate.email,
            phone: candidate.phone,
            current_title: candidate.current_title,
          }
        : null,
      job: job
        ? {
            id: job.id,
            title: job.title,
            employer: job.employer,
            sector_name: job.sector_name,
          }
        : null,
    };
  });

  return <ApplicationsClient rows={rows} />;
}
