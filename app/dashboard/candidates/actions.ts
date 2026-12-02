"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminContext } from "@/lib/admin";
import { logAuditEvent } from "@/lib/audit";
import {
  assessmentSchema,
  candidateStatusValues,
  communicationSchema,
  createCandidateSchema,
  evaluationSchema,
  interviewSchema,
  placementSchema,
  updateCandidateProfileSchema,
  uuidSchema,
} from "@/lib/zod-schemas";

function revalidateCandidate(id?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/candidates");
  if (id) revalidatePath(`/dashboard/candidates/${id}`);
}

export async function createCandidateAction(payload: Record<string, unknown>) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = createCandidateSchema.safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid candidate details" };
  }

  const { skills, ...candidateRow } = parsed.data;
  const { data, error } = await context.supabase
    .from("candidates")
    .insert({
      ...candidateRow,
      consent_recorded_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) {
    return {
      error:
        error.code === "23505"
          ? "A candidate with that email already exists."
          : error.message,
    };
  }

  if (skills.length > 0) {
    await context.supabase.from("candidate_skills").insert(
      skills.map((skill) => ({
        candidate_id: data.id,
        skill_name: skill,
        proficiency: "intermediate",
      })),
    );
  }

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: data.id,
    action: "created_manually",
    performedBy: context.user.email ?? "admin",
    details: { name: `${candidateRow.first_name} ${candidateRow.last_name}`, email: candidateRow.email },
  });

  revalidateCandidate(data.id);
  return { success: true, id: data.id };
}

export async function updateCandidateStageAction(
  candidateId: string,
  status: (typeof candidateStatusValues)[number],
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate ID" };
  if (!z.enum(candidateStatusValues).safeParse(status).success) return { error: "Invalid stage" };

  const { error } = await context.supabase
    .from("candidates")
    .update({ status, last_reviewed_at: new Date().toISOString() })
    .eq("id", candidateId);

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: candidateId,
    action: "stage_changed",
    performedBy: context.user.email ?? "admin",
    details: { status },
  });

  revalidateCandidate(candidateId);
  return { success: true };
}

export async function toggleShortlistAction(candidateId: string, isShortlisted: boolean) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate ID" };

  const { error } = await context.supabase
    .from("candidates")
    .update({ is_shortlisted: isShortlisted })
    .eq("id", candidateId);

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: candidateId,
    action: isShortlisted ? "shortlisted" : "unshortlisted",
    performedBy: context.user.email ?? "admin",
  });

  revalidateCandidate(candidateId);
  return { success: true };
}

export async function archiveCandidateAction(candidateId: string, archived: boolean) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate ID" };

  const { error } = await context.supabase
    .from("candidates")
    .update({
      is_archived: archived,
      archived_at: archived ? new Date().toISOString() : null,
      status: archived ? "inactive" : "available",
    })
    .eq("id", candidateId);

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: candidateId,
    action: archived ? "archived" : "restored",
    performedBy: context.user.email ?? "admin",
  });

  revalidateCandidate(candidateId);
  return { success: true };
}

