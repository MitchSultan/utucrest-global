export const KENYAN_COUNTIES = [
  "Mombasa",
  "Kwale",
  "Kilifi",
  "Tana River",
  "Lamu",
  "Taita-Taveta",
  "Garissa",
  "Wajir",
  "Mandera",
  "Marsabit",
  "Isiolo",
  "Meru",
  "Tharaka-Nithi",
  "Embu",
  "Kitui",
  "Machakos",
  "Makueni",
  "Nyandarua",
  "Nyeri",
  "Kirinyaga",
  "Murang'a",
  "Kiambu",
  "Turkana",
  "West Pokot",
  "Samburu",
  "Trans Nzoia",
  "Uasin Gishu",
  "Elgeyo-Marakwet",
  "Nandi",
  "Baringo",
  "Laikipia",
  "Nakuru",
  "Narok",
  "Kajiado",
  "Kericho",
  "Bomet",
  "Kakamega",
  "Vihiga",
  "Bungoma",
  "Busia",
  "Siaya",
  "Kisumu",
  "Homa Bay",
  "Migori",
  "Kisii",
  "Nyamira",
  "Nairobi",
] as const;

export const DESTINATION_CORRIDORS = ["Kenya", "Europe", "Middle East", "Asia"] as const;

export const NAIROBI_TZ = "Africa/Nairobi";

/**
 * Normalizes a Kenyan phone number to +2547XXXXXXXX / +2541XXXXXXXX when possible.
 */
export function normalizeKenyanPhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/[^\d+]/g, "");
  if (/^\+254[17]\d{8}$/.test(digits)) return digits;
  if (/^254[17]\d{8}$/.test(digits)) return `+${digits}`;
  if (/^0[17]\d{8}$/.test(digits)) return `+254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `+254${digits}`;
  return trimmed;
}

/**
 * Validates +254 Kenyan phone numbers (or international E.164 when explicitly allowed).
 */
export function isValidKenyanPhone(raw: string, allowInternational = false): boolean {
  const normalized = normalizeKenyanPhone(raw);
  if (/^\+254[17]\d{8}$/.test(normalized)) return true;
  if (allowInternational && /^\+\d{8,15}$/.test(normalized.replace(/\s+/g, ""))) return true;
  return false;
}

/**
 * Builds a WhatsApp click-to-chat URL (wa.me/254...)
 */
export function buildWhatsAppUrl(phone: string, text?: string): string | null {
  const normalized = normalizeKenyanPhone(phone).replace(/[^\d]/g, "");
  if (normalized.length < 9) return null;
  const base = `https://wa.me/${normalized}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/**
 * Formats currency in KES (or specified currency) using en-KE locale.
 */
export function formatKES(amount: number | null | undefined, currency = "KES"): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "Not provided";
  return `${currency} ${new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(amount)}`;
}

/**
 * Formats date as DD MMM YYYY in Africa/Nairobi timezone (e.g. 02 Dec 2026).
 */
export function formatDateKE(value: string | Date | null | undefined): string {
  if (!value) return "Not provided";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not provided";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: NAIROBI_TZ,
  }).format(date);
}

/**
 * Formats date and time in Africa/Nairobi timezone (e.g. 02 Dec 2026, 14:30 EAT).
 */
export function formatDateTimeKE(value: string | Date | null | undefined): string {
  if (!value) return "Not provided";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Not provided";
  const formatted = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: NAIROBI_TZ,
  }).format(date);
  return `${formatted} EAT`;
}

/**
 * Returns ISO UTC start/end bounds for "today" in Africa/Nairobi (UTC+3).
 */
export function getNairobiDayBounds(reference = new Date()): { startIso: string; endIso: string; dateStr: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: NAIROBI_TZ,
  }).formatToParts(reference);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const dateStr = `${year}-${month}-${day}`;
  const start = new Date(`${dateStr}T00:00:00+03:00`);
  const end = new Date(`${dateStr}T23:59:59.999+03:00`);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    dateStr,
  };
}

/**
 * Computes candidate-to-job skills overlap percentage (0-100) and matched skills.
 */
export function computeSkillsMatch(
  candidateSkills: string[],
  candidateSummary: string | null | undefined,
  jobRequirements: string[],
  jobRequiredSkills: string[] = [],
): { score: number; matched: string[]; totalCriteria: number } {
  const normalizedCandidate = candidateSkills.map((s) => s.trim().toLowerCase()).filter(Boolean);
  const summaryText = (candidateSummary ?? "").toLowerCase();

  const targetTerms = (
    jobRequiredSkills.length > 0
      ? jobRequiredSkills
      : jobRequirements.flatMap((req) =>
          req
            .toLowerCase()
            .split(/[,;/]+/)
            .map((part) => part.trim())
            .filter((part) => part.length >= 3),
        )
  )
    .map((t) => t.trim())
    .filter(Boolean);

  if (targetTerms.length === 0) {
    return { score: normalizedCandidate.length > 0 ? 75 : 50, matched: [], totalCriteria: 0 };
  }

  const matched: string[] = [];
  for (const term of targetTerms) {
    const lower = term.toLowerCase();
    const hitInSkills = normalizedCandidate.some(
      (skill) => skill.includes(lower) || lower.includes(skill),
    );
    const hitInSummary = summaryText.includes(lower);
    if (hitInSkills || hitInSummary) {
      matched.push(term);
    }
  }

  const score = Math.round((matched.length / targetTerms.length) * 100);
  return { score, matched, totalCriteria: targetTerms.length };
}
