import { PipelineBoardClient, type PipelineCardItem } from "@/components/dashboard/PipelineBoardClient";
import { requireAdmin } from "@/lib/admin";
import { unwrapRelation } from "@/lib/audit";
import { computeSkillsMatch } from "@/lib/kenya";

export default async function PipelinePage() {
  const { supabase } = await requireAdmin();

  const { data: appsData, error } = await supabase
    .from("job_applications")
    .select(
      "id, status, applied_at, match_score, candidates(id, first_name, last_name, current_title, rating, professional_summary), jobs(id, title, employer, requirements, required_skills)",
    )
    .not("status", "in", "(rejected,withdrawn)")
    .order("applied_at", { ascending: false })
    .limit(200);

  if (error) {
    console.error("Could not load pipeline:", error.message);
    throw new Error("Pipeline could not be loaded.");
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

  const items: PipelineCardItem[] = (appsData ?? []).map((app) => {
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
      candidateId: candidate?.id ?? null,
      candidateName: candidate ? `${candidate.first_name} ${candidate.last_name}` : "Candidate",
      candidateTitle: candidate?.current_title || "Talent pool candidate",
      rating: candidate?.rating ?? null,
      jobId: job?.id ?? null,
      jobTitle: job?.title || "Vacancy",
      employer: job?.employer || "",
    };
  });

  return <PipelineBoardClient initialItems={items} />;
}
