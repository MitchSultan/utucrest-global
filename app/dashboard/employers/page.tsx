import { EmployersClient } from "@/components/dashboard/EmployersClient";
import { requireAdmin } from "@/lib/admin";

export default async function EmployersPage() {
  const { supabase } = await requireAdmin();

  const [employersRes, inquiriesRes] = await Promise.all([
    supabase.from("employers").select("*").order("created_at", { ascending: false }),
    supabase
      .from("inquiries")
      .select("*")
      .eq("type", "employer")
      .neq("status", "converted")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  return (
    <EmployersClient
      employers={employersRes.error ? [] : (employersRes.data ?? [])}
      employerInquiries={inquiriesRes.data ?? []}
    />
  );
}
