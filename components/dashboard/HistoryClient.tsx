"use client";

import { useMemo, useState } from "react";
import { History, Search } from "lucide-react";
import type { DbActivityLog } from "@/lib/database.types";
import { formatDateTimeKE } from "@/lib/kenya";

export function HistoryClient({ logs }: { logs: DbActivityLog[] }) {
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");

  const entityTypes = useMemo(
    () => Array.from(new Set(logs.map((l) => l.entity_type))).sort(),
    [logs],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (entityFilter !== "all" && l.entity_type !== entityFilter) return false;
      if (q) {
        const hay = `${l.entity_type} ${l.action} ${l.performed_by ?? ""} ${JSON.stringify(l.details ?? {})}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, entityFilter]);

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow text-deep-teal">Audit Trail</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
          Activity History ({filtered.length})
        </h1>
        <p className="mt-1 text-sm text-charcoal/70">
          Immutable log of recruiter actions, stage changes, evaluations, and system updates.
        </p>
      </header>

      <section className="admin-card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-charcoal/45" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by action, user email, or details..."
            className="h-10 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={entityFilter}
          onChange={(e) => setEntityFilter(e.target.value)}
          className="h-10 rounded-lg border border-border bg-white px-3 text-sm capitalize"
        >
          <option value="all">All entity types</option>
          {entityTypes.map((et) => (
            <option key={et} value={et}>{et.replace(/_/g, " ")}</option>
          ))}
        </select>
      </section>

      <section className="admin-card overflow-hidden">
        {filtered.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b bg-mist/50 text-[11px] uppercase tracking-wider text-charcoal/65">
                <tr>
                  <th className="px-5 py-3 font-semibold">Timestamp (EAT)</th>
                  <th className="px-4 py-3 font-semibold">Entity</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Performed By</th>
                  <th className="px-4 py-3 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-mist/25">
                    <td className="px-5 py-3 text-xs text-charcoal/70 whitespace-nowrap">
                      {formatDateTimeKE(log.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                        {log.entity_type.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium capitalize text-ink">
                      {log.action.replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-3 text-xs text-charcoal/75">
                      {log.performed_by || "system"}
                    </td>
                    <td className="max-w-[280px] truncate px-4 py-3 text-xs text-charcoal/65">
                      {log.details ? JSON.stringify(log.details) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <History className="mx-auto size-8 text-charcoal/35" />
            <p className="mt-2 text-sm text-charcoal/65">No activity events logged yet.</p>
          </div>
        )}
      </section>
    </div>
  );
}
