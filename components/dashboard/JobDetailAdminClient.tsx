"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  ExternalLink,
  Flame,
  History,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { JobEditor } from "@/components/dashboard/JobEditor";
import {
  toggleJobPromoteAction,
  updateApplicationStageAction,
  updateJobStatusAction,
} from "@/app/dashboard/jobs/actions";
import type { ApplicationStatus, DbActivityLog, DbJob, JobStatus } from "@/lib/database.types";
import { formatDateKE, formatDateTimeKE, formatKES } from "@/lib/kenya";

export interface JobApplicantRow {
  id: string;
  status: ApplicationStatus;
  applied_at: string;
  matchScore: number;
  matchedSkills: string[];
  cover_letter: string | null;
  candidate: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    current_title: string | null;
    years_experience: number | null;
    county: string | null;
    location: string | null;
    rating: number | null;
  } | null;
}

export function JobDetailAdminClient({
  job,
  applicants,
  activity,
  daysOpen,
  initialTab = "applicants",
}: {
  job: DbJob;
  applicants: JobApplicantRow[];
  activity: DbActivityLog[];
  daysOpen: number;
  initialTab?: string;
}) {
  const [tab, setTab] = useState<"applicants" | "analysis" | "activity" | "edit">(
    initialTab === "analysis" || initialTab === "activity" || initialTab === "edit"
      ? initialTab
      : "applicants",
  );
  const [isPending, startTransition] = useTransition();

  const stageGroups = [
    { label: "Submitted", count: applicants.filter((a) => a.status === "submitted").length },
    { label: "Under review", count: applicants.filter((a) => a.status === "under_review").length },
    { label: "Shortlisted", count: applicants.filter((a) => a.status === "shortlisted").length },
    { label: "Interview", count: applicants.filter((a) => ["interview_scheduled", "interviewed"].includes(a.status)).length },
    { label: "Offered / Accepted", count: applicants.filter((a) => ["offered", "accepted"].includes(a.status)).length },
    { label: "Rejected / Withdrawn", count: applicants.filter((a) => ["rejected", "withdrawn"].includes(a.status)).length },
  ];

  const viewToApply =
    job.view_count > 0 ? ((applicants.length / job.view_count) * 100).toFixed(1) : "0.0";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/dashboard/jobs" className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal/75 hover:text-ink">
          <ArrowLeft className="size-4" /> Back to jobs
        </Link>
        {job.status === "published" && (
          <Link href={`/jobs/${job.slug}`} target="_blank" className="inline-flex items-center gap-1.5 text-xs font-semibold text-deep-teal hover:underline">
            View public listing <ExternalLink className="size-3.5" />
          </Link>
        )}
      </div>

      <section className="admin-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow text-deep-teal">{job.sector_name} · {job.destination_corridor || "Kenya"}</p>
            <h1 className="mt-1 text-2xl font-semibold text-ink">{job.title}</h1>
            <p className="mt-1 text-sm text-charcoal/75">
              {job.employer} · {job.location} · {job.employment_type}
              {job.salary_min ? ` · ${formatKES(job.salary_min, job.salary_currency)}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={job.status}
              disabled={isPending}
              onChange={(e) =>
                startTransition(async () => {
                  const res = await updateJobStatusAction(job.id, e.target.value as JobStatus);
                  if (res.error) toast.error(res.error);
                  else toast.success("Status updated");
                })
              }
              className="h-9 rounded-lg border border-border bg-white px-3 text-xs font-semibold capitalize"
            >
              <option value="draft">Draft</option>
              <option value="published">Open (Published)</option>
              <option value="closed">Closed</option>
              <option value="filled">Filled</option>
            </select>
            <button
              type="button"
              onClick={() =>
                startTransition(async () => {
                  const res = await toggleJobPromoteAction(job.id, "is_featured", !job.is_featured);
                  if (res.error) toast.error(res.error);
                  else toast.success(job.is_featured ? "Unfeatured" : "Promoted as Featured");
                })
              }
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                job.is_featured ? "border-golden-sand bg-golden-sand/20 text-ink" : "border-border bg-white text-charcoal/75"
              }`}
            >
              <Sparkles className="size-3.5" /> Promote: Featured
            </button>
            <button
              type="button"
              onClick={() =>
                startTransition(async () => {
                  const res = await toggleJobPromoteAction(job.id, "is_urgent", !job.is_urgent);
                  if (res.error) toast.error(res.error);
                  else toast.success(job.is_urgent ? "Urgent cleared" : "Marked Urgent");
                })
              }
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                job.is_urgent ? "border-terracotta/50 bg-terracotta/10 text-terracotta" : "border-border bg-white text-charcoal/75"
              }`}
            >
              <Flame className="size-3.5" /> Urgent
            </button>
          </div>
        </div>
      </section>

      <nav className="flex gap-2 border-b pb-2">
        {(
          [
            { id: "applicants", label: `Applicants (${applicants.length})`, icon: Users },
            { id: "analysis", label: "Job Analysis", icon: BarChart3 },
            { id: "activity", label: "Job Activity", icon: History },
            { id: "edit", label: "Edit Job", icon: Sparkles },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
                tab === item.id ? "bg-deep-teal text-white" : "text-charcoal/75 hover:bg-mist"
              }`}
            >
              <Icon className="size-3.5" /> {item.label}
            </button>
          );
        })}
      </nav>

      {tab === "applicants" && (
        <section className="admin-card overflow-hidden">
          {applicants.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead className="border-b bg-mist/50 text-[11px] uppercase tracking-wider text-charcoal/65">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Candidate</th>
                    <th className="px-4 py-3 font-semibold">Skills Match</th>
                    <th className="px-4 py-3 font-semibold">Experience</th>
                    <th className="px-4 py-3 font-semibold">Applied</th>
                    <th className="px-4 py-3 font-semibold">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {applicants.map((app) => (
                    <tr key={app.id} className="hover:bg-mist/25">
                      <td className="px-5 py-3.5">
                        {app.candidate ? (
                          <Link href={`/dashboard/candidates/${app.candidate.id}`} className="font-semibold text-ink hover:text-deep-teal">
                            {app.candidate.first_name} {app.candidate.last_name}
                          </Link>
                        ) : (
                          <span>Applicant</span>
                        )}
                        <p className="text-xs text-charcoal/65">
                          {app.candidate?.current_title || app.candidate?.email} · {app.candidate?.county || app.candidate?.location || "Kenya"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-full bg-deep-teal/10 px-2.5 py-0.5 text-xs font-bold text-deep-teal">
                          {app.matchScore}% match
                        </span>
                        {app.matchedSkills.length > 0 && (
                          <p className="mt-1 text-[11px] text-charcoal/60 truncate max-w-[200px]">
                            Matched: {app.matchedSkills.join(", ")}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-charcoal/75">
                        {app.candidate?.years_experience ?? "—"} yrs
                      </td>
                      <td className="px-4 py-3.5 text-xs text-charcoal/70">
                        {formatDateKE(app.applied_at)}
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          value={app.status}
                          disabled={isPending}
                          onChange={(e) =>
                            startTransition(async () => {
                              const res = await updateApplicationStageAction(app.id, e.target.value as ApplicationStatus);
                              if (res.error) toast.error(res.error);
                              else toast.success("Application stage updated");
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-8 text-center text-sm text-charcoal/60">No applicants for this job yet.</p>
          )}
        </section>
      )}

      {tab === "analysis" && (
        <section className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="admin-card p-5">
              <p className="text-xs text-charcoal/65">Job Views</p>
              <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{job.view_count.toLocaleString()}</p>
            </div>
            <div className="admin-card p-5">
              <p className="text-xs text-charcoal/65">Total Applicants</p>
              <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{applicants.length}</p>
            </div>
            <div className="admin-card p-5">
              <p className="text-xs text-charcoal/65">View-to-Apply Rate</p>
              <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{viewToApply}%</p>
            </div>
            <div className="admin-card p-5">
              <p className="text-xs text-charcoal/65">{job.status === "filled" ? "Time to Fill" : "Days Open"}</p>
              <p className="mt-1 text-2xl font-semibold text-ink tabular-nums">{daysOpen} days</p>
            </div>
          </div>

          <div className="admin-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-ink">Stage Conversion Funnel</h2>
            {stageGroups.map((sg) => {
              const pct = applicants.length ? Math.round((sg.count / applicants.length) * 100) : 0;
              return (
                <div key={sg.label}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-ink">{sg.label}</span>
                    <span className="tabular-nums text-charcoal/75">{sg.count} ({pct}%)</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-mist">
                    <div className="h-full rounded-full bg-deep-teal" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tab === "activity" && (
        <section className="admin-card p-6 space-y-3">
          <h2 className="text-base font-semibold text-ink">Job Activity Log</h2>
          {activity.length ? (
            <ul className="divide-y divide-border">
              {activity.map((act) => (
                <li key={act.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium capitalize text-ink">{act.action.replace(/_/g, " ")}</p>
                    <p className="text-xs text-charcoal/60">By {act.performed_by || "admin"}</p>
                  </div>
                  <span className="text-xs text-charcoal/60">{formatDateTimeKE(act.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-charcoal/60">No logged edits or status changes yet.</p>
          )}
        </section>
      )}

      {tab === "edit" && <JobEditor job={job} />}
    </div>
  );
}
