"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarClock, MapPin, Plus, Star, Video, X } from "lucide-react";
import { toast } from "sonner";
import { scheduleInterviewAction } from "@/app/dashboard/candidates/actions";
import { updateInterviewFeedbackAction } from "@/app/dashboard/schedule/actions";
import type { DbInterview } from "@/lib/database.types";
import { formatDateKE, formatDateTimeKE, NAIROBI_TZ } from "@/lib/kenya";

export interface ScheduleInterviewRow extends DbInterview {
  candidateName: string;
  candidateEmail: string;
  jobTitle: string | null;
}

export function ScheduleClient({
  interviews,
  candidatesList,
  jobsList,
  openNewOnMount,
}: {
  interviews: ScheduleInterviewRow[];
  candidatesList: { id: string; first_name: string; last_name: string }[];
  jobsList: { id: string; title: string }[];
  openNewOnMount?: boolean;
}) {
  const [modalOpen, setModalOpen] = useState(Boolean(openNewOnMount));
  const [feedbackModal, setFeedbackModal] = useState<ScheduleInterviewRow | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    candidate_id: candidatesList[0]?.id ?? "",
    job_id: "",
    title: "Candidate Screening Interview",
    interview_type: "screening",
    scheduled_at: "",
    duration_minutes: "30",
    location_or_link: "UtuCrest Kamakis Office / Google Meet",
    interviewer: "",
  });

  const [fbForm, setFbForm] = useState({
    status: "completed" as DbInterview["status"],
    rating: "4",
    feedback: "",
  });

  const filtered = useMemo(
    () => interviews.filter((iv) => statusFilter === "all" || iv.status === statusFilter),
    [interviews, statusFilter],
  );

  // Group by Nairobi date for clean agenda calendar
  const groupedByDate = useMemo(() => {
    const groups = new Map<string, ScheduleInterviewRow[]>();
    for (const iv of filtered) {
      const dateKey = new Intl.DateTimeFormat("en-CA", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: NAIROBI_TZ,
      }).format(new Date(iv.scheduled_at));
      const arr = groups.get(dateKey) ?? [];
      arr.push(iv);
      groups.set(dateKey, arr);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-deep-teal">Job Scheduling</p>
          <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
            Interviews & Schedule
          </h1>
          <p className="mt-1 text-sm text-charcoal/70">
            Coordinate candidate screenings, technical tests, and employer panels (Africa/Nairobi EAT).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-lg border border-border bg-white px-3 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="completed">Completed</option>
            <option value="rescheduled">Rescheduled</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No show</option>
          </select>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white hover:bg-deep-teal-hover"
          >
            <Plus className="size-4" /> Schedule interview
          </button>
        </div>
      </header>

      {groupedByDate.length ? (
        <div className="space-y-5">
          {groupedByDate.map(([dateKey, dayItems]) => (
            <section key={dateKey} className="admin-card overflow-hidden">
              <div className="flex items-center justify-between border-b bg-mist/40 px-5 py-3">
                <h2 className="text-sm font-semibold text-ink">
                  {formatDateKE(`${dateKey}T12:00:00+03:00`)}
                </h2>
                <span className="text-xs text-charcoal/65">{dayItems.length} session(s)</span>
              </div>
              <ul className="divide-y divide-border">
                {dayItems.map((iv) => (
                  <li key={iv.id} className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/dashboard/candidates/${iv.candidate_id}`}
                          className="text-base font-semibold text-ink hover:text-deep-teal"
                        >
                          {iv.candidateName}
                        </Link>
                        <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                          {iv.interview_type.replace(/_/g, " ")}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            iv.status === "completed"
                              ? "bg-emerald-500/15 text-emerald-700"
                              : iv.status === "cancelled" || iv.status === "no_show"
                              ? "bg-terracotta/15 text-terracotta"
                              : "bg-deep-teal/12 text-deep-teal"
                          }`}
                        >
                          {iv.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-sm text-charcoal/80">
                        {iv.title} {iv.jobTitle ? `· ${iv.jobTitle}` : ""}
                      </p>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-charcoal/65">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="size-3.5" />
                          {formatDateTimeKE(iv.scheduled_at)} ({iv.duration_minutes} mins)
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {iv.location_or_link?.startsWith("http") ? (
                            <Video className="size-3.5" />
                          ) : (
                            <MapPin className="size-3.5" />
                          )}
                          {iv.location_or_link || "Location TBD"}
                        </span>
                        {iv.interviewer && <span>Interviewer: {iv.interviewer}</span>}
                      </div>
                      {iv.feedback && (
                        <p className="mt-2 rounded-lg bg-mist/50 p-2.5 text-xs text-ink">
                          Feedback: {iv.feedback}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {iv.rating && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-golden-sand/25 px-2.5 py-1 text-xs font-semibold text-ink">
                          <Star className="size-3.5 fill-golden-sand text-golden-sand" />
                          {iv.rating}/5
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setFeedbackModal(iv);
                          setFbForm({
                            status: iv.status === "scheduled" ? "completed" : iv.status,
                            rating: String(iv.rating ?? 4),
                            feedback: iv.feedback ?? "",
                          });
                        }}
                        className="h-9 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink hover:bg-mist"
                      >
                        Update / Feedback
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="admin-card px-6 py-16 text-center">
          <CalendarClock className="mx-auto size-10 text-charcoal/35" />
          <p className="mt-3 text-base font-semibold text-ink">No interviews scheduled</p>
          <p className="mt-1 text-sm text-charcoal/65">
            Schedule candidate interviews and track ratings and outcomes here.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white"
          >
            <Plus className="size-4" /> Schedule interview
          </button>
        </div>
      )}

      {/* Schedule Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
          <div className="admin-popover w-full max-w-lg rounded-2xl border p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-semibold text-ink">Schedule interview</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="size-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await scheduleInterviewAction({
                    ...form,
                    job_id: form.job_id || null,
                    duration_minutes: Number(form.duration_minutes),
                  });
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Interview scheduled");
                    setModalOpen(false);
                  }
                });
              }}
              className="mt-4 space-y-3"
            >
              <label className="block text-xs font-medium">
                Candidate *
                <select
                  required
                  value={form.candidate_id}
                  onChange={(e) => setForm({ ...form, candidate_id: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                >
                  <option value="">Select candidate</option>
                  {candidatesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.first_name} {c.last_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium">
                Job (optional)
                <select
                  value={form.job_id}
                  onChange={(e) => setForm({ ...form, job_id: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                >
                  <option value="">General screening</option>
                  {jobsList.map((j) => (
                    <option key={j.id} value={j.id}>{j.title}</option>
                  ))}
                </select>
              </label>
              <input
                required
                placeholder="Interview title *"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  value={form.interview_type}
                  onChange={(e) => setForm({ ...form, interview_type: e.target.value })}
                  className="h-9 rounded-md border border-border bg-white px-2.5 text-sm"
                >
                  <option value="screening">Screening</option>
                  <option value="technical">Technical</option>
                  <option value="employer_panel">Employer panel</option>
                  <option value="orientation">Orientation</option>
                  <option value="final">Final</option>
                </select>
                <input
                  type="number"
                  min={10}
                  value={form.duration_minutes}
                  onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                  className="h-9 rounded-md border border-border bg-white px-2.5 text-sm"
                />
              </div>
              <input
                required
                type="datetime-local"
                value={form.scheduled_at}
                onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
                className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm"
              />
              <input
                placeholder="Location or meeting link"
                value={form.location_or_link}
                onChange={(e) => setForm({ ...form, location_or_link: e.target.value })}
                className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm"
              />
              <input
                placeholder="Interviewer name"
                value={form.interviewer}
                onChange={(e) => setForm({ ...form, interviewer: e.target.value })}
                className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-lg border px-3 text-xs font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                  {isPending ? "Saving..." : "Schedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {feedbackModal && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
          <div className="admin-popover w-full max-w-md rounded-2xl border p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-semibold text-ink">
                {feedbackModal.candidateName} · Outcome
              </h2>
              <button type="button" onClick={() => setFeedbackModal(null)}>
                <X className="size-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await updateInterviewFeedbackAction({
                    id: feedbackModal.id,
                    status: fbForm.status,
                    rating: fbForm.rating ? Number(fbForm.rating) : null,
                    feedback: fbForm.feedback,
                  });
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Interview updated");
                    setFeedbackModal(null);
                  }
                });
              }}
              className="mt-4 space-y-3"
            >
              <select
                value={fbForm.status}
                onChange={(e) => setFbForm({ ...fbForm, status: e.target.value as DbInterview["status"] })}
                className="h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              >
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="rescheduled">Rescheduled</option>
                <option value="no_show">No show</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <label className="block text-xs font-medium">
                Interview Rating (1-5)
                <select
                  value={fbForm.rating}
                  onChange={(e) => setFbForm({ ...fbForm, rating: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} / 5</option>
                  ))}
                </select>
              </label>
              <textarea
                rows={4}
                placeholder="Notes & hiring recommendation..."
                value={fbForm.feedback}
                onChange={(e) => setFbForm({ ...fbForm, feedback: e.target.value })}
                className="w-full rounded-md border border-border bg-white p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setFeedbackModal(null)} className="h-9 rounded-lg border px-3 text-xs font-medium">
                  Cancel
                </button>
                <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                  Save feedback
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
