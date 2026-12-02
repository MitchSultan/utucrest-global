"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { toast } from "sonner";
import { updateApplicationStageAction } from "@/app/dashboard/jobs/actions";
import type { ApplicationStatus } from "@/lib/database.types";
import { formatDateKE } from "@/lib/kenya";

export interface PipelineCardItem {
  id: string;
  status: ApplicationStatus;
  applied_at: string;
  matchScore: number;
  candidateId: string | null;
  candidateName: string;
  candidateTitle: string;
  rating: number | null;
  jobId: string | null;
  jobTitle: string;
  employer: string;
}

const columns: { key: ApplicationStatus; label: string; accent: string }[] = [
  { key: "submitted", label: "Submitted", accent: "border-t-sky-500" },
  { key: "under_review", label: "Under Review", accent: "border-t-golden-sand" },
  { key: "shortlisted", label: "Shortlisted", accent: "border-t-violet-500" },
  { key: "interview_scheduled", label: "Interview Scheduled", accent: "border-t-deep-teal" },
  { key: "interviewed", label: "Interviewed", accent: "border-t-deep-teal" },
  { key: "offered", label: "Offered", accent: "border-t-emerald-500" },
  { key: "accepted", label: "Placed / Accepted", accent: "border-t-emerald-700" },
];

export function PipelineBoardClient({ initialItems }: { initialItems: PipelineCardItem[] }) {
  const [items, setItems] = useState(initialItems);
  const [jobFilter, setJobFilter] = useState("all");
  const [isPending, startTransition] = useTransition();

  const jobs = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      if (item.jobId) map.set(item.jobId, item.jobTitle);
    }
    return Array.from(map.entries());
  }, [items]);

  const filtered = useMemo(
    () => items.filter((item) => jobFilter === "all" || item.jobId === jobFilter),
    [items, jobFilter],
  );

  const moveCard = (card: PipelineCardItem, nextStage: ApplicationStatus) => {
    const previous = card.status;
    setItems((prev) =>
      prev.map((c) => (c.id === card.id ? { ...c, status: nextStage } : c)),
    );
    startTransition(async () => {
      const res = await updateApplicationStageAction(card.id, nextStage);
      if (res.error) {
        setItems((prev) =>
          prev.map((c) => (c.id === card.id ? { ...c, status: previous } : c)),
        );
        toast.error(res.error);
      } else {
        toast.success(`Moved ${card.candidateName} to ${nextStage.replace(/_/g, " ")}`);
      }
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-deep-teal">Kanban Flow</p>
          <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
            Recruitment Pipeline
          </h1>
          <p className="mt-1 text-sm text-charcoal/70">
            Track candidates stage-by-stage across vacancies with skills-overlap match scores.
          </p>
        </div>
        <select
          value={jobFilter}
          onChange={(e) => setJobFilter(e.target.value)}
          aria-label="Filter pipeline by job"
          className="h-10 rounded-lg border border-border bg-white px-3 text-sm"
        >
          <option value="all">All vacancies ({items.length})</option>
          {jobs.map(([id, title]) => (
            <option key={id} value={id}>{title}</option>
          ))}
        </select>
      </header>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map((col, colIndex) => {
          const colItems = filtered.filter((item) => item.status === col.key);
          const nextCol = columns[colIndex + 1];

          return (
            <section
              key={col.key}
              className={`admin-card flex w-72 shrink-0 flex-col border-t-4 ${col.accent}`}
            >
              <div className="flex items-center justify-between border-b px-4 py-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-ink">
                  {col.label}
                </h2>
                <span className="rounded-full bg-mist px-2 py-0.5 text-xs font-semibold tabular-nums text-ink">
                  {colItems.length}
                </span>
              </div>
              <div className="flex-1 space-y-3 p-3 max-h-[68vh] overflow-y-auto">
                {colItems.length ? (
                  colItems.map((card) => (
                    <article
                      key={card.id}
                      className="rounded-xl border border-border bg-white p-3.5 shadow-xs space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        {card.candidateId ? (
                          <Link
                            href={`/dashboard/candidates/${card.candidateId}`}
                            className="text-sm font-semibold text-ink hover:text-deep-teal"
                          >
                            {card.candidateName}
                          </Link>
                        ) : (
                          <p className="text-sm font-semibold text-ink">{card.candidateName}</p>
                        )}
                        <span className="shrink-0 rounded-full bg-deep-teal/10 px-2 py-0.5 text-[10px] font-bold text-deep-teal">
                          {card.matchScore}%
                        </span>
                      </div>
                      <p className="truncate text-xs text-charcoal/70">{card.candidateTitle}</p>
                      <p className="truncate text-[11px] font-medium text-deep-teal">
                        {card.jobTitle}
                      </p>
                      <div className="flex items-center justify-between pt-1 text-[11px] text-charcoal/60">
                        <span>{formatDateKE(card.applied_at)}</span>
                        {card.rating && (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-ink">
                            <Star className="size-3 fill-golden-sand text-golden-sand" />
                            {card.rating}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 border-t pt-2">
                        <select
                          value={card.status}
                          disabled={isPending}
                          onChange={(e) => moveCard(card, e.target.value as ApplicationStatus)}
                          aria-label={`Move ${card.candidateName}`}
                          className="h-7 flex-1 rounded border border-border bg-mist/40 px-1.5 text-[11px] capitalize"
                        >
                          {columns.map((c) => (
                            <option key={c.key} value={c.key}>{c.label}</option>
                          ))}
                          <option value="rejected">Rejected</option>
                        </select>
                        {nextCol && (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => moveCard(card, nextCol.key)}
                            title={`Advance to ${nextCol.label}`}
                            className="inline-flex h-7 items-center gap-0.5 rounded bg-deep-teal px-2 text-[11px] font-semibold text-white hover:bg-deep-teal-hover"
                          >
                            <ArrowRight className="size-3" />
                          </button>
                        )}
                      </div>
                    </article>
                  ))
                ) : (
                  <p className="py-8 text-center text-xs text-charcoal/50">No candidates in stage</p>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
