import {
  MessagesClient,
  type CommunicationInboxRow,
} from "@/components/dashboard/MessagesClient";
import { requireAdmin } from "@/lib/admin";
import { unwrapRelation } from "@/lib/audit";

export default async function MessagesPage() {
  const { supabase } = await requireAdmin();

  const [commsRes, candidatesRes, templatesRes] = await Promise.all([
    supabase
      .from("communications")
      .select("*, candidates(first_name, last_name, email, phone)")
      .order("created_at", { ascending: false })
      .limit(150),
    supabase
      .from("candidates")
      .select("id, first_name, last_name, email, phone")
      .order("created_at", { ascending: false })
      .limit(150),
    supabase.from("email_templates").select("*").order("name"),
  ]);

  const messages: CommunicationInboxRow[] = commsRes.error
    ? []
    : (commsRes.data ?? []).map((row) => {
        const cand = unwrapRelation(row.candidates);
        return {
          ...row,
          candidateName: cand ? `${cand.first_name} ${cand.last_name}` : null,
          candidatePhone: cand?.phone ?? null,
          candidateEmail: cand?.email ?? null,
        };
      });

  const emailConfigured = Boolean(
    process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL,
  );

  return (
    <MessagesClient
      messages={messages}
      candidatesList={candidatesRes.data ?? []}
      templates={templatesRes.error ? [] : (templatesRes.data ?? [])}
      emailConfigured={emailConfigured}
    />
  );
}
