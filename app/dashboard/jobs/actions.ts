"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminContext } from "@/lib/admin";
import { logAuditEvent } from "@/lib/audit";
import type { JobStatus } from "@/lib/database.types";
import { applicationStatusValues, uuidSchema } from "@/lib/zod-schemas";

export async function toggleJobPromoteAction(
  jobId: string,
  field: "is_featured" | "is_urgent",
  value: boolean,
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(jobId).success) return { error: "Invalid job ID" };

  const { error } = await context.supabase
    .from("jobs")
    .update({ [field]: value })
    .eq("id", jobId);

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "job",
    entityId: jobId,
    action: value ? `promoted_${field}` : `unpromoted_${field}`,
    performedBy: context.user.email ?? "admin",
  });

  revalidatePath("/dashboard/jobs");
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/jobs");
  return { success: true };
}

export async function updateJobStatusAction(jobId: string, status: JobStatus) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(jobId).success) return { error: "Invalid job ID" };

  const updatePayload: Record<string, unknown> = { status };
  if (status === "filled") updatePayload.filled_at = new Date().toISOString();

  const { error } = await context.supabase
    .from("jobs")
    .update(updatePayload)
    .eq("id", jobId);

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "job",
    entityId: jobId,
    action: "status_changed",
    performedBy: context.user.email ?? "admin",
    details: { status },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/jobs");
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/jobs");
  return { success: true };
}

export async function duplicateJobAction(jobId: string) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(jobId).success) return { error: "Invalid job ID" };

  const { data: source, error: fetchError } = await context.supabase
    .from("jobs")
    .select("*")
    .eq("id", jobId)
    .maybeSingle();

  if (fetchError || !source) return { error: "Job not found" };

  const suffix = Math.random().toString(36).slice(2, 6);
  const { data: created, error } = await context.supabase
    .from("jobs")
    .insert({
      slug: `${source.slug}-copy-${suffix}`,
      title: `${source.title} (Copy)`,
      employer: source.employer,
      sector_id: source.sector_id,
      sector_name: source.sector_name,
      location: source.location,
      employment_type: source.employment_type,
      salary_min: source.salary_min,
      salary_max: source.salary_max,
      salary_currency: source.salary_currency,
      posted_date: new Date().toISOString().slice(0, 10),
      closing_date: source.closing_date,
      summary: source.summary,
      responsibilities: source.responsibilities,
      requirements: source.requirements,
      benefits: source.benefits,
      candidate_notes: source.candidate_notes,
      status: "draft",
      is_featured: false,
      is_urgent: false,
      destination_corridor: source.destination_corridor ?? "Kenya",
      required_skills: source.required_skills ?? [],
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "job",
    entityId: created.id,
    action: "duplicated",
    performedBy: context.user.email ?? "admin",
    details: { from_job_id: jobId },
  });

  revalidatePath("/dashboard/jobs");
  return { success: true, id: created.id };
}

export async function updateApplicationStageAction(
  applicationId: string,
  status: (typeof applicationStatusValues)[number],
) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(applicationId).success) return { error: "Invalid application ID" };
  if (!z.enum(applicationStatusValues).safeParse(status).success) return { error: "Invalid stage" };

  const { data: updated, error } = await context.supabase
    .from("job_applications")
    .update({
      status,
      reviewed_at: new Date().toISOString(),
      stage_updated_at: new Date().toISOString(),
    })
    .eq("id", applicationId)
    .select("id, job_id, candidate_id")
    .maybeSingle();

  if (error) return { error: error.message };
  if (!updated) return { error: "Application not found" };

  await logAuditEvent(context.supabase, {
    entityType: "application",
    entityId: applicationId,
    action: "stage_changed",
    performedBy: context.user.email ?? "admin",
    details: { status, job_id: updated.job_id, candidate_id: updated.candidate_id },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/applications");
  revalidatePath("/dashboard/pipeline");
  revalidatePath(`/dashboard/jobs/${updated.job_id}`);
  revalidatePath(`/dashboard/candidates/${updated.candidate_id}`);
  return { success: true };
}
