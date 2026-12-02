"use client";

import { useActionState } from "react";
import { createInsightAction, updateInsightAction } from "@/app/dashboard/actions";
import { ContentFormStatus } from "@/components/dashboard/ContentFormStatus";
import type { ContentActionState } from "@/components/dashboard/types";
import type { DbInsight } from "@/lib/database.types";

const initialState: ContentActionState = {};
const inputClass = "mt-1 h-10 w-full rounded-md border border-border bg-white px-3 text-sm";
const textAreaClass = "mt-1 w-full rounded-md border border-border bg-white px-3 py-2 text-sm";

export function InsightEditor({ insight }: { insight?: DbInsight }) {
  const action = insight
    ? updateInsightAction.bind(null, insight.id)
    : createInsightAction;
  const [state, formAction, isPending] = useActionState(action, initialState);
  const statuses = insight
    ? ["draft", "published", "archived"]
    : ["draft", "published"];

  return (
    <form action={formAction} className="admin-card space-y-5 p-5 md:p-7">
      <ContentFormStatus state={state} />
      <div className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-medium">Article title *
          <input name="title" required maxLength={180} defaultValue={insight?.title} className={inputClass} />
        </label>
        <label className="text-sm font-medium">URL slug (optional)
          <input name="slug" maxLength={180} defaultValue={insight?.slug} placeholder="Generated from title if blank" className={inputClass} />
        </label>
        <label className="text-sm font-medium">Category *
          <input name="category" required maxLength={100} defaultValue={insight?.category} className={inputClass} />
        </label>
        <label className="text-sm font-medium">Author
          <input name="author" defaultValue={insight?.author ?? "Utu Crest Editorial"} maxLength={120} className={inputClass} />
        </label>
        <label className="text-sm font-medium">Status
          <select name="status" defaultValue={insight?.status ?? "draft"} className={inputClass}>
            {statuses.map((status) => (
              <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">Published date
          <input name="published_date" type="date" defaultValue={insight?.published_date ?? ""} className={inputClass} />
        </label>
        <label className="text-sm font-medium">Reading time (minutes)
          <input name="reading_time" type="number" min="1" max="120" defaultValue={insight?.reading_time ?? 5} className={inputClass} />
        </label>
        <label className="text-sm font-medium">Cover image URL
          <input name="cover_image_url" type="url" maxLength={1000} defaultValue={insight?.cover_image_url ?? ""} className={inputClass} />
        </label>
      </div>
      <label className="block text-sm font-medium">Excerpt *
        <textarea name="excerpt" required rows={3} maxLength={800} defaultValue={insight?.excerpt} className={textAreaClass} />
      </label>
      <label className="block text-sm font-medium">Article content *
        <textarea name="content" required rows={16} defaultValue={insight?.content} className={textAreaClass} placeholder="Separate paragraphs with a blank line. Use **text** for bold text." />
      </label>
      <button disabled={isPending} className="rounded-md bg-deep-teal px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {isPending ? "Saving..." : insight ? "Update article" : "Save article"}
      </button>
    </form>
  );
}
