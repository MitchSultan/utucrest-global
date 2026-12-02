import { SettingsClient } from "@/components/dashboard/SettingsClient";
import { requireAdmin } from "@/lib/admin";

export default async function SettingsPage() {
  const { supabase, user } = await requireAdmin();

  const [templatesRes, settingsRes] = await Promise.all([
    supabase.from("email_templates").select("*").order("name"),
    supabase.from("site_settings").select("*").order("key"),
  ]);

  return (
    <SettingsClient
      email={user.email ?? ""}
      templates={templatesRes.error ? [] : (templatesRes.data ?? [])}
      siteSettings={settingsRes.error ? [] : (settingsRes.data ?? [])}
    />
  );
}
