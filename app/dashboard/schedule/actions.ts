"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminContext } from "@/lib/admin";
import { logAuditEvent } from "@/lib/audit";
import { uuidSchema } from "@/lib/zod-schemas";

const updateInterviewSchema = z.object({
  id: uuidSchema,
  status: z.enum(["scheduled", "completed", "cancelled", "no_show", "rescheduled"]),
  rating: z.coerce.number().int().min(1).max(5).optional().nullable(),
  feedback: z.string().trim().max(2000).optional().nullable(),
});

export async function updateInterviewFeedbackAction(payload: Record<string, unknown>) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = updateInterviewSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid update" };

  const { data, error } = await context.supabase
    .from("interviews")
    .update({
      status: parsed.data.status,
      rating: parsed.data.rating ?? null,
      feedback: parsed.data.feedback || null,
    })
    .eq("id", parsed.data.id)
    .select("candidate_id")
    .single();

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "interview",
    entityId: parsed.data.id,
    action: `status_${parsed.data.status}`,
    performedBy: context.user.email ?? "admin",
    details: { rating: parsed.data.rating },
  });

  revalidatePath("/dashboard/schedule");
  revalidatePath("/dashboard");
  if (data?.candidate_id) revalidatePath(`/dashboard/candidates/${data.candidate_id}`);
  return { success: true };
}
