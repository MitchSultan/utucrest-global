"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminContext } from "@/lib/admin";
import { logAuditEvent } from "@/lib/audit";

const templateSchema = z.object({
  key: z.string().trim().min(1).max(80),
  subject: z.string().trim().min(1, "Subject is required").max(250),
  body: z.string().trim().min(1, "Body is required").max(8000),
});

export async function updateEmailTemplateAction(payload: {
  key: string;
  subject: string;
  body: string;
}) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = templateSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid template" };

  const { error } = await context.supabase
    .from("email_templates")
    .update({
      subject: parsed.data.subject,
      body: parsed.data.body,
      updated_at: new Date().toISOString(),
    })
    .eq("key", parsed.data.key);

  if (error) return { error: error.message };

  await logAuditEvent(context.supabase, {
    entityType: "email_template",
    entityId: "00000000-0000-0000-0000-000000000000",
    action: `updated_${parsed.data.key}`,
    performedBy: context.user.email ?? "admin",
  });

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/messages");
  return { success: true };
}

export async function updateSiteSettingAction(key: string, value: string) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!key.trim()) return { error: "Invalid key" };

  const { error } = await context.supabase
    .from("site_settings")
    .upsert({ key: key.trim(), value, updated_at: new Date().toISOString() });

  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  return { success: true };
}
