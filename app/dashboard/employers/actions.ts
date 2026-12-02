"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext } from "@/lib/admin";
import { logAuditEvent } from "@/lib/audit";
import { employerSchema, uuidSchema } from "@/lib/zod-schemas";

export async function saveEmployerAction(payload: Record<string, unknown>, employerId?: string) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };

  const parsed = employerSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid employer data" };

  if (employerId) {
    if (!uuidSchema.safeParse(employerId).success) return { error: "Invalid employer ID" };
    const { error } = await context.supabase
      .from("employers")
      .update(parsed.data)
      .eq("id", employerId);
    if (error) return { error: error.message };

    await logAuditEvent(context.supabase, {
      entityType: "employer",
      entityId: employerId,
      action: "updated",
      performedBy: context.user.email ?? "admin",
    });
  } else {
    const { data, error } = await context.supabase
      .from("employers")
      .insert(parsed.data)
      .select("id")
      .single();
    if (error) return { error: error.message };

    await logAuditEvent(context.supabase, {
      entityType: "employer",
      entityId: data.id,
      action: "created",
      performedBy: context.user.email ?? "admin",
      details: { name: parsed.data.name, corridor: parsed.data.corridor },
    });
  }

  revalidatePath("/dashboard/employers");
  return { success: true };
}

export async function convertInquiryToEmployerAction(inquiryId: string) {
  const context = await getAdminContext();
  if (!context) return { error: "Unauthorized" };
  if (!uuidSchema.safeParse(inquiryId).success) return { error: "Invalid inquiry ID" };

  const { data: inquiry, error: fetchError } = await context.supabase
    .from("inquiries")
    .select("*")
    .eq("id", inquiryId)
    .maybeSingle();

  if (fetchError || !inquiry) return { error: "Inquiry not found" };

  const loc = (inquiry.location ?? "").toLowerCase();
  const corridor = loc.includes("europe") || loc.includes("germany") || loc.includes("uk")
    ? "Europe"
    : loc.includes("dubai") || loc.includes("uae") || loc.includes("qatar") || loc.includes("saudi")
    ? "Middle East"
    : loc.includes("asia") || loc.includes("japan") || loc.includes("singapore")
    ? "Asia"
    : "Kenya";

  const { data: created, error } = await context.supabase
    .from("employers")
    .insert({
      name: inquiry.organization || inquiry.name,
      country: corridor === "Kenya" ? "Kenya" : inquiry.location || "International",
      county_or_city: inquiry.location || null,
      corridor,
      service_model: inquiry.hiring_need?.includes("outsourcing") ? "outsourcing_eor" : "recruitment",
      contact_name: inquiry.name,
      contact_email: inquiry.email,
      contact_phone: inquiry.phone,
      status: "lead",
      contract_notes: inquiry.message || inquiry.hiring_need || null,
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  await context.supabase
    .from("inquiries")
    .update({ status: "converted" })
    .eq("id", inquiryId);

  await logAuditEvent(context.supabase, {
    entityType: "employer",
    entityId: created.id,
    action: "converted_from_inquiry",
    performedBy: context.user.email ?? "admin",
    details: { inquiry_id: inquiryId },
  });

  revalidatePath("/dashboard/employers");
  revalidatePath("/dashboard/submissions");
  return { success: true };
}
