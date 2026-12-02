import { HistoryClient } from "@/components/dashboard/HistoryClient";
import { requireAdmin } from "@/lib/admin";

export default async function HistoryPage() {
  const { supabase } = await requireAdmin();
  const { data: logs, error } = await supabase
    .from("activity_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  return <HistoryClient logs={error ? [] : (logs ?? [])} />;
}
