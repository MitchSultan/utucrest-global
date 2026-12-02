"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Circle, Plus } from "lucide-react";
import { toast } from "sonner";
import type { DbFollowUpTask } from "@/lib/database.types";
import { createTaskAction, toggleTaskAction } from "@/app/dashboard/tasks-actions";
import { formatDateKE } from "@/lib/kenya";

export function FollowUpTasksWidget({ initialTasks }: { initialTasks: DbFollowUpTask[] }) {
  const [tasks, setTasks] = useState<DbFollowUpTask[]>(initialTasks);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<"low" | "medium" | "high">("medium");
  const [isPending, startTransition] = useTransition();

  const handleToggle = (task: DbFollowUpTask) => {
    const next = !task.is_completed;
    setTasks((prev) =>
      prev.map((item) => (item.id === task.id ? { ...item, is_completed: next } : item)),
    );
    startTransition(async () => {
      const res = await toggleTaskAction(task.id, next);
      if (res.error) {
        setTasks((prev) =>
          prev.map((item) => (item.id === task.id ? { ...item, is_completed: !next } : item)),
        );
        toast.error(res.error);
      }
    });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const fd = new FormData();
    fd.set("title", title.trim());
    fd.set("due_date", dueDate);
    fd.set("priority", priority);

    startTransition(async () => {
      const res = await createTaskAction(fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Follow-up task added");
      setTasks((prev) => [
        {
          id: crypto.randomUUID(),
          title: title.trim(),
          candidate_id: null,
          job_id: null,
          due_date: dueDate || null,
          priority,
          is_completed: false,
          assigned_to: null,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setTitle("");
      setDueDate("");
    });
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleCreate} className="flex flex-wrap gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add follow-up (e.g. Call Grace re: nursing license)..."
          className="h-9 min-w-[180px] flex-1 rounded-lg border border-border bg-white px-3 text-xs focus:border-deep-teal focus:outline-none"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label="Due date"
          className="h-9 rounded-lg border border-border bg-white px-2 text-xs"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as "low" | "medium" | "high")}
          aria-label="Priority"
          className="h-9 rounded-lg border border-border bg-white px-2 text-xs"
        >
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button
          type="submit"
          disabled={isPending || !title.trim()}
          className="inline-flex h-9 items-center gap-1 rounded-lg bg-deep-teal px-3 text-xs font-semibold text-white hover:bg-deep-teal-hover disabled:opacity-50"
        >
          <Plus className="size-3.5" />
          Add
        </button>
      </form>

      {tasks.length ? (
        <ul className="divide-y divide-border">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-start gap-2.5 py-2.5">
              <button
                type="button"
                onClick={() => handleToggle(task)}
                className="mt-0.5 text-deep-teal hover:opacity-80"
                aria-label={task.is_completed ? "Mark incomplete" : "Mark complete"}
              >
                {task.is_completed ? (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                ) : (
                  <Circle className="size-4 text-charcoal/45" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm ${
                    task.is_completed ? "line-through text-charcoal/50" : "font-medium text-ink"
                  }`}
                >
                  {task.title}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-charcoal/60">
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-medium capitalize ${
                      task.priority === "high"
                        ? "bg-terracotta/15 text-terracotta"
                        : task.priority === "medium"
                        ? "bg-golden-sand/20 text-ink"
                        : "bg-mist text-charcoal/70"
                    }`}
                  >
                    {task.priority}
                  </span>
                  {task.due_date && <span>Due {formatDateKE(task.due_date)}</span>}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-center text-xs text-charcoal/60">
          No follow-up tasks yet. Add your first recruiter reminder above.
        </p>
      )}
    </div>
  );
}
