import Link from "next/link";
import { AlertTriangle, BookOpenCheck, CheckCircle2, HeartHandshake, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { unwrapRelation } from "@/lib/audit";
import { formatDateKE } from "@/lib/kenya";

export default async function TrainingAndWelfarePage() {
  const { supabase } = await requireAdmin();

  const [trainingRes, placementsRes, checkinsRes] = await Promise.all([
    supabase
      .from("training_records")
      .select("*, candidates(id, first_name, last_name, current_title)")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("placements")
      .select("*, candidates(id, first_name, last_name, phone)")
      .order("deployment_date", { ascending: false })
      .limit(100),
    supabase
      .from("welfare_checkins")
      .select("*, candidates(id, first_name, last_name)")
      .order("checkin_date", { ascending: false })
      .limit(50),
  ]);

  const training = trainingRes.error ? [] : (trainingRes.data ?? []);
  const placements = placementsRes.error ? [] : (placementsRes.data ?? []);
  const checkins = checkinsRes.error ? [] : (checkinsRes.data ?? []);

  const grievances = placements.filter((p) => p.grievance_flag);
  const eorWorkers = placements.filter((p) => p.employment_model === "outsourced_eor");

  return (
    <div className="space-y-7">
      <header>
        <p className="eyebrow text-deep-teal">Readiness, EOR & Care</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
          Training & Post-Deployment Welfare
        </h1>
        <p className="mt-1 text-sm text-charcoal/70">
          Monitor worker-readiness cohorts, Kenyan EOR payroll compliance (PAYE, NSSF, AHL, WIBA), and post-deployment welfare check-ins.
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="admin-card p-5">
          <p className="text-xs text-charcoal/65">Training Enrollments</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{training.length}</p>
        </div>
        <div className="admin-card p-5">
          <p className="text-xs text-charcoal/65">Active Deployments</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">
            {placements.filter((p) => p.status === "active").length}
          </p>
        </div>
        <div className="admin-card p-5">
          <p className="text-xs text-charcoal/65">Outsourced (EOR) Workers</p>
          <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{eorWorkers.length}</p>
        </div>
        <div className="admin-card p-5">
          <p className="text-xs text-charcoal/65">Active Grievance Flags</p>
          <p className={`mt-1 text-2xl font-semibold tabular-nums ${grievances.length ? "text-terracotta" : "text-emerald-700"}`}>
            {grievances.length}
          </p>
        </div>
      </section>

      {grievances.length > 0 && (
        <section className="admin-card border-l-4 border-l-terracotta p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-terracotta">
            <AlertTriangle className="size-4" /> Priority Welfare Grievances
          </h2>
          <ul className="space-y-2 text-sm">
            {grievances.map((g) => {
              const cand = unwrapRelation(g.candidates);
              return (
                <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-terracotta/5 p-3">
                  <div>
                    <Link href={`/dashboard/candidates/${g.candidate_id}`} className="font-semibold text-ink hover:underline">
                      {cand ? `${cand.first_name} ${cand.last_name}` : "Worker"}
                    </Link>{" "}
                    · {g.employer_name} ({g.corridor})
                    {g.grievance_notes && <p className="mt-1 text-xs text-charcoal/80">{g.grievance_notes}</p>}
                  </div>
                  <Link href={`/dashboard/candidates/${g.candidate_id}`} className="text-xs font-semibold text-deep-teal hover:underline">
                    Open profile →
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Placements & EOR Compliance */}
        <section className="admin-card overflow-hidden">
          <div className="flex items-center gap-2 border-b px-5 py-4">
            <ShieldCheck className="size-5 text-deep-teal" />
            <h2 className="font-semibold text-ink">Deployments & EOR Statutory Compliance</h2>
          </div>
          {placements.length ? (
            <ul className="divide-y divide-border">
              {placements.map((pl) => {
                const cand = unwrapRelation(pl.candidates);
                return (
                  <li key={pl.id} className="p-4 space-y-2 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link href={`/dashboard/candidates/${pl.candidate_id}`} className="font-semibold text-ink hover:text-deep-teal">
                          {cand ? `${cand.first_name} ${cand.last_name}` : "Worker"}
                        </Link>
                        <p className="text-xs text-charcoal/70">
                          {pl.role_title} · {pl.employer_name} · {pl.corridor}
                        </p>
                      </div>
                      <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                        {pl.employment_model.replace(/_/g, " ")}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px] text-charcoal/75">
                      <span>Deployed: {formatDateKE(pl.deployment_date)}</span>
                      {pl.zero_fee_confirmed && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="size-3" /> Zero-fee
                        </span>
                      )}
                      {pl.employment_model === "outsourced_eor" && (
                        <span>
                          PAYE: <strong>{pl.payroll_paye_status}</strong> · NSSF: <strong>{pl.payroll_nssf_status}</strong> · AHL: <strong>{pl.payroll_ahl_status}</strong> · WIBA: <strong>{pl.payroll_wiba_status}</strong>
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-8 text-center text-sm text-charcoal/60">
              No placements recorded yet. Record placements from any candidate&apos;s Placement & Welfare tab.
            </p>
          )}
        </section>

        {/* Worker Readiness Training */}
        <section className="admin-card overflow-hidden">
          <div className="flex items-center gap-2 border-b px-5 py-4">
            <BookOpenCheck className="size-5 text-deep-teal" />
            <h2 className="font-semibold text-ink">Worker-Readiness Training</h2>
          </div>
          {training.length ? (
            <ul className="divide-y divide-border">
              {training.map((tr) => {
                const cand = unwrapRelation(tr.candidates);
                return (
                  <li key={tr.id} className="flex items-center justify-between gap-3 p-4 text-sm">
                    <div className="min-w-0">
                      <Link href={`/dashboard/candidates/${tr.candidate_id}`} className="font-semibold text-ink hover:text-deep-teal">
                        {cand ? `${cand.first_name} ${cand.last_name}` : "Candidate"}
                      </Link>
                      <p className="text-xs text-charcoal/70">
                        {tr.module_name} {tr.cohort ? `· ${tr.cohort}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-deep-teal/10 px-2.5 py-0.5 text-xs font-semibold text-deep-teal">
                      {tr.completion_percent}% ({tr.status.replace(/_/g, " ")})
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-8 text-center text-sm text-charcoal/60">
              No training modules tracked yet. Enroll candidates from their Readiness & Compliance tab.
            </p>
          )}
        </section>
      </div>

      {/* Recent Welfare Check-ins */}
      <section className="admin-card overflow-hidden">
        <div className="flex items-center gap-2 border-b px-5 py-4">
          <HeartHandshake className="size-5 text-deep-teal" />
          <h2 className="font-semibold text-ink">Recent Post-Deployment Welfare Check-ins</h2>
        </div>
        {checkins.length ? (
          <ul className="divide-y divide-border">
            {checkins.map((ch) => {
              const cand = unwrapRelation(ch.candidates);
              return (
                <li key={ch.id} className="flex flex-wrap items-start justify-between gap-3 p-4 text-sm">
                  <div>
                    <Link href={`/dashboard/candidates/${ch.candidate_id}`} className="font-semibold text-ink hover:text-deep-teal">
                      {cand ? `${cand.first_name} ${cand.last_name}` : "Worker"}
                    </Link>
                    <p className="mt-0.5 text-xs text-charcoal/80">{ch.summary}</p>
                  </div>
                  <div className="text-right text-xs">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                        ch.wellbeing_status === "good"
                          ? "bg-emerald-500/15 text-emerald-700"
                          : ch.wellbeing_status === "needs_support"
                          ? "bg-golden-sand/25 text-ink"
                          : "bg-terracotta/15 text-terracotta"
                      }`}
                    >
                      {ch.wellbeing_status.replace(/_/g, " ")}
                    </span>
                    <p className="mt-1 text-charcoal/55">{formatDateKE(ch.checkin_date)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-8 text-center text-sm text-charcoal/60">No welfare check-ins logged yet.</p>
        )}
      </section>
    </div>
  );
}
