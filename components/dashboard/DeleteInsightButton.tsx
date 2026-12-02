"use client";

import { useActionState } from "react";
import { deleteInsightAction } from "@/app/dashboard/actions";
import { ContentFormStatus } from "@/components/dashboard/ContentFormStatus";
import type { ContentActionState } from "@/components/dashboard/types";

const initialState: ContentActionState = {};

export function DeleteInsightButton({ insightId, title }: { insightId: string; title: string }) {
  const [state, formAction, isPending] = useActionState(
    deleteInsightAction.bind(null, insightId),
    initialState,
  );

  return (
    <div className="space-y-2">
      <form
        action={formAction}
        onSubmit={(event) => {
          if (!window.confirm(`Delete "${title}"? This permanently removes the article and cannot be undone.`)) {
            event.preventDefault();
          }
        }}
      >
        <button
          type="submit"
          disabled={isPending}
          className="text-sm font-medium text-red-700 hover:underline disabled:opacity-60"
        >
          {isPending ? "Deleting..." : "Delete"}
        </button>
      </form>
      <ContentFormStatus state={state} />
    </div>
  );
}
