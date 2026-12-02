import { notFound } from "next/navigation";
import {
  CandidateProfileClient,
  type CandidateApplicationRow,
  type CandidateProfileData,
} from "@/components/dashboard/CandidateProfileClient";
import { requireAdmin } from "@/lib/admin";
import { isUuid, unwrapRelation } from "@/lib/audit";

export default async function CandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { supabase } = await requireAdmin();

  const { data: candidate, error } = await supabase
    .from("candidates")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !candidate) notFound();

  const [
    skillsRes,
    certsRes,
    eduRes,
    expRes,
    docsRes,
    evalsRes,
    assessRes,
    appsRes,
    notesRes,
    activityRes,
    interviewsRes,
    commsRes,
    trainingRes,
    placementsRes,
    checkinsRes,
    jobsListRes,
  ] = await Promise.all([
    supabase.from("candidate_skills").select("*").eq("candidate_id", id).order("created_at"),
    supabase.from("candidate_certifications").select("*").eq("candidate_id", id).order("created_at", { ascending: false }),
    supabase.from("candidate_education").select("*").eq("candidate_id", id).order("end_year", { ascending: false }),
    supabase.from("candidate_experience").select("*").eq("candidate_id", id).order("start_date", { ascending: false }),
    supabase.from("candidate_documents").select("*").eq("candidate_id", id).order("created_at", { ascending: false }),
    supabase.from("candidate_evaluations").select("*").eq("candidate_id", id).order("created_at", { ascending: false }),
    supabase.from("candidate_assessments").select("*").eq("candidate_id", id).order("assessed_at", { ascending: false }),
    supabase
      .from("job_applications")
      .select("id, job_id, status, applied_at, match_score, cover_letter, jobs(id, title, slug, employer, location)")
      .eq("candidate_id", id)
      .order("applied_at", { ascending: false }),
    supabase.from("candidate_notes").select("*").eq("candidate_id", id).order("is_pinned", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("activity_log").select("*").eq("entity_type", "candidate").eq("entity_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("interviews").select("*").eq("candidate_id", id).order("scheduled_at", { ascending: false }),
    supabase.from("communications").select("*").eq("candidate_id", id).order("created_at", { ascending: false }),
    supabase.from("training_records").select("*").eq("candidate_id", id).order("created_at", { ascending: false }),
    supabase.from("placements").select("*").eq("candidate_id", id).order("deployment_date", { ascending: false }),
    supabase.from("welfare_checkins").select("*").eq("candidate_id", id).order("checkin_date", { ascending: false }),
    supabase.from("jobs").select("id, title, employer").order("created_at", { ascending: false }).limit(50),
  ]);

  const applications: CandidateApplicationRow[] = (appsRes.data ?? []).map((app) => ({
    id: app.id,
    job_id: app.job_id,
    status: app.status,
    applied_at: app.applied_at,
    match_score: app.match_score ?? null,
    cover_letter: app.cover_letter ?? null,
    job: unwrapRelation(app.jobs),
  }));

  const profileData: CandidateProfileData = {
    candidate,
    skills: skillsRes.data ?? [],
    certifications: certsRes.error ? [] : (certsRes.data ?? []),
    education: eduRes.data ?? [],
    experience: expRes.data ?? [],
    documents: docsRes.error ? [] : (docsRes.data ?? []),
    evaluations: evalsRes.error ? [] : (evalsRes.data ?? []),
    assessments: assessRes.error ? [] : (assessRes.data ?? []),
    applications,
    notes: notesRes.error ? [] : (notesRes.data ?? []),
    activity: activityRes.error ? [] : (activityRes.data ?? []),
    interviews: interviewsRes.error ? [] : (interviewsRes.data ?? []),
    communications: commsRes.error ? [] : (commsRes.data ?? []),
    training: trainingRes.error ? [] : (trainingRes.data ?? []),
    placements: placementsRes.error ? [] : (placementsRes.data ?? []),
    checkins: checkinsRes.error ? [] : (checkinsRes.data ?? []),
    jobsList: jobsListRes.data ?? [],
  };

  return <CandidateProfileClient data={profileData} />;
}
