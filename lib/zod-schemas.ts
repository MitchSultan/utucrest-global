import { z } from "zod";
import { isValidKenyanPhone, normalizeKenyanPhone } from "@/lib/kenya";

export const uuidSchema = z.string().regex(
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  "Invalid identifier",
);

export const candidateStatusValues = [
  "registered",
  "screening",
  "prepared",
  "available",
  "placed",
  "inactive",
] as const;

export const applicationStatusValues = [
  "submitted",
  "under_review",
  "shortlisted",
  "interview_scheduled",
  "interviewed",
  "offered",
  "accepted",
  "rejected",
  "withdrawn",
] as const;

export const skillLevelValues = [
  "Semi-skilled",
  "Skilled",
  "Technical",
  "Professional",
] as const;

export const createCandidateSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(100),
  last_name: z.string().trim().min(1, "Last name is required").max(100),
  email: z.string().trim().toLowerCase().email("Valid email address is required"),
  phone: z
    .string()
    .trim()
    .min(9, "Phone number is required")
    .refine((val) => isValidKenyanPhone(val, true), {
      message: "Enter a valid +254 Kenyan phone number or E.164 international number",
    })
    .transform((val) => normalizeKenyanPhone(val)),
  current_title: z.string().trim().max(150).optional().nullable(),
  county: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().max(100).optional().default("Kenya"),
  location: z.string().trim().max(150).optional().nullable(),
  skill_level: z.enum(skillLevelValues).optional().nullable(),
  years_experience: z.coerce.number().int().min(0).max(60).optional().nullable(),
  availability: z.string().trim().max(100).optional().nullable(),
  salary_expectation_min: z.coerce.number().int().min(0).optional().nullable(),
  salary_expectation_max: z.coerce.number().int().min(0).optional().nullable(),
  salary_currency: z.string().trim().max(8).optional().default("KES"),
  source: z.string().trim().max(50).optional().default("manual"),
  assigned_recruiter: z.string().trim().max(120).optional().nullable(),
  professional_summary: z.string().trim().max(4000).optional().nullable(),
  preferred_sectors: z.array(z.string().trim()).optional().default([]),
  destination_preference: z.array(z.string().trim()).optional().default(["Kenya"]),
  languages: z.array(z.string().trim()).optional().default([]),
  tags: z.array(z.string().trim()).optional().default([]),
  skills: z.array(z.string().trim()).optional().default([]),
  status: z.enum(candidateStatusValues).optional().default("registered"),
  open_to_international: z.boolean().optional().default(false),
  consent_privacy: z.boolean().optional().default(true),
});

export const updateCandidateProfileSchema = z.object({
  first_name: z.string().trim().min(1).max(100),
  last_name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidKenyanPhone(val, true), {
      message: "Enter a valid +254 or E.164 phone number",
    })
    .transform((val) => normalizeKenyanPhone(val)),
  current_title: z.string().trim().max(150).optional().nullable(),
  county: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().max(100).optional().nullable(),
  location: z.string().trim().max(150).optional().nullable(),
  nationality: z.string().trim().max(100).optional().default("Kenyan"),
  skill_level: z.enum(skillLevelValues).optional().nullable(),
  years_experience: z.coerce.number().int().min(0).max(60).optional().nullable(),
  availability: z.string().trim().max(100).optional().nullable(),
  available_from: z.string().trim().optional().nullable(),
  salary_expectation_min: z.coerce.number().int().min(0).optional().nullable(),
  salary_expectation_max: z.coerce.number().int().min(0).optional().nullable(),
  salary_currency: z.string().trim().max(8).optional().default("KES"),
  linkedin_url: z.string().trim().max(300).optional().nullable(),
  portfolio_url: z.string().trim().max(300).optional().nullable(),
  professional_summary: z.string().trim().max(5000).optional().nullable(),
  preferred_sectors: z.array(z.string().trim()).optional().default([]),
  destination_preference: z.array(z.string().trim()).optional().default([]),
  languages: z.array(z.string().trim()).optional().default([]),
  tags: z.array(z.string().trim()).optional().default([]),
  assigned_recruiter: z.string().trim().max(120).optional().nullable(),
  source: z.string().trim().max(60).optional().nullable(),
  open_to_relocation: z.boolean().optional().default(false),
  open_to_international: z.boolean().optional().default(false),
});

