import { CandidatesDirectoryClient, type CandidateDirectoryRow } from "@/components/dashboard/CandidatesDirectoryClient";
import { requireAdmin } from "@/lib/admin";
import type { DbCandidate } from "@/lib/database.types";

const PAGE_SIZE = 20;

export default async function CandidatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();

  const str = (key: string) => {
    const val = sp[key];
    return typeof val === "string" ? val.trim() : "";
  };

  const q = str("q");
  const status = str("status");
  const skill = str("skill");
  const expMin = str("expMin");
  const expMax = str("expMax");
  const county = str("county");
  const destination = str("destination");
  const availability = str("availability");
  const language = str("language");
  const tag = str("tag");
  const source = str("source");
  const dateFrom = str("dateFrom");
  const dateTo = str("dateTo");
  const shortlisted = str("shortlisted") === "1";
  const archived = str("archived") === "1";
  const sort = ["created_at", "first_name", "years_experience", "rating"].includes(str("sort"))
    ? str("sort")
    : "created_at";
  const dir = str("dir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number(str("page") || "1") || 1);
  const openAddOnMount = str("new") === "1";

  // If filtering by skill, resolve matching candidate IDs first to avoid N+1
  let skillCandidateIds: string[] | null = null;
  if (skill) {
    const { data: skillMatches } = await supabase
      .from("candidate_skills")
      .select("candidate_id")
      .ilike("skill_name", `%${skill}%`);
    skillCandidateIds = Array.from(new Set((skillMatches ?? []).map((s) => s.candidate_id)));
  }

  let query = supabase
    .from("candidates")
    .select("*", { count: "exact" });

  if (!archived) {
    query = query.or("is_archived.is.null,is_archived.eq.false");
  }
  if (status) query = query.eq("status", status);
  if (shortlisted) query = query.eq("is_shortlisted", true);
  if (county) query = query.or(`county.ilike.%${county}%,location.ilike.%${county}%`);
  if (destination) query = query.contains("destination_preference", [destination]);
  if (availability) query = query.ilike("availability", `%${availability}%`);
  if (language) query = query.contains("languages", [language]);
  if (tag) query = query.contains("tags", [tag]);
  if (source) query = query.eq("source", source);
  if (expMin) query = query.gte("years_experience", Number(expMin));
  if (expMax) query = query.lte("years_experience", Number(expMax));
  if (dateFrom) query = query.gte("created_at", `${dateFrom}T00:00:00Z`);
  if (dateTo) query = query.lte("created_at", `${dateTo}T23:59:59Z`);

  if (q) {
    const safeQ = q.replace(/[%_,]/g, "");
    const { data: skillHits } = await supabase
      .from("candidate_skills")
      .select("candidate_id")
      .ilike("skill_name", `%${safeQ}%`);
    const hitIds = (skillHits ?? []).map((s) => s.candidate_id);

    if (hitIds.length > 0) {
      query = query.or(
        `first_name.ilike.%${safeQ}%,last_name.ilike.%${safeQ}%,email.ilike.%${safeQ}%,phone.ilike.%${safeQ}%,current_title.ilike.%${safeQ}%,id.in.(${hitIds.join(",")})`,
      );
    } else {
      query = query.or(
        `first_name.ilike.%${safeQ}%,last_name.ilike.%${safeQ}%,email.ilike.%${safeQ}%,phone.ilike.%${safeQ}%,current_title.ilike.%${safeQ}%`,
      );
    }
  }

  if (skillCandidateIds !== null) {
    if (skillCandidateIds.length === 0) {
      return (
        <CandidatesDirectoryClient
          rows={[]}
          totalCount={0}
          page={page}
          pageSize={PAGE_SIZE}
          openAddOnMount={openAddOnMount}
          initialFilters={{
            q, status, skill, expMin, expMax, county, destination,
            availability, language, tag, source, dateFrom, dateTo,
            shortlisted, archived, sort, dir,
          }}
        />
      );
    }
    query = query.in("id", skillCandidateIds);
  }

  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const { data: candidatesData, count, error } = await query
    .order(sort, { ascending: dir === "asc", nullsFirst: false })
    .range(from, to);

  // Fallback gracefully if new columns aren't migrated yet
  let candidates: DbCandidate[] = candidatesData ?? [];
  let totalCount = count ?? 0;

  if (error) {
    console.warn("Candidates filter fallback:", error.message);
    const fallback = await supabase
      .from("candidates")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, to);
    candidates = (fallback.data ?? []) as DbCandidate[];
    totalCount = fallback.count ?? 0;
  }

  const ids = candidates.map((c) => c.id);
  const [skillsRes, evalsRes] = ids.length
    ? await Promise.all([
        supabase.from("candidate_skills").select("candidate_id, skill_name").in("candidate_id", ids),
        supabase.from("candidate_evaluations").select("candidate_id, overall_score").in("candidate_id", ids),
      ])
    : [{ data: [] }, { data: [], error: null }];

  const skillsByCandidate = new Map<string, string[]>();
  for (const s of skillsRes.data ?? []) {
    const arr = skillsByCandidate.get(s.candidate_id) ?? [];
    arr.push(s.skill_name);
    skillsByCandidate.set(s.candidate_id, arr);
  }

  const evalsByCandidate = new Map<string, number[]>();
  for (const e of evalsRes.data ?? []) {
    const arr = evalsByCandidate.get(e.candidate_id) ?? [];
    arr.push(Number(e.overall_score));
    evalsByCandidate.set(e.candidate_id, arr);
  }

  const rows: CandidateDirectoryRow[] = candidates.map((c) => {
    const evals = evalsByCandidate.get(c.id) ?? [];
    const evalAvg = evals.length
      ? evals.reduce((sum, score) => sum + score, 0) / evals.length
      : null;
    return {
      ...c,
      skills: skillsByCandidate.get(c.id) ?? [],
      evalAvg,
      evalCount: evals.length,
    };
  });

  return (
    <CandidatesDirectoryClient
      rows={rows}
      totalCount={totalCount}
      page={page}
      pageSize={PAGE_SIZE}
      openAddOnMount={openAddOnMount}
      initialFilters={{
        q, status, skill, expMin, expMax, county, destination,
        availability, language, tag, source, dateFrom, dateTo,
        shortlisted, archived, sort, dir,
      }}
    />
  );
}
