import { NextResponse, type NextRequest } from "next/server";
import { getAdminContext } from "@/lib/admin";

export async function GET(request: NextRequest) {
  const context = await getAdminContext();
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) {
    return NextResponse.json({ candidates: [], jobs: [], employers: [] });
  }

  const safePattern = `%${query.replace(/[%_]/g, "")}%`;
  const { supabase } = context;

  const [candidatesRes, jobsRes, employersRes] = await Promise.all([
    supabase
      .from("candidates")
      .select("id, first_name, last_name, email, current_title, status")
      .or(
        `first_name.ilike.${safePattern},last_name.ilike.${safePattern},email.ilike.${safePattern},phone.ilike.${safePattern},current_title.ilike.${safePattern}`,
      )
      .limit(6),
    supabase
      .from("jobs")
      .select("id, title, employer, location, status")
      .or(`title.ilike.${safePattern},employer.ilike.${safePattern},location.ilike.${safePattern}`)
      .limit(5),
    supabase
      .from("employers")
      .select("id, name, sector, corridor, status")
      .or(`name.ilike.${safePattern},sector.ilike.${safePattern},contact_name.ilike.${safePattern}`)
      .limit(5),
  ]);

  return NextResponse.json({
    candidates: candidatesRes.data ?? [],
    jobs: jobsRes.data ?? [],
    employers: employersRes.data ?? [],
  });
}
