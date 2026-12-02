"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { updateApplicationStageAction } from "@/app/dashboard/jobs/actions";
import type { ApplicationStatus } from "@/lib/database.types";
import { formatDateKE } from "@/lib/kenya";

export interface ApplicationRowItem {
  id: string;
  status: ApplicationStatus;
  applied_at: string;
  matchScore: number;
  cv_url: string | null;
  candidate: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    current_title: string | null;
  } | null;
  job: {
    id: string;
    title: string;
    employer: string;
    sector_name: string;
  } | null;
}

export function ApplicationsClient({ rows }: { rows: ApplicationRowItem[] }) {
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [jobFilter, setJobFilter] = useState("all");
  const [isPending, startTransition] = useTransition();

  const jobs = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rows) {
      if (r.job) map.set(r.job.id, r.job.title);
    }
    return Array.from(map.entries());
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (stageFilter !== "all" && r.status !== stageFilter) return false;
      if (jobFilter !== "all" && r.job?.id !== jobFilter) return false;
      if (q) {
        const hay = `${r.candidate?.first_name ?? ""} ${r.candidate?.last_name ?? ""} ${r.candidate?.email ?? ""} ${r.job?.title ?? ""} ${r.job?.employer ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, stageFilter, jobFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-deep-teal">Recruitment</p>
          <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
            Applications ({filtered.length})
          </h1>
          <p className="mt-1 text-sm text-charcoal/70">
            Review job applications, skills-overlap match scores, and advance candidates through hiring stages.
          </p>
        </div>
        <Link
          href="/dashboard/pipeline"
          className="inline-flex h-10 items-center rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white hover:bg-deep-teal-hover"
        >
          Open Pipeline Board
        </Link>
      </header>

      <section className="admin-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-charcoal/45" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search applicant name, email, or job title..."
            className="h-10 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={jobFilter}
          onChange={(e) => setJobFilter(e.target.value)}
          className="h-10 rounded-lg border border-border bg-white px-3 text-sm"
        >
          <option value="all">All jobs</option>
          {jobs.map(([id, title]) => (
            <option key={id} value={id}>{title}</option>
          ))}
        </select>
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="h-10 rounded-lg border border-border bg-white px-3 text-sm"
        >
          <option value="all">All stages</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under review</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="interview_scheduled">Interview scheduled</option>
          <option value="interviewed">Interviewed</option>
          <option value="offered">Offered</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
      </section>

      <section className="admin-card overflow-hidden">
        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b bg-mist/50 text-[11px] uppercase tracking-wider text-charcoal/65">
                <tr>
                  <th className="px-5 py-3 font-semibold">Candidate</th>
                  <th className="px-4 py-3 font-semibold">Applied Role</th>
                  <th className="px-4 py-3 font-semibold">Match</th>
                  <th className="px-4 py-3 font-semibold">Applied</th>
                  <th className="px-4 py-3 font-semibold">Stage</th>
                  <th className="px-4 py-3 text-right font-semibold">CV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((app) => (
                  <tr key={app.id} className="hover:bg-mist/25">
                    <td className="px-5 py-3.5">
                      {app.candidate ? (
                        <Link href={`/dashboard/candidates/${app.candidate.id}`} className="font-semibold text-ink hover:text-deep-teal">
                          {app.candidate.first_name} {app.candidate.last_name}
                        </Link>
                      ) : (
                        <span>Candidate</span>
                      )}
                      <p className="text-xs text-charcoal/65">{app.candidate?.email} · {app.candidate?.phone}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      {app.job ? (
                        <Link href={`/dashboard/jobs/${app.job.id}`} className="font-medium text-ink hover:text-deep-teal">
                          {app.job.title}
                        </Link>
                      ) : (
                        <span>Vacancy</span>
                      )}
                      <p className="text-xs text-charcoal/60">{app.job?.employer} · {app.job?.sector_name}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full bg-deep-teal/10 px-2.5 py-0.5 text-xs font-semibold text-deep-teal tabular-nums">
                        {app.matchScore}%
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-charcoal/70">{formatDateKE(app.applied_at)}</td>
                    <td className="px-4 py-3.5">
                      <select
                        value={app.status}
                        disabled={isPending}
                        onChange={(e) =>
                          startTransition(async () => {
                            const res = await updateApplicationStageAction(app.id, e.target.value as ApplicationStatus);
                            if (res.error) toast.error(res.error);
                            else toast.success("Stage updated");
                          })
                        }
                        className="h-8 rounded-lg border border-border bg-white px-2.5 text-xs font-medium capitalize"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="under_review">Under review</option>
                        <option value="shortlisted">Shortlisted</option>
                        <option value="interview_scheduled">Interview scheduled</option>
                        <option value="interviewed">Interviewed</option>
                        <option value="offered">Offered</option>
                        <option value="accepted">Accepted</option>
                        <option value="rejected">Rejected</option>
                        <option value="withdrawn">Withdrawn</option>
                      </select>
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs">
                      {app.cv_url ? (
                        <a href={app.cv_url} target="_blank" rel="noreferrer" className="font-semibold text-deep-teal hover:underline">
                          Open CV
                        </a>
                      ) : (
                        <span className="text-charcoal/45">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-sm text-charcoal/65">No applications match your filters.</p>
        )}
      </section>
    </div>
  );
}
