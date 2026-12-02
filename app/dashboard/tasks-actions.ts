"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminContext } from "@/lib/admin";
import { logAuditEvent } from "@/lib/audit";
import { uuidSchema } from "@/lib/zod-schemas";

const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Task title is required").max(200),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
});

export async function createTaskAction(formData: FormData) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = createTaskSchema.safeParse({
    title: formData.get("title")?.toString() || "",
    due_date: formData.get("due_date")?.toString() || "",
    priority: formData.get("priority")?.toString() || "medium",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid task" };
  }

  const { data, error } = await context.supabase
    .from("follow_up_tasks")
    .insert({
      title: parsed.data.title,
      due_date: parsed.data.due_date || null,
      priority: parsed.data.priority,
      assigned_to: context.user.email ?? null,
    })
    .select("id")
    .single();

  if (error) {
    return { error: "Could not save task. Ensure latest migration is applied." };
  }

  await logAuditEvent(context.supabase, {
    entityType: "task",
    entityId: data.id,
    action: "created",
    performedBy: context.user.email ?? "admin",
    details: { title: parsed.data.title },
  });

  revalidatePath("/dashboard");
  return { success: true };
}

export async function toggleTaskAction(taskId: string, isCompleted: boolean) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  const idCheck = uuidSchema.safeParse(taskId);
  if (!idCheck.success) return { error: "Invalid task ID" };

  const { error } = await context.supabase
    .from("follow_up_tasks")
    .update({ is_completed: isCompleted })
    .eq("id", taskId);

  if (error) return { error: error.message };

  revalidatePath("/dashboard");
  return { success: true };
}