export async function bulkCandidatesAction(payload: {
  candidateIds: string[];
  action: "stage" | "assign" | "tag" | "archive" | "email";
  value?: string;
  emailSubject?: string;
  emailBody?: string;
}) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const idsParsed = z.array(uuidSchema).min(1).safeParse(payload.candidateIds);
  if (!idsParsed.success) return { error: "Select at least one candidate." };
  const ids = idsParsed.data;

  if (payload.action === "stage" && payload.value) {
    const stageCheck = z.enum(candidateStatusValues).safeParse(payload.value);
    if (!stageCheck.success) return { error: "Invalid stage" };
    const { error } = await context.supabase
      .from("candidates")
      .update({ status: stageCheck.data, last_reviewed_at: new Date().toISOString() })
      .in("id", ids);
    if (error) return { error: error.message };
  } else if (payload.action === "assign") {
    const recruiter = (payload.value || "").trim() || null;
    const { error } = await context.supabase
      .from("candidates")
      .update({ assigned_recruiter: recruiter })
      .in("id", ids);
    if (error) return { error: error.message };
  } else if (payload.action === "tag" && payload.value?.trim()) {
    const newTag = payload.value.trim();
    const { data: rows } = await context.supabase
      .from("candidates")
      .select("id, tags")
      .in("id", ids);
    await Promise.all(
      (rows ?? []).map((row) => {
        const merged = Array.from(new Set([...(row.tags ?? []), newTag]));
        return context.supabase.from("candidates").update({ tags: merged }).eq("id", row.id);
      }),
    );
  } else if (payload.action === "archive") {
    const { error } = await context.supabase
      .from("candidates")
      .update({ is_archived: true, archived_at: new Date().toISOString(), status: "inactive" })
      .in("id", ids);
    if (error) return { error: error.message };
  } else if (payload.action === "email" && payload.emailBody?.trim()) {
    const { data: rows } = await context.supabase
      .from("candidates")
      .select("id, email, first_name")
      .in("id", ids);
    if (rows?.length) {
      await context.supabase.from("communications").insert(
        rows.map((row) => ({
          candidate_id: row.id,
          channel: "email",
          direction: "outbound",
          recipient: row.email,
          subject: payload.emailSubject?.trim() || "Message from UtuCrest Global Workforce",
          body: payload.emailBody!.trim(),
          status: "logged",
          sent_by: context.user.email ?? "admin",
        })),
      );
    }
  }

  await logAuditEvent(context.supabase, {
    entityType: "candidate_batch",
    entityId: ids[0],
    action: `bulk_${payload.action}`,
    performedBy: context.user.email ?? "admin",
    details: { count: ids.length, value: payload.value ?? null },
  });

  revalidateCandidate();
  return { success: true };
}

export async function updateCandidateProfileAction(
  candidateId: string,
  payload: Record<string, unknown>,
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate ID" };

  const parsed = updateCandidateProfileSchema.safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid profile details" };
  }

  const { error } = await context.supabase
    .from("candidates")
    .update(parsed.data)
    .eq("id", candidateId);

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: candidateId,
    action: "profile_updated",
    performedBy: context.user.email ?? "admin",
  });

  revalidateCandidate(candidateId);
  return { success: true };
}

export async function addCandidateExperienceAction(
  candidateId: string,
  payload: {
    company: string;
    title: string;
    location?: string;
    start_date?: string;
    end_date?: string;
    is_current?: boolean;
    description?: string;
  },
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate" };
  if (!payload.company.trim() || !payload.title.trim()) {
    return { error: "Company and role title are required." };
  }

  const { error } = await context.supabase.from("candidate_experience").insert({
    candidate_id: candidateId,
    company: payload.company.trim(),
    title: payload.title.trim(),
    location: payload.location?.trim() || null,
    start_date: payload.start_date || null,
    end_date: payload.is_current ? null : payload.end_date || null,
    is_current: !!payload.is_current,
    description: payload.description?.trim() || null,
  });

  if (error) return { error: error.message };
  revalidateCandidate(candidateId);
  return { success: true };
}

export async function deleteCandidateExperienceAction(candidateId: string, expId: string) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(expId).success) return { error: "Invalid record" };

  const { error } = await context.supabase.from("candidate_experience").delete().eq("id", expId);
  if (error) return { error: error.message };
  revalidateCandidate(candidateId);
  return { success: true };
}

export async function addCandidateEducationAction(
  candidateId: string,
  payload: {
    institution: string;
    degree: string;
    field_of_study?: string;
    start_year?: number | null;
    end_year?: number | null;
    is_current?: boolean;
  },
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate" };
  if (!payload.institution.trim() || !payload.degree.trim()) {
    return { error: "Institution and qualification are required." };
  }

  const { error } = await context.supabase.from("candidate_education").insert({
    candidate_id: candidateId,
    institution: payload.institution.trim(),
    degree: payload.degree.trim(),
    field_of_study: payload.field_of_study?.trim() || null,
    start_year: payload.start_year ?? null,
    end_year: payload.is_current ? null : payload.end_year ?? null,
    is_current: !!payload.is_current,
  });

  if (error) return { error: error.message };
  revalidateCandidate(candidateId);
  return { success: true };
}

