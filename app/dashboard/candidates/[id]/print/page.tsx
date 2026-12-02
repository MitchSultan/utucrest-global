import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintProfileButton } from "@/components/dashboard/PrintProfileButton";
import { requireAdmin } from "@/lib/admin";
import { isUuid } from "@/lib/audit";
import { formatDateKE, formatKES } from "@/lib/kenya";

export default async function CandidatePrintProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { supabase } = await requireAdmin();
  const { data: candidate, error } = await supabase
    .from("candidates")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !candidate) notFound();

  const [skillsRes, certsRes, expRes, eduRes, evalsRes] = await Promise.all([
    supabase.from("candidate_skills").select("*").eq("candidate_id", id),
    supabase.from("candidate_certifications").select("*").eq("candidate_id", id),
    supabase.from("candidate_experience").select("*").eq("candidate_id", id).order("start_date", { ascending: false }),
    supabase.from("candidate_education").select("*").eq("candidate_id", id).order("end_year", { ascending: false }),
    supabase.from("candidate_evaluations").select("overall_score").eq("candidate_id", id),
  ]);

  const evals = evalsRes.error ? [] : (evalsRes.data ?? []);
  const avgScore = evals.length
    ? (evals.reduce((s, e) => s + Number(e.overall_score), 0) / evals.length).toFixed(1)
    : null;

  return (
    <div className="mx-auto max-w-4xl space-y-6 bg-white p-6 text-ink print:p-0">
      <div className="flex items-center justify-between border-b pb-4 print:hidden">
        <Link href={`/dashboard/candidates/${id}`} className="text-sm font-medium text-deep-teal hover:underline">
          ← Back to profile
        </Link>
        <PrintProfileButton />
      </div>

      <header className="border-b-2 border-deep-teal pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-deep-teal">
              UtuCrest Global Workforce · Candidate Dossier
            </p>
            <h1 className="mt-1 text-3xl font-bold text-ink">
              {candidate.first_name} {candidate.last_name}
            </h1>
            <p className="mt-1 text-base font-medium text-charcoal/80">
              {candidate.current_title || "Candidate Profile"} · {candidate.county || candidate.location || "Kenya"}
            </p>
          </div>
          <div className="text-right text-xs text-charcoal/75 space-y-0.5">
            <p>{candidate.email}</p>
            <p>{candidate.phone}</p>
            <p>Prepared: {formatDateKE(new Date())}</p>
            {avgScore && <p className="font-semibold text-deep-teal">UtuCrest Score: {avgScore} / 5.0</p>}
          </div>
        </div>
      </header>

      <section>
        <h2 className="text-xs font-bold uppercase tracking-wider text-deep-teal">Executive Summary</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-charcoal/90">
          {candidate.professional_summary || "No summary provided."}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-mist/40 p-3 text-xs sm:grid-cols-4">
          <div><span className="text-charcoal/60">Experience:</span> <strong>{candidate.years_experience ?? "N/A"} yrs</strong></div>
          <div><span className="text-charcoal/60">Workforce tier:</span> <strong>{candidate.skill_level || "N/A"}</strong></div>
          <div><span className="text-charcoal/60">Availability:</span> <strong>{candidate.availability || "N/A"}</strong></div>
          <div>
            <span className="text-charcoal/60">Expected salary:</span>{" "}
            <strong>{candidate.salary_expectation_min ? formatKES(candidate.salary_expectation_min) : "Negotiable"}</strong>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-xs font-bold uppercase tracking-wider text-deep-teal">Skills & Languages</h2>
        <p className="mt-2 text-sm">
          <strong>Skills:</strong>{" "}
          {skillsRes.data?.length ? skillsRes.data.map((s) => s.skill_name).join(" · ") : "Not provided"}
        </p>
        <p className="mt-1 text-sm">
          <strong>Languages:</strong>{" "}
          {candidate.languages?.length ? candidate.languages.join(" · ") : "Not provided"}
        </p>
      </section>

      <section>
        <h2 className="text-xs font-bold uppercase tracking-wider text-deep-teal">Work Experience</h2>
        {expRes.data?.length ? (
          <ul className="mt-2 space-y-3">
            {expRes.data.map((exp) => (
              <li key={exp.id} className="border-l-2 border-deep-teal/40 pl-3 text-sm">
                <p className="font-semibold">{exp.title} — {exp.company}</p>
                <p className="text-xs text-charcoal/65">
                  {exp.start_date ? formatDateKE(exp.start_date) : ""} – {exp.is_current ? "Present" : exp.end_date ? formatDateKE(exp.end_date) : ""}
                </p>
                {exp.description && <p className="mt-1 text-xs text-charcoal/85">{exp.description}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-charcoal/60">Not provided</p>
        )}
      </section>

      <section>
        <h2 className="text-xs font-bold uppercase tracking-wider text-deep-teal">Education & Certifications</h2>
        {eduRes.data?.length ? (
          <ul className="mt-2 space-y-1.5 text-sm">
            {eduRes.data.map((edu) => (
              <li key={edu.id}>
                <strong>{edu.degree}</strong> — {edu.institution} ({edu.start_year || "—"}–{edu.is_current ? "Present" : edu.end_year || "—"})
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-charcoal/60">Not provided</p>
        )}
        {!certsRes.error && certsRes.data?.length ? (
          <ul className="mt-2 space-y-1 text-sm">
            {certsRes.data.map((c) => (
              <li key={c.id}>• {c.name} ({c.issuing_body || "Accredited"} · {c.credential_status})</li>
            ))}
          </ul>
        ) : null}
      </section>

      <footer className="border-t pt-4 text-[11px] text-charcoal/65">
        Presented by UtuCrest Global Workforce (NEA Accredited, Nairobi). Ethical placement: zero fees charged to candidates; no original documents retained.
      </footer>
    </div>
  );
}
