import { DashboardShell, type ShellNotifications } from "@/components/dashboard/DashboardShell";
import { requireAdmin } from "@/lib/admin";
import { getNairobiDayBounds } from "@/lib/kenya";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { supabase, user } = await requireAdmin();
  const { startIso, endIso } = getNairobiDayBounds();

  const [
    unreviewedCandidatesRes,
    newInquiriesRes,
    todayInterviewsRes,
    grievancesRes,
    recentCandidatesRes,
    recentInquiriesRes,
  ] = await Promise.all([
    supabase
      .from("candidates")
      .select("id", { count: "exact", head: true })
      .eq("status", "registered"),
    supabase
      .from("inquiries")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
    supabase
      .from("interviews")
      .select("id", { count: "exact", head: true })
      .eq("status", "scheduled")
      .gte("scheduled_at", startIso)
      .lte("scheduled_at", endIso),
    supabase
      .from("placements")
      .select("id", { count: "exact", head: true })
      .eq("grievance_flag", true),
    supabase
      .from("candidates")
      .select("id, first_name, last_name, current_title, created_at")
      .eq("status", "registered")
      .order("created_at", { ascending: false })
      .limit(3),
    supabase
      .from("inquiries")
      .select("id, name, type, organization, created_at")
      .eq("status", "new")
      .order("created_at", { ascending: false })
      .limit(3),
  ]);

  const notifications: ShellNotifications = {
    unreviewedCandidatesCount: unreviewedCandidatesRes.count ?? 0,
    newInquiriesCount: newInquiriesRes.count ?? 0,
    todayInterviewsCount: todayInterviewsRes.error ? 0 : (todayInterviewsRes.count ?? 0),
    openGrievancesCount: grievancesRes.error ? 0 : (grievancesRes.count ?? 0),
    items: [
      ...(recentCandidatesRes.data ?? []).map((c) => ({
        id: `cand-${c.id}`,
        title: `${c.first_name} ${c.last_name}`,
        subtitle: c.current_title ? `New candidate · ${c.current_title}` : "New talent pool registration",
        href: `/dashboard/candidates/${c.id}`,
        createdAt: c.created_at,
        kind: "candidate" as const,
      })),
      ...(recentInquiriesRes.data ?? []).map((inq) => ({
        id: `inq-${inq.id}`,
        title: inq.organization || inq.name,
        subtitle: `New ${inq.type} inquiry`,
        href: inq.type === "employer" ? "/dashboard/employers" : "/dashboard",
        createdAt: inq.created_at,
        kind: "inquiry" as const,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6),
  };

  return (
    <DashboardShell email={user.email ?? ""} notifications={notifications}>
      {children}
    </DashboardShell>
  );
}