export async function deleteCandidateEducationAction(candidateId: string, eduId: string) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(eduId).success) return { error: "Invalid record" };

  const { error } = await context.supabase.from("candidate_education").delete().eq("id", eduId);
  if (error) return { error: error.message };
  revalidateCandidate(candidateId);
  return { success: true };
}

export async function addCandidateSkillAction(
  candidateId: string,
  skillName: string,
  proficiency: "beginner" | "intermediate" | "advanced" | "expert",
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate" };
  if (!skillName.trim()) return { error: "Skill name is required" };

  const { error } = await context.supabase.from("candidate_skills").upsert(
    {
      candidate_id: candidateId,
      skill_name: skillName.trim(),
      proficiency,
    },
    { onConflict: "candidate_id,skill_name" },
  );

  if (error) return { error: error.message };
  revalidateCandidate(candidateId);
  return { success: true };
}

export async function deleteCandidateSkillAction(candidateId: string, skillId: string) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(skillId).success) return { error: "Invalid skill ID" };

  const { error } = await context.supabase.from("candidate_skills").delete().eq("id", skillId);
  if (error) return { error: error.message };
  revalidateCandidate(candidateId);
  return { success: true };
}

export async function addCertificationAction(
  candidateId: string,
  payload: {
    name: string;
    issuing_body?: string;
    issued_year?: number | null;
    expiry_year?: number | null;
    credential_status: "declared" | "verified" | "expired";
  },
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate" };
  if (!payload.name.trim()) return { error: "Certification name is required" };

  const { error } = await context.supabase.from("candidate_certifications").insert({
    candidate_id: candidateId,
    name: payload.name.trim(),
    issuing_body: payload.issuing_body?.trim() || null,
    issued_year: payload.issued_year ?? null,
    expiry_year: payload.expiry_year ?? null,
    credential_status: payload.credential_status,
  });

  if (error) return { error: error.message };
  revalidateCandidate(candidateId);
  return { success: true };
}

export async function recordCandidateDocumentAction(
  candidateId: string,
  payload: {
    doc_type: "cv" | "cover_letter" | "portfolio" | "training_certificate" | "other";
    file_name: string;
    file_url: string;
  },
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate" };

  const { count } = await context.supabase
    .from("candidate_documents")
    .select("id", { count: "exact", head: true })
    .eq("candidate_id", candidateId)
    .eq("doc_type", payload.doc_type);

  const version = (count ?? 0) + 1;

  const { error } = await context.supabase.from("candidate_documents").insert({
    candidate_id: candidateId,
    doc_type: payload.doc_type,
    file_name: payload.file_name,
    file_url: payload.file_url,
    version,
    is_primary: payload.doc_type === "cv",
    uploaded_by: context.user.email ?? "admin",
  });

  if (error) return { error: error.message };

  if (payload.doc_type === "cv") {
    await context.supabase
      .from("candidates")
      .update({
        cv_url: payload.file_url,
        cv_filename: payload.file_name,
        cv_uploaded_at: new Date().toISOString(),
      })
      .eq("id", candidateId);
  }

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: candidateId,
    action: "document_uploaded",
    performedBy: context.user.email ?? "admin",
    details: { doc_type: payload.doc_type, file_name: payload.file_name, version },
  });

  revalidateCandidate(candidateId);
  return { success: true };
}

