"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Copy,
  ExternalLink,
  Flame,
  Plus,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { DeleteJobButton } from "@/components/dashboard/DeleteJobButton";
import { JobEditor } from "@/components/dashboard/JobEditor";
import {
  duplicateJobAction,
  toggleJobPromoteAction,
  updateJobStatusAction,
} from "@/app/dashboard/jobs/actions";
import type { DbJob, JobStatus } from "@/lib/database.types";
import { formatDateKE } from "@/lib/kenya";

export interface JobWithStats extends DbJob {
  applicantCount: number;
}

export function JobsManagerClient({ jobs }: { jobs: JobWithStats[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [corridorFilter, setCorridorFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"newest" | "applicants" | "views" | "title">("newest");
  const [showCreate, setShowCreate] = useState(false);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs
      .filter((job) => {
        if (statusFilter !== "all" && job.status !== statusFilter) return false;
        if (corridorFilter !== "all" && (job.destination_corridor || "Kenya") !== corridorFilter) {
          return false;
        }
        if (q) {
          const hay = `${job.title} ${job.employer} ${job.location} ${job.sector_name}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "applicants") return b.applicantCount - a.applicantCount;
        if (sortBy === "views") return (b.view_count ?? 0) - (a.view_count ?? 0);
        if (sortBy === "title") return a.title.localeCompare(b.title);
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [jobs, search, statusFilter, corridorFilter, sortBy]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-deep-teal">Vacancies & Matching</p>
          <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
            Jobs ({jobs.length})
          </h1>
          <p className="mt-1 text-sm text-charcoal/70">
            Manage open vacancies, promote urgent/featured roles, track applicants, and analyze funnel performance.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white shadow-sm hover:bg-deep-teal-hover"
        >
          <Plus className="size-4" />
          {showCreate ? "Hide job form" : "Post new job"}
        </button>
      </header>

      {showCreate && (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-ink">Add a job</h2>
          <JobEditor />
        </section>
      )}

      {/* Filter & Sort Bar */}
      <section className="admin-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-charcoal/45" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title, employer, sector, or location..."
            className="h-10 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by job status"
          className="h-10 rounded-lg border border-border bg-white px-3 text-sm"
        >
          <option value="all">All statuses</option>
          <option value="published">Open / Published</option>
          <option value="draft">Draft</option>
          <option value="closed">Closed</option>
          <option value="filled">Filled</option>
        </select>
        <select
          value={corridorFilter}
          onChange={(e) => setCorridorFilter(e.target.value)}
          aria-label="Filter by corridor"
          className="h-10 rounded-lg border border-border bg-white px-3 text-sm"
        >
          <option value="all">All corridors</option>
          <option value="Kenya">Kenya</option>
          <option value="Europe">Europe</option>
          <option value="Middle East">Middle East</option>
          <option value="Asia">Asia</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          aria-label="Sort jobs"
          className="h-10 rounded-lg border border-border bg-white px-3 text-sm"
        >
          <option value="newest">Sort: Newest</option>
          <option value="applicants">Sort: Most applicants</option>
          <option value="views">Sort: Most views</option>
          <option value="title">Sort: Title A-Z</option>
        </select>
      </section>

      <section className="admin-card overflow-hidden">
        {filtered.length ? (
          <ul className="divide-y divide-border">
            {filtered.map((job) => (
              <li key={job.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/dashboard/jobs/${job.id}`}
                        className="text-base font-semibold text-ink hover:text-deep-teal"
                      >
                        {job.title}
                      </Link>
                      {job.is_featured && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-golden-sand/25 px-2 py-0.5 text-[10px] font-semibold text-ink">
                          <Sparkles className="size-3" /> Featured
                        </span>
                      )}
                      {job.is_urgent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-terracotta/15 px-2 py-0.5 text-[10px] font-semibold text-terracotta">
                          <Flame className="size-3" /> Urgent
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-charcoal/70">
                      {job.employer} · {job.location} · {job.employment_type} · {job.sector_name}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-charcoal/65">
                      <Link
                        href={`/dashboard/jobs/${job.id}?tab=applicants`}
                        className="inline-flex items-center gap-1 font-semibold text-deep-teal hover:underline"
                      >
                        <Users className="size-3.5" />
                        {job.applicantCount} applicant{job.applicantCount === 1 ? "" : "s"}
                      </Link>
                      <span>{(job.view_count ?? 0).toLocaleString()} views</span>
                      <span>Posted {formatDateKE(job.posted_date)}</span>
                      <span>Corridor: {job.destination_corridor || "Kenya"}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={job.status}
                      disabled={isPending}
                      onChange={(e) =>
                        startTransition(async () => {
                          const res = await updateJobStatusAction(job.id, e.target.value as JobStatus);
                          if (res.error) toast.error(res.error);
                          else toast.success("Job status updated");
                        })
                      }
                      aria-label={`Status for ${job.title}`}
                      className="h-8 rounded-full border border-border bg-mist px-3 text-xs font-semibold capitalize"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Open (Published)</option>
                      <option value="closed">Closed</option>
                      <option value="filled">Filled</option>
                    </select>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await toggleJobPromoteAction(job.id, "is_featured", !job.is_featured);
                          if (res.error) toast.error(res.error);
                          else toast.success(job.is_featured ? "Unfeatured" : "Promoted as Featured");
                        })
                      }
                      className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                        job.is_featured
                          ? "border-golden-sand bg-golden-sand/20 text-ink"
                          : "border-border bg-white text-charcoal/75 hover:bg-mist"
                      }`}
                    >
                      <Sparkles className="size-3.5" /> Featured
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await toggleJobPromoteAction(job.id, "is_urgent", !job.is_urgent);
                          if (res.error) toast.error(res.error);
                          else toast.success(job.is_urgent ? "Urgent cleared" : "Marked Urgent");
                        })
                      }
                      className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                        job.is_urgent
                          ? "border-terracotta/50 bg-terracotta/10 text-terracotta"
                          : "border-border bg-white text-charcoal/75 hover:bg-mist"
                      }`}
                    >
                      <Flame className="size-3.5" /> Urgent
                    </button>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await duplicateJobAction(job.id);
                          if (res.error) toast.error(res.error);
                          else {
                            toast.success("Job duplicated as draft");
                            if (res.id) router.push(`/dashboard/jobs/${res.id}`);
                          }
                        })
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-white px-2.5 text-xs font-medium text-ink hover:bg-mist"
                      title="Duplicate job"
                    >
                      <Copy className="size-3.5" /> Duplicate
                    </button>

                    <Link
                      href={`/dashboard/jobs/${job.id}`}
                      className="inline-flex h-8 items-center rounded-lg bg-deep-teal/10 px-3 text-xs font-semibold text-deep-teal hover:bg-deep-teal/20"
                    >
                      Manage
                    </Link>

                    {job.status === "published" && (
                      <Link
                        href={`/jobs/${job.slug}`}
                        target="_blank"
                        className="inline-flex h-8 items-center gap-1 text-xs font-medium text-charcoal/70 hover:text-deep-teal"
                      >
                        <ExternalLink className="size-3.5" />
                      </Link>
                    )}

                    <DeleteJobButton jobId={job.id} title={job.title} />
                  </div>
                </div>

                <details>
                  <summary className="w-fit cursor-pointer text-xs font-medium text-deep-teal hover:underline">
                    Quick edit inline
                  </summary>
                  <div className="mt-4">
                    <JobEditor job={job} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-8 text-center text-sm text-charcoal/70">No jobs match your filters.</p>
        )}
      </section>
    </div>
  );
}
