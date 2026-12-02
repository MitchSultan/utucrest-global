"use client";

import { useActionState } from "react";
import { createJobAction, updateJobAction } from "@/app/dashboard/actions";
import { ContentFormStatus } from "@/components/dashboard/ContentFormStatus";
import type { ContentActionState } from "@/components/dashboard/types";
import type { DbJob } from "@/lib/database.types";

const initialState: ContentActionState = {};
const inputClass = "mt-1 h-10 w-full rounded-md border border-border bg-white px-3 text-sm";
const textAreaClass = "mt-1 w-full rounded-md border border-border bg-white px-3 py-2 text-sm";

export function JobEditor({ job }: { job?: DbJob }) {
  const action = job ? updateJobAction.bind(null, job.id) : createJobAction;
  const [state, formAction, isPending] = useActionState(action, initialState);
  const statuses = job
    ? ["draft", "published", "closed", "filled"]
    : ["draft", "published"];

  return (
    <form action={formAction} className="admin-card space-y-5 p-5 md:p-7">
      <ContentFormStatus state={state} />
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">Job title *
          <input name="title" required maxLength={150} defaultValue={job?.title} className={inputClass} />
        </label>
        <label className="text-sm font-medium">URL slug (optional)
          <input name="slug" maxLength={150} defaultValue={job?.slug} placeholder="Generated from title if blank" className={inputClass} />
        </label>
        <label className="text-sm font-medium">Employer *
          <input name="employer" required maxLength={150} defaultValue={job?.employer} className={inputClass} />
        </label>
        <label className="text-sm font-medium">Sector *
          <input name="sector" required maxLength={100} defaultValue={job?.sector_name} className={inputClass} />
        </label>
        <label className="text-sm font-medium">Location *
          <input name="location" required maxLength={150} defaultValue={job?.location} className={inputClass} />
        </label>
        <label className="text-sm font-medium">Employment type *
          <select name="employment_type" defaultValue={job?.employment_type ?? "Full-time"} className={inputClass}>
            {["Full-time", "Part-time", "Contract", "Internship"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">Status
          <select name="status" defaultValue={job?.status ?? "draft"} className={inputClass}>
            {statuses.map((status) => (
              <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">Posted date
          <input name="posted_date" type="date" defaultValue={job?.posted_date} className={inputClass} />
        </label>
        <label className="text-sm font-medium">Closing date
          <input name="closing_date" type="date" defaultValue={job?.closing_date ?? ""} className={inputClass} />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="text-sm font-medium">Min salary
            <input name="salary_min" type="number" min="0" step="1" defaultValue={job?.salary_min ?? ""} className={inputClass} />
          </label>
          <label className="text-sm font-medium">Max salary
            <input name="salary_max" type="number" min="0" step="1" defaultValue={job?.salary_max ?? ""} className={inputClass} />
          </label>
          <label className="text-sm font-medium">Currency
            <input name="salary_currency" defaultValue={job?.salary_currency ?? "KES"} maxLength={8} className={inputClass} />
          </label>
        </div>
      </div>
      <label className="block text-sm font-medium">Summary *
        <textarea name="summary" required rows={3} maxLength={1500} defaultValue={job?.summary} className={textAreaClass} />
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">Responsibilities (one per line)
          <textarea name="responsibilities" rows={5} defaultValue={job?.responsibilities.join("\n")} className={textAreaClass} />
        </label>
        <label className="text-sm font-medium">Requirements (one per line)
          <textarea name="requirements" rows={5} defaultValue={job?.requirements.join("\n")} className={textAreaClass} />
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">Benefits (one per line)
          <textarea name="benefits" rows={4} defaultValue={job?.benefits.join("\n")} className={textAreaClass} />
        </label>
        <label className="text-sm font-medium">Candidate notes
          <textarea name="candidate_notes" rows={4} defaultValue={job?.candidate_notes ?? ""} className={textAreaClass} />
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">Destination corridor
          <select name="destination_corridor" defaultValue={job?.destination_corridor ?? "Kenya"} className={inputClass}>
            {["Kenya", "Europe", "Middle East", "Asia"].map((corridor) => (
              <option key={corridor} value={corridor}>{corridor}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">Key skills for matching (comma-separated)
          <input name="required_skills" defaultValue={(job?.required_skills ?? []).join(", ")} placeholder="e.g. Nursing, BLS, ICU" className={inputClass} />
        </label>
      </div>
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 text-sm">
          <input name="is_featured" type="checkbox" defaultChecked={job?.is_featured} className="size-4" />
          Feature this job (Promote)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input name="is_urgent" type="checkbox" defaultChecked={job?.is_urgent} className="size-4" />
          Mark as Urgent
        </label>
      </div>
      <button disabled={isPending} className="rounded-md bg-deep-teal px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {isPending ? "Saving..." : job ? "Update job" : "Save job"}
      </button>
    </form>
  );
}