export async function saveEvaluationAction(payload: Record<string, unknown>) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = evaluationSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid evaluation" };

  const { communication_score, skills_score, attitude_score, readiness_score } = parsed.data;
  const overall = Number(
    ((communication_score + skills_score + attitude_score + readiness_score) / 4).toFixed(2),
  );

  const { error } = await context.supabase.from("candidate_evaluations").insert({
    candidate_id: parsed.data.candidate_id,
    job_id: parsed.data.job_id || null,
    evaluator_email: context.user.email ?? "admin",
    evaluator_name: parsed.data.evaluator_name || context.user.email?.split("@")[0] || "Recruiter",
    communication_score,
    skills_score,
    attitude_score,
    readiness_score,
    overall_score: overall,
    recommendation: parsed.data.recommendation,
    comments: parsed.data.comments || null,
  });

  if (error) return { error: error.message };

  // Also update summary rating on candidate row
  const { data: allEvals } = await context.supabase
    .from("candidate_evaluations")
    .select("overall_score")
    .eq("candidate_id", parsed.data.candidate_id);

  if (allEvals?.length) {
    const avg = Math.round(
      allEvals.reduce((sum, e) => sum + Number(e.overall_score), 0) / allEvals.length,
    );
    await context.supabase
      .from("candidates")
      .update({ rating: Math.min(5, Math.max(1, avg)) })
      .eq("id", parsed.data.candidate_id);
  }

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: parsed.data.candidate_id,
    action: "evaluation_added",
    performedBy: context.user.email ?? "admin",
    details: { overall_score: overall, recommendation: parsed.data.recommendation },
  });

  revalidateCandidate(parsed.data.candidate_id);
  return { success: true };
}

export async function addAssessmentAction(payload: Record<string, unknown>) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = assessmentSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid assessment" };

  const passed = parsed.data.score_percent >= parsed.data.pass_mark;
  const { error } = await context.supabase.from("candidate_assessments").insert({
    ...parsed.data,
    passed,
    created_by: context.user.email ?? "admin",
  });

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: parsed.data.candidate_id,
    action: "assessment_recorded",
    performedBy: context.user.email ?? "admin",
    details: { title: parsed.data.title, score_percent: parsed.data.score_percent, passed },
  });

  revalidateCandidate(parsed.data.candidate_id);
  return { success: true };
}

export async function addCandidateNoteAction(candidateId: string, note: string, isPinned = false) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate" };
  if (!note.trim()) return { error: "Note cannot be empty" };

  const { error } = await context.supabase.from("candidate_notes").insert({
    candidate_id: candidateId,
    author_email: context.user.email ?? "admin",
    note: note.trim(),
    is_pinned: isPinned,
  });

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: candidateId,
    action: "note_added",
    performedBy: context.user.email ?? "admin",
  });

  revalidateCandidate(candidateId);
  return { success: true };
}

export async function scheduleInterviewAction(payload: Record<string, unknown>) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = interviewSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid interview" };

  const { data, error } = await context.supabase
    .from("interviews")
    .insert({
      ...parsed.data,
      job_id: parsed.data.job_id || null,
      application_id: parsed.data.application_id || null,
      created_by: context.user.email ?? "admin",
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "interview",
    entityId: data.id,
    action: "scheduled",
    performedBy: context.user.email ?? "admin",
    details: { candidate_id: parsed.data.candidate_id, scheduled_at: parsed.data.scheduled_at },
  });

  revalidateCandidate(parsed.data.candidate_id);
  revalidatePath("/dashboard/schedule");
  return { success: true };
}

export async function updateComplianceAction(
  candidateId: string,
  payload: {
    compliance_good_conduct_status: string;
    compliance_medical_status: string;
    references_verified: boolean;
    consent_privacy: boolean;
  },
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate" };

  const { error } = await context.supabase
    .from("candidates")
    .update({
      compliance_good_conduct_status: payload.compliance_good_conduct_status,
      compliance_medical_status: payload.compliance_medical_status,
      references_verified: payload.references_verified,
      consent_privacy: payload.consent_privacy,
      consent_recorded_at: payload.consent_privacy ? new Date().toISOString() : null,
    })
    .eq("id", candidateId);

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "candidate",
    entityId: candidateId,
    action: "compliance_updated",
    performedBy: context.user.email ?? "admin",
    details: payload,
  });

  revalidateCandidate(candidateId);
  return { success: true };
}

