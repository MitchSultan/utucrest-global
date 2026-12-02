import type { SupabaseClient } from "@supabase/supabase-js";

export async function logAuditEvent(
  supabase: SupabaseClient,
  params: {
    entityType: string;
    entityId: string;
    action: string;
    performedBy: string;
    details?: Record<string, unknown>;
  },
) {
  try {
    const { error } = await supabase.from("activity_log").insert({
      entity_type: params.entityType,
      entity_id: params.entityId,
      action: params.action,
      performed_by: params.performedBy,
      details: params.details ?? null,
    });
    if (error) {
      console.warn("Audit log write skipped:", error.message);
    }
  } catch (err) {
    console.warn("Audit log error:", err);
  }
}

/**
 * Safely unpacks PostgREST foreign-key relations which may return an object or single-element array.
 */
export function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/**
 * Escapes CSV cell values safely to prevent formula injection and quoting issues.
 */
export function toCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}