export const evaluationSchema = z.object({
  candidate_id: uuidSchema,
  job_id: uuidSchema.optional().nullable(),
  communication_score: z.coerce.number().int().min(1).max(5),
  skills_score: z.coerce.number().int().min(1).max(5),
  attitude_score: z.coerce.number().int().min(1).max(5),
  readiness_score: z.coerce.number().int().min(1).max(5),
  recommendation: z.enum(["strong_yes", "yes", "consider", "no"]),
  comments: z.string().trim().max(2000).optional().nullable(),
  evaluator_name: z.string().trim().max(120).optional().nullable(),
});

export const assessmentSchema = z.object({
  candidate_id: uuidSchema,
  title: z.string().trim().min(1, "Assessment name is required").max(150),
  category: z.string().trim().min(1).max(80),
  score_percent: z.coerce.number().int().min(0).max(100),
  pass_mark: z.coerce.number().int().min(0).max(100).default(70),
  assessed_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid assessment date required"),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const interviewSchema = z.object({
  candidate_id: uuidSchema,
  job_id: uuidSchema.optional().nullable(),
  application_id: uuidSchema.optional().nullable(),
  title: z.string().trim().min(1, "Interview title is required").max(150),
  interview_type: z.enum(["screening", "technical", "employer_panel", "orientation", "final"]),
  scheduled_at: z.string().min(1, "Date & time are required"),
  duration_minutes: z.coerce.number().int().min(10).max(480).default(30),
  location_or_link: z.string().trim().max(300).optional().nullable(),
  interviewer: z.string().trim().max(150).optional().nullable(),
});

export const communicationSchema = z.object({
  candidate_id: uuidSchema.optional().nullable(),
  employer_id: uuidSchema.optional().nullable(),
  channel: z.enum(["email", "whatsapp", "call", "sms"]),
  direction: z.enum(["outbound", "inbound", "note"]).default("outbound"),
  recipient: z.string().trim().max(200).optional().nullable(),
  subject: z.string().trim().max(250).optional().nullable(),
  body: z.string().trim().min(1, "Message content is required").max(8000),
  template_key: z.string().trim().max(80).optional().nullable(),
});

export const employerSchema = z.object({
  name: z.string().trim().min(1, "Organization name is required").max(160),
  sector: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().min(1).max(100).default("Kenya"),
  county_or_city: z.string().trim().max(120).optional().nullable(),
  corridor: z.enum(["Kenya", "Europe", "Middle East", "Asia"]).default("Kenya"),
  service_model: z.enum(["recruitment", "outsourcing_eor", "training", "hr_consulting"]).default("recruitment"),
  contact_name: z.string().trim().max(120).optional().nullable(),
  contact_email: z.string().trim().toLowerCase().email().optional().or(z.literal("")),
  contact_phone: z.string().trim().max(40).optional().nullable(),
  website: z.string().trim().max(250).optional().nullable(),
  status: z.enum(["lead", "active", "paused", "closed"]).default("active"),
  contract_notes: z.string().trim().max(3000).optional().nullable(),
  compliance_verified: z.boolean().default(false),
  zero_fee_agreement_signed: z.boolean().default(false),
  assigned_recruiter: z.string().trim().max(120).optional().nullable(),
});

export const placementSchema = z.object({
  candidate_id: uuidSchema,
  job_id: uuidSchema.optional().nullable(),
  employer_id: uuidSchema.optional().nullable(),
  employer_name: z.string().trim().min(1, "Employer name is required").max(160),
  role_title: z.string().trim().min(1, "Role title is required").max(160),
  corridor: z.enum(["Kenya", "Europe", "Middle East", "Asia"]).default("Kenya"),
  employment_model: z.enum(["direct_placement", "outsourced_eor"]).default("direct_placement"),
  deployment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid deployment date required"),
  contract_transparent: z.boolean().default(true),
  zero_fee_confirmed: z.boolean().default(true),
  documents_returned_confirmed: z.boolean().default(true),
  payroll_paye_status: z.enum(["n/a", "active", "pending"]).default("n/a"),
  payroll_nssf_status: z.enum(["n/a", "active", "pending"]).default("n/a"),
  payroll_ahl_status: z.enum(["n/a", "active", "pending"]).default("n/a"),
  payroll_wiba_status: z.enum(["n/a", "active", "pending"]).default("n/a"),
});