export async function addTrainingRecordAction(
  candidateId: string,
  payload: {
    module_name: string;
    cohort?: string;
    status: "enrolled" | "in_progress" | "completed";
    completion_percent: number;
    trainer?: string;
    notes?: string;
  },
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(candidateId).success) return { error: "Invalid candidate" };
  if (!payload.module_name.trim()) return { error: "Module name is required" };

  const { error } = await context.supabase.from("training_records").insert({
    candidate_id: candidateId,
    module_name: payload.module_name.trim(),
    cohort: payload.cohort?.trim() || null,
    status: payload.status,
    completion_percent: Math.min(100, Math.max(0, Number(payload.completion_percent) || 0)),
    completed_at: payload.status === "completed" ? new Date().toISOString().slice(0, 10) : null,
    trainer: payload.trainer?.trim() || null,
    notes: payload.notes?.trim() || null,
  });

  if (error) return { error: error.message };
  revalidateCandidate(candidateId);
  revalidatePath("/dashboard/training");
  return { success: true };
}

export async function logCommunicationAction(payload: Record<string, unknown>) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = communicationSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid message" };

  let deliveryStatus: "logged" | "sent" | "failed" = "logged";
  // Optional Resend integration if RESEND_API_KEY + RESEND_FROM_EMAIL are configured
  if (
    parsed.data.channel === "email" &&
    parsed.data.recipient &&
    process.env.RESEND_API_KEY &&
    process.env.RESEND_FROM_EMAIL
  ) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL,
          to: [parsed.data.recipient],
          subject: parsed.data.subject || "UtuCrest Global Workforce",
          text: parsed.data.body,
        }),
      });
      deliveryStatus = res.ok ? "sent" : "failed";
    } catch {
      deliveryStatus = "failed";
    }
  }

  const { data, error } = await context.supabase
    .from("communications")
    .insert({
      ...parsed.data,
      candidate_id: parsed.data.candidate_id || null,
      employer_id: parsed.data.employer_id || null,
      status: deliveryStatus,
      sent_by: context.user.email ?? "admin",
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "communication",
    entityId: data.id,
    action: `${parsed.data.channel}_${deliveryStatus}`,
    performedBy: context.user.email ?? "admin",
    details: { candidate_id: parsed.data.candidate_id, recipient: parsed.data.recipient },
  });

  if (parsed.data.candidate_id) revalidateCandidate(parsed.data.candidate_id);
  revalidatePath("/dashboard/messages");
  return { success: true, deliveryStatus };
}

export async function createPlacementAction(payload: Record<string, unknown>) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = placementSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid placement" };

  const { data, error } = await context.supabase
    .from("placements")
    .insert(parsed.data)
    .select("id")
    .single();

  if (error) return { error: error.message };

  await context.supabase
    .from("candidates")
    .update({ status: "placed" })
    .eq("id", parsed.data.candidate_id);

  await logAuditEvent(context.supabase, {
    entityType: "placement",
    entityId: data.id,
    action: "created",
    performedBy: context.user.email ?? "admin",
    details: { employer: parsed.data.employer_name, corridor: parsed.data.corridor },
  });

  revalidateCandidate(parsed.data.candidate_id);
  revalidatePath("/dashboard/training");
  return { success: true };
}

export async function addWelfareCheckinAction(payload: {
  placement_id: string;
  candidate_id: string;
  checkin_date: string;
  channel: string;
  wellbeing_status: "good" | "needs_support" | "urgent_escalation";
  summary: string;
}) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(payload.placement_id).success) return { error: "Invalid placement" };
  if (!payload.summary.trim()) return { error: "Summary is required" };

  const { error } = await context.supabase.from("welfare_checkins").insert({
    placement_id: payload.placement_id,
    candidate_id: payload.candidate_id,
    checkin_date: payload.checkin_date,
    channel: payload.channel,
    wellbeing_status: payload.wellbeing_status,
    summary: payload.summary.trim(),
    recorded_by: context.user.email ?? "admin",
  });

  if (error) return { error: error.message };

  if (payload.wellbeing_status === "urgent_escalation") {
    await context.supabase
      .from("placements")
      .update({ grievance_flag: true, grievance_notes: payload.summary.trim() })
      .eq("id", payload.placement_id);
  }

  revalidateCandidate(payload.candidate_id);
  revalidatePath("/dashboard/training");
  return { success: true };
}
