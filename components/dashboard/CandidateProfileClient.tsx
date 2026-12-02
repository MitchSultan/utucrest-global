"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  Award,
  BookOpenCheck,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  GraduationCap,
  HeartHandshake,
  Mail,
  MessageCircle,
  Phone,
  Pin,
  Plus,
  Printer,
  ShieldCheck,
  Star,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { toast } from "sonner";
import {
  addAssessmentAction,
  addCandidateEducationAction,
  addCandidateExperienceAction,
  addCandidateNoteAction,
  addCandidateSkillAction,
  addCertificationAction,
  addTrainingRecordAction,
  addWelfareCheckinAction,
  archiveCandidateAction,
  createPlacementAction,
  deleteCandidateEducationAction,
  deleteCandidateExperienceAction,
  deleteCandidateSkillAction,
  logCommunicationAction,
  recordCandidateDocumentAction,
  saveEvaluationAction,
  scheduleInterviewAction,
  toggleShortlistAction,
  updateCandidateProfileAction,
  updateCandidateStageAction,
  updateComplianceAction,
} from "@/app/dashboard/candidates/actions";
import { uploadCVFile } from "@/lib/supabase-service";
import type {
  CandidateStatus,
  DbActivityLog,
  DbCandidate,
  DbCandidateAssessment,
  DbCandidateCertification,
  DbCandidateDocument,
  DbCandidateEducation,
  DbCandidateEvaluation,
  DbCandidateExperience,
  DbCandidateNote,
  DbCandidateSkill,
  DbCommunication,
  DbInterview,
  DbPlacement,
  DbTrainingRecord,
  DbWelfareCheckin,
} from "@/lib/database.types";
import {
  DESTINATION_CORRIDORS,
  KENYAN_COUNTIES,
  buildWhatsAppUrl,
  formatDateKE,
  formatDateTimeKE,
  formatKES,
} from "@/lib/kenya";

export interface CandidateApplicationRow {
  id: string;
  job_id: string;
  status: string;
  applied_at: string;
  match_score: number | null;
  cover_letter: string | null;
  job: { id: string; title: string; slug: string; employer: string; location: string } | null;
}

export interface CandidateProfileData {
  candidate: DbCandidate;
  skills: DbCandidateSkill[];
  certifications: DbCandidateCertification[];
  education: DbCandidateEducation[];
  experience: DbCandidateExperience[];
  documents: DbCandidateDocument[];
  evaluations: DbCandidateEvaluation[];
  assessments: DbCandidateAssessment[];
  applications: CandidateApplicationRow[];
  notes: DbCandidateNote[];
  activity: DbActivityLog[];
  interviews: DbInterview[];
  communications: DbCommunication[];
  training: DbTrainingRecord[];
  placements: DbPlacement[];
  checkins: DbWelfareCheckin[];
  jobsList: { id: string; title: string; employer: string }[];
}

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "experience", label: "Experience & Education" },
  { id: "skills", label: "Skills & Certs" },
  { id: "documents", label: "Documents" },
  { id: "scorecard", label: "Scorecard" },
  { id: "assessments", label: "Assessments" },
  { id: "applications", label: "Applications" },
  { id: "notes", label: "Notes & Activity" },
  { id: "interviews", label: "Interviews" },
  { id: "compliance", label: "Readiness & Compliance" },
  { id: "placement", label: "Placement & Welfare" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function CandidateProfileClient({ data }: { data: CandidateProfileData }) {
  const { candidate } = data;
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [isPending, startTransition] = useTransition();
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Overview edit state
  const [editingOverview, setEditingOverview] = useState(false);
  const [profileForm, setProfileForm] = useState({
    first_name: candidate.first_name,
    last_name: candidate.last_name,
    email: candidate.email,
    phone: candidate.phone,
    current_title: candidate.current_title ?? "",
    county: candidate.county ?? "",
    country: candidate.country ?? "Kenya",
    location: candidate.location ?? "",
    nationality: candidate.nationality ?? "Kenyan",
    skill_level: candidate.skill_level ?? "Skilled",
    years_experience: candidate.years_experience?.toString() ?? "",
    availability: candidate.availability ?? "",
    salary_expectation_min: candidate.salary_expectation_min?.toString() ?? "",
    salary_expectation_max: candidate.salary_expectation_max?.toString() ?? "",
    salary_currency: candidate.salary_currency || "KES",
    linkedin_url: candidate.linkedin_url ?? "",
    portfolio_url: candidate.portfolio_url ?? "",
    professional_summary: candidate.professional_summary ?? "",
    languages: (candidate.languages ?? []).join(", "),
    destination_preference: candidate.destination_preference ?? ["Kenya"],
    preferred_sectors: (candidate.preferred_sectors ?? []).join(", "),
    tags: (candidate.tags ?? []).join(", "),
    assigned_recruiter: candidate.assigned_recruiter ?? "",
    source: candidate.source ?? "talent_pool",
    open_to_international: candidate.open_to_international,
    open_to_relocation: candidate.open_to_relocation,
  });

  // Experience & Education forms
  const [expForm, setExpForm] = useState({
    company: "",
    title: "",
    location: "",
    start_date: "",
    end_date: "",
    is_current: false,
    description: "",
  });
  const [eduForm, setEduForm] = useState({
    institution: "",
    degree: "",
    field_of_study: "",
    start_year: "",
    end_year: "",
    is_current: false,
  });

  // Skills & Certs forms
  const [newSkill, setNewSkill] = useState("");
  const [newSkillProf, setNewSkillProf] = useState<"beginner" | "intermediate" | "advanced" | "expert">("intermediate");
  const [certForm, setCertForm] = useState({
    name: "",
    issuing_body: "",
    issued_year: "",
    expiry_year: "",
    credential_status: "declared" as "declared" | "verified" | "expired",
  });

  // Scorecard form
  const [evalForm, setEvalForm] = useState({
    communication_score: 4,
    skills_score: 4,
    attitude_score: 5,
    readiness_score: 4,
    recommendation: "yes",
    job_id: "",
    comments: "",
  });

  // Assessment form
  const [assessForm, setAssessForm] = useState({
    title: "",
    category: "Technical",
    score_percent: "75",
    pass_mark: "70",
    assessed_at: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  // Note & Comms form
  const [noteText, setNoteText] = useState("");
  const [notePinned, setNotePinned] = useState(false);
  const [commForm, setCommForm] = useState({
    channel: "email" as "email" | "whatsapp" | "call" | "sms",
    subject: "",
    body: "",
  });

  // Interview form
  const [interviewForm, setInterviewForm] = useState({
    title: `Screening Interview: ${candidate.first_name}`,
    interview_type: "screening",
    job_id: "",
    scheduled_at: "",
    duration_minutes: "30",
    location_or_link: "UtuCrest Kamakis Office / Google Meet",
    interviewer: "",
  });

  // Compliance form
  const [complianceForm, setComplianceForm] = useState({
    compliance_good_conduct_status: candidate.compliance_good_conduct_status ?? "not_started",
    compliance_medical_status: candidate.compliance_medical_status ?? "not_started",
    references_verified: Boolean(candidate.references_verified),
    consent_privacy: Boolean(candidate.consent_privacy),
  });
  const [trainingForm, setTrainingForm] = useState({
    module_name: "",
    cohort: "",
    status: "in_progress" as "enrolled" | "in_progress" | "completed",
    completion_percent: "50",
    trainer: "",
  });

  // Placement & welfare forms
  const [placementForm, setPlacementForm] = useState({
    employer_name: "",
    role_title: candidate.current_title || "",
    corridor: "Kenya",
    employment_model: "direct_placement",
    deployment_date: new Date().toISOString().slice(0, 10),
    contract_transparent: true,
    zero_fee_confirmed: true,
    documents_returned_confirmed: true,
    payroll_paye_status: "n/a",
    payroll_nssf_status: "n/a",
    payroll_ahl_status: "n/a",
    payroll_wiba_status: "n/a",
  });
  const [checkinForm, setCheckinForm] = useState({
    placement_id: data.placements[0]?.id ?? "",
    checkin_date: new Date().toISOString().slice(0, 10),
    channel: "whatsapp",
    wellbeing_status: "good" as "good" | "needs_support" | "urgent_escalation",
    summary: "",
  });

  const initials = `${candidate.first_name[0] ?? ""}${candidate.last_name[0] ?? ""}`.toUpperCase();
  const whatsappUrl = buildWhatsAppUrl(
    candidate.phone,
    `Hello ${candidate.first_name}, this is UtuCrest Global Workforce regarding opportunities matching your profile.`,
  );

  const avgEval = data.evaluations.length
    ? data.evaluations.reduce((s, e) => s + Number(e.overall_score), 0) / data.evaluations.length
    : null;

  const passedAssessments = data.assessments.filter((a) => a.passed).length;
  const failedAssessments = data.assessments.length - passedAssessments;
  const avgAssessmentScore = data.assessments.length
    ? Math.round(data.assessments.reduce((s, a) => s + a.score_percent, 0) / data.assessments.length)
    : 0;

  const primaryCvUrl =
    data.documents.find((d) => d.doc_type === "cv")?.file_url ?? candidate.cv_url;

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>, docType: "cv" | "cover_letter" | "portfolio" | "training_certificate" | "other") => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDoc(true);
    try {
      const uploaded = await uploadCVFile(file, candidate.email);
      if (!uploaded.url) {
        toast.error(uploaded.error || "Upload failed");
        return;
      }
      const res = await recordCandidateDocumentAction(candidate.id, {
        doc_type: docType,
        file_name: uploaded.filename,
        file_url: uploaded.url,
      });
      if (res.error) toast.error(res.error);
      else toast.success("Document uploaded & versioned");
    } finally {
      setUploadingDoc(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb + Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/candidates"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-charcoal/75 hover:text-ink"
        >
          <ArrowLeft className="size-4" />
          Back to candidates
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/candidates/${candidate.id}/print`}
            target="_blank"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink hover:bg-mist"
          >
            <Printer className="size-3.5" />
            Export profile as PDF
          </Link>
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                const res = await archiveCandidateAction(candidate.id, !candidate.is_archived);
                if (res.error) toast.error(res.error);
                else toast.success(candidate.is_archived ? "Candidate restored" : "Candidate archived");
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-charcoal hover:bg-mist"
          >
            <Archive className="size-3.5" />
            {candidate.is_archived ? "Restore" : "Archive"}
          </button>
        </div>
      </div>

      {/* CV-style Header Card */}
      <section className="admin-card p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
          <div className="flex items-start gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-deep-teal/12 text-xl font-bold text-deep-teal">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold text-ink">
                  {candidate.first_name} {candidate.last_name}
                </h1>
                <button
                  type="button"
                  onClick={() =>
                    startTransition(async () => {
                      const res = await toggleShortlistAction(candidate.id, !candidate.is_shortlisted);
                      if (res.error) toast.error(res.error);
                      else toast.success(!candidate.is_shortlisted ? "Shortlisted" : "Removed shortlist");
                    })
                  }
                  aria-label="Shortlist candidate"
                  className="rounded-lg p-1 hover:bg-mist"
                >
                  <Star
                    className={`size-5 ${
                      candidate.is_shortlisted ? "fill-golden-sand text-golden-sand" : "text-charcoal/40"
                    }`}
                  />
                </button>
                {candidate.is_archived && (
                  <span className="rounded-full bg-terracotta/15 px-2.5 py-0.5 text-xs font-semibold text-terracotta">
                    Archived
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-medium text-charcoal/80">
                {candidate.current_title || "Role not provided"} ·{" "}
                {candidate.county || candidate.location || "Location not provided"}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <a
                  href={`tel:${candidate.phone}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink hover:bg-mist"
                >
                  <Phone className="size-3.5 text-deep-teal" />
                  {candidate.phone}
                </a>
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                  >
                    <MessageCircle className="size-3.5" />
                    WhatsApp
                  </a>
                )}
                <a
                  href={`mailto:${candidate.email}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink hover:bg-mist"
                >
                  <Mail className="size-3.5 text-deep-teal" />
                  {candidate.email}
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:flex-col lg:items-end">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-charcoal/65">
                Stage:
                <select
                  value={candidate.status}
                  disabled={isPending}
                  onChange={(e) =>
                    startTransition(async () => {
                      const res = await updateCandidateStageAction(
                        candidate.id,
                        e.target.value as CandidateStatus,
                      );
                      if (res.error) toast.error(res.error);
                      else toast.success("Stage updated");
                    })
                  }
                  className="ml-2 h-9 rounded-lg border border-border bg-white px-3 text-xs font-semibold capitalize text-ink"
                >
                  <option value="registered">Registered</option>
                  <option value="screening">Screening</option>
                  <option value="prepared">Prepared</option>
                  <option value="available">Available</option>
                  <option value="placed">Placed</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("interviews")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-deep-teal px-3 text-xs font-semibold text-white hover:bg-deep-teal-hover"
              >
                <CalendarClock className="size-3.5" /> Schedule interview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("notes")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink hover:bg-mist"
              >
                <Plus className="size-3.5" /> Add note
              </button>
            </div>
          </div>
        </div>

        {/* Scorecard Summary Strip */}
        <div className="mt-5 grid gap-3 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-mist/50 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-charcoal/60">
              Scorecard Rating
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-lg font-semibold text-ink tabular-nums">
              <Star className="size-4 fill-golden-sand text-golden-sand" />
              {avgEval !== null ? `${avgEval.toFixed(1)} / 5.0` : "Not evaluated"}
              <span className="text-xs font-normal text-charcoal/60">
                ({data.evaluations.length} review{data.evaluations.length === 1 ? "" : "s"})
              </span>
            </p>
          </div>
          <div className="rounded-xl bg-mist/50 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-charcoal/60">
              Assessments
            </p>
            <p className="mt-1 text-lg font-semibold text-ink tabular-nums">
              {data.assessments.length ? `${avgAssessmentScore}% avg` : "None recorded"}
            </p>
          </div>
          <div className="rounded-xl bg-mist/50 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-charcoal/60">
              Experience & Tier
            </p>
            <p className="mt-1 text-sm font-semibold text-ink">
              {candidate.years_experience ?? "Not provided"} yrs · {candidate.skill_level || "Not provided"}
            </p>
          </div>
          <div className="rounded-xl bg-mist/50 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wider text-charcoal/60">
              Expected Salary
            </p>
            <p className="mt-1 text-sm font-semibold text-ink">
              {candidate.salary_expectation_min
                ? formatKES(candidate.salary_expectation_min, candidate.salary_currency)
                : "Not provided"}
            </p>
          </div>
        </div>
      </section>

      {/* Tabs Navigation */}
      <nav className="flex gap-1.5 overflow-x-auto border-b border-border pb-2" aria-label="Candidate profile sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === tab.id
                ? "bg-deep-teal text-white"
                : "text-charcoal/75 hover:bg-mist hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <section className="admin-card p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink">Candidate Overview</h2>
            <button
              type="button"
              onClick={() => setEditingOverview((v) => !v)}
              className="rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-mist"
            >
              {editingOverview ? "Cancel editing" : "Edit details"}
            </button>
          </div>

          {editingOverview ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await updateCandidateProfileAction(candidate.id, {
                    ...profileForm,
                    years_experience: profileForm.years_experience
                      ? Number(profileForm.years_experience)
                      : null,
                    salary_expectation_min: profileForm.salary_expectation_min
                      ? Number(profileForm.salary_expectation_min)
                      : null,
                    salary_expectation_max: profileForm.salary_expectation_max
                      ? Number(profileForm.salary_expectation_max)
                      : null,
                    languages: profileForm.languages.split(",").map((s) => s.trim()).filter(Boolean),
                    preferred_sectors: profileForm.preferred_sectors.split(",").map((s) => s.trim()).filter(Boolean),
                    tags: profileForm.tags.split(",").map((s) => s.trim()).filter(Boolean),
                  });
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Candidate profile updated");
                    setEditingOverview(false);
                  }
                });
              }}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-xs font-medium">
                  First name *
                  <input required value={profileForm.first_name} onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Last name *
                  <input required value={profileForm.last_name} onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Phone (+254...) *
                  <input required value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Email *
                  <input type="email" required value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Target / Current Role
                  <input value={profileForm.current_title} onChange={(e) => setProfileForm({ ...profileForm, current_title: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  County
                  <select value={profileForm.county} onChange={(e) => setProfileForm({ ...profileForm, county: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm">
                    <option value="">Select county</option>
                    {KENYAN_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="text-xs font-medium">
                  Country
                  <input value={profileForm.country} onChange={(e) => setProfileForm({ ...profileForm, country: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Availability
                  <input value={profileForm.availability} onChange={(e) => setProfileForm({ ...profileForm, availability: e.target.value })} placeholder="Immediate / 2 weeks / 1 month" className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Years experience
                  <input type="number" min={0} value={profileForm.years_experience} onChange={(e) => setProfileForm({ ...profileForm, years_experience: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Min salary expectation (KES)
                  <input type="number" min={0} value={profileForm.salary_expectation_min} onChange={(e) => setProfileForm({ ...profileForm, salary_expectation_min: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Max salary expectation (KES)
                  <input type="number" min={0} value={profileForm.salary_expectation_max} onChange={(e) => setProfileForm({ ...profileForm, salary_expectation_max: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Assigned recruiter
                  <input value={profileForm.assigned_recruiter} onChange={(e) => setProfileForm({ ...profileForm, assigned_recruiter: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Languages (comma-separated)
                  <input value={profileForm.languages} onChange={(e) => setProfileForm({ ...profileForm, languages: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Preferred sectors (comma-separated)
                  <input value={profileForm.preferred_sectors} onChange={(e) => setProfileForm({ ...profileForm, preferred_sectors: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
                <label className="text-xs font-medium">
                  Tags (comma-separated)
                  <input value={profileForm.tags} onChange={(e) => setProfileForm({ ...profileForm, tags: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm" />
                </label>
              </div>
              <div>
                <span className="block text-xs font-medium">Destination preference</span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {DESTINATION_CORRIDORS.map((corridor) => {
                    const active = profileForm.destination_preference.includes(corridor);
                    return (
                      <button
                        key={corridor}
                        type="button"
                        onClick={() =>
                          setProfileForm((prev) => ({
                            ...prev,
                            destination_preference: active
                              ? prev.destination_preference.filter((c) => c !== corridor)
                              : [...prev.destination_preference, corridor],
                          }))
                        }
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          active ? "bg-deep-teal text-white" : "bg-mist text-charcoal"
                        }`}
                      >
                        {corridor}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="block text-xs font-medium">
                Professional summary
                <textarea rows={4} value={profileForm.professional_summary} onChange={(e) => setProfileForm({ ...profileForm, professional_summary: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-white p-3 text-sm" />
              </label>
              <button type="submit" disabled={isPending} className="h-10 rounded-lg bg-deep-teal px-5 text-sm font-semibold text-white">
                {isPending ? "Saving..." : "Save changes"}
              </button>
            </form>
          ) : (
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-charcoal/55">
                  Professional Summary
                </h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                  {candidate.professional_summary || "Not provided"}
                </p>
              </div>
              <dl className="grid gap-4 border-t pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className="text-xs text-charcoal/60">County / Country</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {candidate.county || candidate.location || "Not provided"} · {candidate.country || "Kenya"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-charcoal/60">Availability</dt>
                  <dd className="mt-0.5 font-medium text-ink">{candidate.availability || "Not provided"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-charcoal/60">Expected salary (KES)</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {candidate.salary_expectation_min
                      ? `${formatKES(candidate.salary_expectation_min, candidate.salary_currency)}${
                          candidate.salary_expectation_max
                            ? ` – ${formatKES(candidate.salary_expectation_max, candidate.salary_currency)}`
                            : ""
                        }`
                      : "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-charcoal/60">Languages</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {candidate.languages?.length ? candidate.languages.join(", ") : "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-charcoal/60">Destination preference</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {candidate.destination_preference?.length
                      ? candidate.destination_preference.join(", ")
                      : candidate.open_to_international
                      ? "Kenya, International"
                      : "Kenya"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-charcoal/60">Preferred sectors</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {candidate.preferred_sectors?.length ? candidate.preferred_sectors.join(", ") : "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-charcoal/60">Assigned recruiter</dt>
                  <dd className="mt-0.5 font-medium text-ink">{candidate.assigned_recruiter || "Unassigned"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-charcoal/60">Source</dt>
                  <dd className="mt-0.5 font-medium capitalize text-ink">
                    {(candidate.source || "talent_pool").replace(/_/g, " ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-charcoal/60">Registered on</dt>
                  <dd className="mt-0.5 font-medium text-ink">{formatDateKE(candidate.created_at)}</dd>
                </div>
              </dl>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: EXPERIENCE & EDUCATION */}
      {activeTab === "experience" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="admin-card p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Briefcase className="size-5 text-deep-teal" />
              <h2 className="text-lg font-semibold text-ink">Work Experience</h2>
            </div>
            {data.experience.length ? (
              <ul className="space-y-3">
                {data.experience.map((exp) => (
                  <li key={exp.id} className="rounded-xl border border-border p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-ink">{exp.title}</p>
                        <p className="text-xs text-charcoal/75">
                          {exp.company} {exp.location ? `· ${exp.location}` : ""}
                        </p>
                        <p className="mt-1 text-[11px] text-charcoal/60">
                          {exp.start_date ? formatDateKE(exp.start_date) : "Start N/A"} –{" "}
                          {exp.is_current ? "Present" : exp.end_date ? formatDateKE(exp.end_date) : "End N/A"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          startTransition(async () => {
                            const res = await deleteCandidateExperienceAction(candidate.id, exp.id);
                            if (res.error) toast.error(res.error);
                            else toast.success("Experience removed");
                          })
                        }
                        className="rounded p-1 text-charcoal/50 hover:text-terracotta"
                        aria-label="Delete experience"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    {exp.description && (
                      <p className="mt-2 text-xs leading-relaxed text-charcoal/80">{exp.description}</p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-charcoal/60">No work experience recorded yet.</p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await addCandidateExperienceAction(candidate.id, expForm);
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Experience added");
                    setExpForm({ company: "", title: "", location: "", start_date: "", end_date: "", is_current: false, description: "" });
                  }
                });
              }}
              className="space-y-3 border-t pt-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-charcoal/60">Add experience</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input required placeholder="Job title *" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input required placeholder="Company *" value={expForm.company} onChange={(e) => setExpForm({ ...expForm, company: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input placeholder="Location" value={expForm.location} onChange={(e) => setExpForm({ ...expForm, location: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={expForm.is_current} onChange={(e) => setExpForm({ ...expForm, is_current: e.target.checked })} />
                  Current role
                </label>
                <input type="date" value={expForm.start_date} onChange={(e) => setExpForm({ ...expForm, start_date: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                {!expForm.is_current && (
                  <input type="date" value={expForm.end_date} onChange={(e) => setExpForm({ ...expForm, end_date: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                )}
              </div>
              <textarea rows={2} placeholder="Key responsibilities..." value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className="w-full rounded-md border border-border bg-white p-2.5 text-sm" />
              <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                Add experience
              </button>
            </form>
          </section>

          <section className="admin-card p-6 space-y-5">
            <div className="flex items-center gap-2">
              <GraduationCap className="size-5 text-deep-teal" />
              <h2 className="text-lg font-semibold text-ink">Education</h2>
            </div>
            {data.education.length ? (
              <ul className="space-y-3">
                {data.education.map((edu) => (
                  <li key={edu.id} className="rounded-xl border border-border p-4 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">{edu.degree}</p>
                      <p className="text-xs text-charcoal/75">
                        {edu.institution} {edu.field_of_study ? `· ${edu.field_of_study}` : ""}
                      </p>
                      <p className="mt-1 text-[11px] text-charcoal/60">
                        {edu.start_year || "—"} – {edu.is_current ? "Present" : edu.end_year || "—"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteCandidateEducationAction(candidate.id, edu.id);
                          if (res.error) toast.error(res.error);
                          else toast.success("Education removed");
                        })
                      }
                      className="rounded p-1 text-charcoal/50 hover:text-terracotta"
                      aria-label="Delete education"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-charcoal/60">No education history recorded yet.</p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await addCandidateEducationAction(candidate.id, {
                    ...eduForm,
                    start_year: eduForm.start_year ? Number(eduForm.start_year) : null,
                    end_year: eduForm.end_year ? Number(eduForm.end_year) : null,
                  });
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Education added");
                    setEduForm({ institution: "", degree: "", field_of_study: "", start_year: "", end_year: "", is_current: false });
                  }
                });
              }}
              className="space-y-3 border-t pt-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-charcoal/60">Add education</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input required placeholder="Institution *" value={eduForm.institution} onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input required placeholder="Degree / Certificate *" value={eduForm.degree} onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input placeholder="Field of study" value={eduForm.field_of_study} onChange={(e) => setEduForm({ ...eduForm, field_of_study: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" placeholder="Start yr" value={eduForm.start_year} onChange={(e) => setEduForm({ ...eduForm, start_year: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                  <input type="number" placeholder="End yr" value={eduForm.end_year} onChange={(e) => setEduForm({ ...eduForm, end_year: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                </div>
              </div>
              <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                Add education
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 3: SKILLS & CERTIFICATIONS */}
      {activeTab === "skills" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="admin-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Skills</h2>
            <div className="flex flex-wrap gap-2">
              {data.skills.length ? (
                data.skills.map((s) => (
                  <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1 text-xs font-medium text-ink">
                    {s.skill_name}
                    {s.proficiency && <span className="text-[10px] text-charcoal/60">({s.proficiency})</span>}
                    <button
                      type="button"
                      onClick={() =>
                        startTransition(async () => {
                          await deleteCandidateSkillAction(candidate.id, s.id);
                        })
                      }
                      className="text-charcoal/50 hover:text-terracotta"
                      aria-label={`Remove ${s.skill_name}`}
                    >
                      ×
                    </button>
                  </span>
                ))
              ) : (
                <p className="text-sm text-charcoal/60">No skills added yet.</p>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSkill.trim()) return;
                startTransition(async () => {
                  const res = await addCandidateSkillAction(candidate.id, newSkill, newSkillProf);
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Skill saved");
                    setNewSkill("");
                  }
                });
              }}
              className="flex flex-wrap gap-2 border-t pt-4"
            >
              <input
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                placeholder="Add skill..."
                className="h-9 flex-1 rounded-md border border-border bg-white px-3 text-sm"
              />
              <select
                value={newSkillProf}
                onChange={(e) => setNewSkillProf(e.target.value as typeof newSkillProf)}
                className="h-9 rounded-md border border-border bg-white px-2.5 text-xs"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
              <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                Add
              </button>
            </form>
          </section>

          <section className="admin-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Award className="size-5 text-deep-teal" />
              <h2 className="text-lg font-semibold text-ink">Licenses & Certifications</h2>
            </div>
            {data.certifications.length ? (
              <ul className="space-y-2.5">
                {data.certifications.map((cert) => (
                  <li key={cert.id} className="flex items-center justify-between rounded-xl border border-border p-3 text-sm">
                    <div>
                      <p className="font-semibold text-ink">{cert.name}</p>
                      <p className="text-xs text-charcoal/65">
                        {cert.issuing_body || "Issuing body N/A"} · {cert.issued_year || "Year N/A"}
                      </p>
                    </div>
                    <span className="rounded-full bg-deep-teal/10 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-deep-teal">
                      {cert.credential_status}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-charcoal/60">No certifications recorded yet.</p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await addCertificationAction(candidate.id, {
                    name: certForm.name,
                    issuing_body: certForm.issuing_body,
                    issued_year: certForm.issued_year ? Number(certForm.issued_year) : null,
                    expiry_year: certForm.expiry_year ? Number(certForm.expiry_year) : null,
                    credential_status: certForm.credential_status,
                  });
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Certification added");
                    setCertForm({ name: "", issuing_body: "", issued_year: "", expiry_year: "", credential_status: "declared" });
                  }
                });
              }}
              className="space-y-2 border-t pt-4"
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <input required placeholder="Certification / License *" value={certForm.name} onChange={(e) => setCertForm({ ...certForm, name: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input placeholder="Issuing body (e.g. NCK, NITA)" value={certForm.issuing_body} onChange={(e) => setCertForm({ ...certForm, issuing_body: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input type="number" placeholder="Issued year" value={certForm.issued_year} onChange={(e) => setCertForm({ ...certForm, issued_year: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <select value={certForm.credential_status} onChange={(e) => setCertForm({ ...certForm, credential_status: e.target.value as typeof certForm.credential_status })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm">
                  <option value="declared">Declared</option>
                  <option value="verified">Verified</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
              <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                Add certification
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 4: DOCUMENTS */}
      {activeTab === "documents" && (
        <section className="admin-card p-6 space-y-6">
          <div className="rounded-xl border border-golden-sand/50 bg-golden-sand/15 p-4 text-xs text-ink flex items-start gap-2.5">
            <ShieldCheck className="size-4 shrink-0 text-deep-teal mt-0.5" />
            <p>
              <strong>UtuCrest Document Protection Promise:</strong> Only upload CVs, cover letters, portfolios, and training certificates. <strong>Never</strong> upload or hold candidate passports, national IDs, or original certificates.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink">Files & Version History</h2>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-deep-teal px-3 py-2 text-xs font-semibold text-white hover:bg-deep-teal-hover">
                  <UploadCloud className="size-4" />
                  {uploadingDoc ? "Uploading..." : "Upload CV / File"}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    disabled={uploadingDoc}
                    onChange={(e) => handleUploadDoc(e, "cv")}
                    className="hidden"
                  />
                </label>
              </div>

              {data.documents.length ? (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {data.documents.map((doc) => (
                    <li key={doc.id} className="flex items-center justify-between gap-3 p-3.5 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">
                          {doc.file_name}{" "}
                          <span className="ml-1 rounded bg-mist px-1.5 py-0.5 text-[10px] font-semibold">
                            v{doc.version}
                          </span>
                        </p>
                        <p className="text-xs text-charcoal/60">
                          {doc.doc_type.toUpperCase()} · {formatDateKE(doc.created_at)}
                        </p>
                      </div>
                      <a
                        href={doc.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-deep-teal hover:underline"
                      >
                        <Download className="size-3.5" /> Download
                      </a>
                    </li>
                  ))}
                </ul>
              ) : primaryCvUrl ? (
                <div className="flex items-center justify-between rounded-xl border border-border p-4">
                  <div className="flex items-center gap-2.5">
                    <FileText className="size-5 text-deep-teal" />
                    <div>
                      <p className="text-sm font-medium text-ink">{candidate.cv_filename || "Uploaded CV"}</p>
                      <p className="text-xs text-charcoal/60">Uploaded via talent pool</p>
                    </div>
                  </div>
                  <a href={primaryCvUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-deep-teal hover:underline">
                    Open file
                  </a>
                </div>
              ) : (
                <p className="text-sm text-charcoal/60">No CV or document attached yet.</p>
              )}
            </div>

            <div className="rounded-xl border border-border bg-mist/30 p-3">
              <p className="mb-2 text-xs font-semibold text-charcoal/70">Inline CV Preview</p>
              {primaryCvUrl && primaryCvUrl.toLowerCase().includes(".pdf") ? (
                <iframe
                  src={primaryCvUrl}
                  title="Candidate CV Preview"
                  className="h-[480px] w-full rounded-lg border bg-white"
                />
              ) : primaryCvUrl ? (
                <div className="flex h-[320px] flex-col items-center justify-center text-center p-6">
                  <FileText className="size-10 text-deep-teal/60" />
                  <p className="mt-3 text-sm font-medium text-ink">
                    Preview available for PDF files
                  </p>
                  <p className="mt-1 text-xs text-charcoal/65">
                    {candidate.cv_filename || "Attached document"} can be downloaded directly.
                  </p>
                  <a
                    href={primaryCvUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-deep-teal px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Download className="size-3.5" /> Open / Download CV
                  </a>
                </div>
              ) : (
                <div className="flex h-[260px] items-center justify-center text-xs text-charcoal/60">
                  Upload a PDF CV to preview it inline here.
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 5: SCORECARD & QUICK EVALUATION */}
      {activeTab === "scorecard" && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <section className="admin-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Submit Quick Evaluation</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await saveEvaluationAction({
                    candidate_id: candidate.id,
                    ...evalForm,
                    job_id: evalForm.job_id || null,
                  });
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Scorecard evaluation saved");
                    setEvalForm({ ...evalForm, comments: "" });
                  }
                });
              }}
              className="space-y-4"
            >
              {(
                [
                  { key: "communication_score", label: "Communication (1-5)" },
                  { key: "skills_score", label: "Technical / Role Skills (1-5)" },
                  { key: "attitude_score", label: "Attitude & Ethics (1-5)" },
                  { key: "readiness_score", label: "Deployment Readiness (1-5)" },
                ] as const
              ).map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-ink">{item.label}</span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setEvalForm({ ...evalForm, [item.key]: num })}
                        className={`size-8 rounded-lg text-xs font-semibold transition ${
                          evalForm[item.key] === num
                            ? "bg-deep-teal text-white"
                            : "bg-mist text-charcoal hover:bg-mist/80"
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium">
                  Recommendation
                  <select
                    value={evalForm.recommendation}
                    onChange={(e) => setEvalForm({ ...evalForm, recommendation: e.target.value })}
                    className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                  >
                    <option value="strong_yes">Strong Yes</option>
                    <option value="yes">Yes</option>
                    <option value="consider">Consider</option>
                    <option value="no">No</option>
                  </select>
                </label>
                <label className="text-xs font-medium">
                  Job (optional)
                  <select
                    value={evalForm.job_id}
                    onChange={(e) => setEvalForm({ ...evalForm, job_id: e.target.value })}
                    className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                  >
                    <option value="">General evaluation</option>
                    {data.jobsList.map((j) => (
                      <option key={j.id} value={j.id}>{j.title}</option>
                    ))}
                  </select>
                </label>
              </div>
              <textarea
                rows={3}
                value={evalForm.comments}
                onChange={(e) => setEvalForm({ ...evalForm, comments: e.target.value })}
                placeholder="Evaluator observations..."
                className="w-full rounded-md border border-border bg-white p-3 text-sm"
              />
              <button type="submit" disabled={isPending} className="h-10 rounded-lg bg-deep-teal px-5 text-sm font-semibold text-white">
                {isPending ? "Saving..." : "Save Scorecard"}
              </button>
            </form>
          </section>

          <section className="admin-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">
              Evaluator History ({data.evaluations.length})
            </h2>
            {data.evaluations.length ? (
              <ul className="space-y-3">
                {data.evaluations.map((ev) => (
                  <li key={ev.id} className="rounded-xl border border-border p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-ink">
                          {ev.evaluator_name || ev.evaluator_email}
                        </p>
                        <p className="text-[11px] text-charcoal/60">{formatDateTimeKE(ev.created_at)}</p>
                      </div>
                      <div className="text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-deep-teal/10 px-2.5 py-0.5 text-xs font-bold text-deep-teal">
                          <Star className="size-3.5 fill-deep-teal" /> {Number(ev.overall_score).toFixed(1)}/5
                        </span>
                        <p className="mt-1 text-[11px] font-medium capitalize text-charcoal/70">
                          {ev.recommendation.replace(/_/g, " ")}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center text-[11px] bg-mist/40 rounded-lg p-2">
                      <div>Comm: <strong>{ev.communication_score}</strong></div>
                      <div>Skills: <strong>{ev.skills_score}</strong></div>
                      <div>Attitude: <strong>{ev.attitude_score}</strong></div>
                      <div>Ready: <strong>{ev.readiness_score}</strong></div>
                    </div>
                    {ev.comments && <p className="text-xs text-charcoal/80">{ev.comments}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-charcoal/60">No evaluations recorded yet.</p>
            )}
          </section>
        </div>
      )}

      {/* TAB 6: ASSESSMENTS */}
      {activeTab === "assessments" && (
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <section className="admin-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Assessment Score Donut</h2>
            <div className="relative mx-auto h-[200px] w-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      data.assessments.length
                        ? [
                            { name: "Passed", value: passedAssessments, color: "#08745b" },
                            { name: "Needs Retake", value: failedAssessments, color: "#c46a4b" },
                          ]
                        : [{ name: "None", value: 1, color: "#e5eae8" }]
                    }
                    dataKey="value"
                    innerRadius="68%"
                    outerRadius="92%"
                    stroke="none"
                  >
                    {(data.assessments.length
                      ? [
                          { name: "Passed", color: "#08745b" },
                          { name: "Needs Retake", color: "#c46a4b" },
                        ]
                      : [{ name: "None", color: "#e5eae8" }]
                    ).map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  {data.assessments.length > 0 && <Tooltip />}
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] uppercase text-charcoal/60">Avg Score</span>
                <span className="text-2xl font-bold text-ink tabular-nums">{avgAssessmentScore}%</span>
              </div>
            </div>
            <p className="text-center text-xs text-charcoal/70">
              {passedAssessments} passed · {failedAssessments} below pass mark
            </p>
          </section>

          <section className="admin-card p-6 space-y-5">
            <h2 className="text-lg font-semibold text-ink">Assessment Results</h2>
            {data.assessments.length ? (
              <ul className="divide-y divide-border">
                {data.assessments.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-ink">{a.title}</p>
                      <p className="text-xs text-charcoal/65">
                        {a.category} · {formatDateKE(a.assessed_at)} (Pass mark: {a.pass_mark}%)
                      </p>
                      {a.notes && <p className="mt-1 text-xs text-charcoal/75">{a.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold tabular-nums text-ink">{a.score_percent}%</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          a.passed ? "bg-emerald-500/15 text-emerald-700" : "bg-terracotta/15 text-terracotta"
                        }`}
                      >
                        {a.passed ? "Pass" : "Fail"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-charcoal/60">No test or assessment scores recorded yet.</p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await addAssessmentAction({
                    candidate_id: candidate.id,
                    title: assessForm.title,
                    category: assessForm.category,
                    score_percent: Number(assessForm.score_percent),
                    pass_mark: Number(assessForm.pass_mark),
                    assessed_at: assessForm.assessed_at,
                    notes: assessForm.notes,
                  });
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Assessment recorded");
                    setAssessForm({ ...assessForm, title: "", notes: "" });
                  }
                });
              }}
              className="space-y-3 border-t pt-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-charcoal/60">Record assessment</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <input required placeholder="Assessment name *" value={assessForm.title} onChange={(e) => setAssessForm({ ...assessForm, title: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm sm:col-span-2" />
                <select value={assessForm.category} onChange={(e) => setAssessForm({ ...assessForm, category: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm">
                  <option>Technical</option>
                  <option>Language</option>
                  <option>Readiness</option>
                  <option>Trade Test</option>
                  <option>Psychometric</option>
                </select>
                <input type="date" value={assessForm.assessed_at} onChange={(e) => setAssessForm({ ...assessForm, assessed_at: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input type="number" min={0} max={100} placeholder="Score %" value={assessForm.score_percent} onChange={(e) => setAssessForm({ ...assessForm, score_percent: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input type="number" min={0} max={100} placeholder="Pass mark %" value={assessForm.pass_mark} onChange={(e) => setAssessForm({ ...assessForm, pass_mark: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input placeholder="Notes" value={assessForm.notes} onChange={(e) => setAssessForm({ ...assessForm, notes: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm sm:col-span-2" />
              </div>
              <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                Save Assessment
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 7: APPLICATIONS */}
      {activeTab === "applications" && (
        <section className="admin-card p-6 space-y-4">
          <h2 className="text-lg font-semibold text-ink">
            Job Applications ({data.applications.length})
          </h2>
          {data.applications.length ? (
            <ul className="divide-y divide-border">
              {data.applications.map((app) => (
                <li key={app.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    {app.job ? (
                      <Link href={`/dashboard/jobs/${app.job.id}`} className="font-semibold text-ink hover:text-deep-teal">
                        {app.job.title}
                      </Link>
                    ) : (
                      <p className="font-semibold text-ink">Job Vacancy</p>
                    )}
                    <p className="text-xs text-charcoal/65">
                      {app.job?.employer} · {app.job?.location} · Applied {formatDateKE(app.applied_at)}
                    </p>
                    {app.cover_letter && (
                      <p className="mt-2 rounded-lg bg-mist/50 p-2.5 text-xs text-charcoal/80">
                        {app.cover_letter}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {app.match_score !== null && (
                      <span className="rounded-full bg-deep-teal/10 px-2.5 py-1 text-xs font-semibold text-deep-teal">
                        {app.match_score}% match
                      </span>
                    )}
                    <span className="rounded-full bg-mist px-3 py-1 text-xs font-semibold capitalize text-ink">
                      {app.status.replace(/_/g, " ")}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-charcoal/60">This candidate has not applied to specific jobs yet (talent pool registration).</p>
          )}
        </section>
      )}

      {/* TAB 8: NOTES & ACTIVITY */}
      {activeTab === "notes" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="admin-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Recruiter Notes & Communication</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!noteText.trim()) return;
                startTransition(async () => {
                  const res = await addCandidateNoteAction(candidate.id, noteText, notePinned);
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Note added");
                    setNoteText("");
                    setNotePinned(false);
                  }
                });
              }}
              className="space-y-2"
            >
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add screening note, interview feedback, or preference..."
                className="w-full rounded-lg border border-border bg-white p-3 text-sm"
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1.5 text-xs text-charcoal/75">
                  <input type="checkbox" checked={notePinned} onChange={(e) => setNotePinned(e.target.checked)} />
                  Pin to top
                </label>
                <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                  Save note
                </button>
              </div>
            </form>

            <ul className="space-y-2.5 border-t pt-4">
              {data.notes.length ? (
                data.notes.map((n) => (
                  <li key={n.id} className={`rounded-xl border p-3.5 text-sm ${n.is_pinned ? "border-golden-sand bg-golden-sand/10" : "border-border"}`}>
                    <div className="flex items-center justify-between text-[11px] text-charcoal/60">
                      <span className="font-semibold text-ink">{n.author_email}</span>
                      <span className="flex items-center gap-1">
                        {n.is_pinned && <Pin className="size-3 text-golden-sand" />}
                        {formatDateTimeKE(n.created_at)}
                      </span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-ink">{n.note}</p>
                  </li>
                ))
              ) : (
                <p className="text-xs text-charcoal/60">No notes added yet.</p>
              )}
            </ul>

            {/* Quick log message */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await logCommunicationAction({
                    candidate_id: candidate.id,
                    channel: commForm.channel,
                    recipient: commForm.channel === "email" ? candidate.email : candidate.phone,
                    subject: commForm.subject || null,
                    body: commForm.body,
                  });
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Communication logged");
                    setCommForm({ ...commForm, subject: "", body: "" });
                  }
                });
              }}
              className="space-y-2 border-t pt-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-charcoal/60">Log / Send Message</p>
              <div className="grid gap-2 sm:grid-cols-3">
                <select value={commForm.channel} onChange={(e) => setCommForm({ ...commForm, channel: e.target.value as typeof commForm.channel })} className="h-9 rounded-md border border-border bg-white px-2.5 text-xs">
                  <option value="email">Email</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="call">Phone call note</option>
                  <option value="sms">SMS note</option>
                </select>
                <input placeholder="Subject (optional)" value={commForm.subject} onChange={(e) => setCommForm({ ...commForm, subject: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-xs sm:col-span-2" />
              </div>
              <textarea required rows={2} placeholder="Message or call summary..." value={commForm.body} onChange={(e) => setCommForm({ ...commForm, body: e.target.value })} className="w-full rounded-md border border-border bg-white p-2.5 text-xs" />
              <button type="submit" disabled={isPending} className="h-9 rounded-lg border border-border bg-white px-4 text-xs font-semibold text-ink hover:bg-mist">
                Log communication
              </button>
            </form>
          </section>

          <section className="admin-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Activity & Comms Timeline</h2>
            <ul className="space-y-3">
              {data.communications.map((c) => (
                <li key={c.id} className="rounded-xl border border-border bg-mist/30 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-ink">
                    <span className="uppercase">{c.channel} · {c.status}</span>
                    <span className="text-charcoal/60">{formatDateTimeKE(c.created_at)}</span>
                  </div>
                  {c.subject && <p className="mt-1 font-medium">{c.subject}</p>}
                  <p className="mt-1 text-charcoal/80">{c.body}</p>
                </li>
              ))}
              {data.activity.map((act) => (
                <li key={act.id} className="flex items-start justify-between gap-2 border-b pb-2.5 text-xs">
                  <div>
                    <p className="font-semibold capitalize text-ink">{act.action.replace(/_/g, " ")}</p>
                    <p className="text-charcoal/60">By {act.performed_by || "system"}</p>
                  </div>
                  <span className="text-charcoal/55">{formatDateTimeKE(act.created_at)}</span>
                </li>
              ))}
              {!data.communications.length && !data.activity.length && (
                <p className="text-xs text-charcoal/60">No activity recorded yet.</p>
              )}
            </ul>
          </section>
        </div>
      )}

      {/* TAB 9: INTERVIEWS */}
      {activeTab === "interviews" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="admin-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Schedule Interview</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await scheduleInterviewAction({
                    candidate_id: candidate.id,
                    ...interviewForm,
                    job_id: interviewForm.job_id || null,
                    duration_minutes: Number(interviewForm.duration_minutes),
                  });
                  if (res.error) toast.error(res.error);
                  else toast.success("Interview scheduled");
                });
              }}
              className="space-y-3"
            >
              <input required placeholder="Interview title *" value={interviewForm.title} onChange={(e) => setInterviewForm({ ...interviewForm, title: e.target.value })} className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm" />
              <div className="grid gap-2 sm:grid-cols-2">
                <select value={interviewForm.interview_type} onChange={(e) => setInterviewForm({ ...interviewForm, interview_type: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm">
                  <option value="screening">Screening</option>
                  <option value="technical">Technical</option>
                  <option value="employer_panel">Employer panel</option>
                  <option value="orientation">Orientation</option>
                  <option value="final">Final</option>
                </select>
                <select value={interviewForm.job_id} onChange={(e) => setInterviewForm({ ...interviewForm, job_id: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm">
                  <option value="">General / Pool interview</option>
                  {data.jobsList.map((j) => (
                    <option key={j.id} value={j.id}>{j.title}</option>
                  ))}
                </select>
                <input required type="datetime-local" value={interviewForm.scheduled_at} onChange={(e) => setInterviewForm({ ...interviewForm, scheduled_at: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input type="number" min={10} placeholder="Duration (mins)" value={interviewForm.duration_minutes} onChange={(e) => setInterviewForm({ ...interviewForm, duration_minutes: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
              </div>
              <input placeholder="Location or video meeting link" value={interviewForm.location_or_link} onChange={(e) => setInterviewForm({ ...interviewForm, location_or_link: e.target.value })} className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm" />
              <input placeholder="Interviewer name" value={interviewForm.interviewer} onChange={(e) => setInterviewForm({ ...interviewForm, interviewer: e.target.value })} className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm" />
              <button type="submit" disabled={isPending} className="h-10 rounded-lg bg-deep-teal px-5 text-sm font-semibold text-white">
                Schedule Interview
              </button>
            </form>
          </section>

          <section className="admin-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Scheduled & Past Interviews</h2>
            {data.interviews.length ? (
              <ul className="space-y-3">
                {data.interviews.map((iv) => (
                  <li key={iv.id} className="rounded-xl border border-border p-4 text-sm space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-ink">{iv.title}</p>
                      <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                        {iv.status}
                      </span>
                    </div>
                    <p className="text-xs text-charcoal/70">
                      {formatDateTimeKE(iv.scheduled_at)} · {iv.duration_minutes} mins · {iv.location_or_link || "TBD"}
                    </p>
                    {iv.feedback && (
                      <p className="rounded bg-mist/50 p-2 text-xs text-ink">
                        Feedback ({iv.rating ?? "—"}/5): {iv.feedback}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-charcoal/60">No interviews scheduled for this candidate yet.</p>
            )}
          </section>
        </div>
      )}

      {/* TAB 10: READINESS & COMPLIANCE */}
      {activeTab === "compliance" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="admin-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="size-5 text-deep-teal" />
              <h2 className="text-lg font-semibold text-ink">Ethical Compliance & Readiness Status</h2>
            </div>
            <p className="text-xs text-charcoal/70">
              Status tracking only: UtuCrest never collects or retains original passports, IDs, or certificates.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await updateComplianceAction(candidate.id, complianceForm);
                  if (res.error) toast.error(res.error);
                  else toast.success("Compliance statuses updated");
                });
              }}
              className="space-y-4"
            >
              <label className="block text-xs font-medium">
                Certificate of Good Conduct (Status Only)
                <select
                  value={complianceForm.compliance_good_conduct_status}
                  onChange={(e) => setComplianceForm({ ...complianceForm, compliance_good_conduct_status: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                >
                  <option value="not_started">Not started</option>
                  <option value="in_progress">In progress (eCitizen)</option>
                  <option value="verified">Verified by candidate</option>
                  <option value="expired">Expired / Needs renewal</option>
                </select>
              </label>
              <label className="block text-xs font-medium">
                Medical Clearance (Status Only)
                <select
                  value={complianceForm.compliance_medical_status}
                  onChange={(e) => setComplianceForm({ ...complianceForm, compliance_medical_status: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                >
                  <option value="not_started">Not started</option>
                  <option value="in_progress">Scheduled / Pending</option>
                  <option value="cleared">Cleared</option>
                  <option value="expired">Expired</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={complianceForm.references_verified}
                  onChange={(e) => setComplianceForm({ ...complianceForm, references_verified: e.target.checked })}
                  className="size-4"
                />
                References verified
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={complianceForm.consent_privacy}
                  onChange={(e) => setComplianceForm({ ...complianceForm, consent_privacy: e.target.checked })}
                  className="size-4"
                />
                Kenya Data Protection Act consent recorded ({candidate.consent_recorded_at ? formatDateKE(candidate.consent_recorded_at) : "Pending"})
              </label>
              <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                Save compliance status
              </button>
            </form>
          </section>

          <section className="admin-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="size-5 text-deep-teal" />
              <h2 className="text-lg font-semibold text-ink">Worker-Readiness Training Modules</h2>
            </div>
            {data.training.length ? (
              <ul className="space-y-2.5">
                {data.training.map((tr) => (
                  <li key={tr.id} className="rounded-xl border border-border p-3.5 text-sm">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-ink">{tr.module_name}</p>
                      <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                        {tr.status.replace(/_/g, " ")} · {tr.completion_percent}%
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-charcoal/65">
                      {tr.cohort ? `Cohort: ${tr.cohort}` : "General readiness"} {tr.trainer ? `· Trainer: ${tr.trainer}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-charcoal/60">No training modules recorded yet.</p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await addTrainingRecordAction(candidate.id, {
                    module_name: trainingForm.module_name,
                    cohort: trainingForm.cohort,
                    status: trainingForm.status,
                    completion_percent: Number(trainingForm.completion_percent),
                    trainer: trainingForm.trainer,
                  });
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Training record saved");
                    setTrainingForm({ ...trainingForm, module_name: "" });
                  }
                });
              }}
              className="space-y-2 border-t pt-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-charcoal/60">Enroll / Record training</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input required placeholder="Module name *" value={trainingForm.module_name} onChange={(e) => setTrainingForm({ ...trainingForm, module_name: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input placeholder="Cohort (e.g. Q4-2026)" value={trainingForm.cohort} onChange={(e) => setTrainingForm({ ...trainingForm, cohort: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <select value={trainingForm.status} onChange={(e) => setTrainingForm({ ...trainingForm, status: e.target.value as typeof trainingForm.status })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm">
                  <option value="enrolled">Enrolled</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>
                <input type="number" min={0} max={100} placeholder="Completion %" value={trainingForm.completion_percent} onChange={(e) => setTrainingForm({ ...trainingForm, completion_percent: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
              </div>
              <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                Add training module
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 11: PLACEMENT & WELFARE */}
      {activeTab === "placement" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="admin-card p-6 space-y-5">
            <div className="flex items-center gap-2">
              <HeartHandshake className="size-5 text-deep-teal" />
              <h2 className="text-lg font-semibold text-ink">Placements & Ethical Safeguards</h2>
            </div>
            {data.placements.length ? (
              <ul className="space-y-3">
                {data.placements.map((pl) => (
                  <li key={pl.id} className="rounded-xl border border-border p-4 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-ink">{pl.role_title}</p>
                        <p className="text-xs text-charcoal/70">{pl.employer_name} · {pl.corridor}</p>
                      </div>
                      {pl.grievance_flag ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-terracotta/15 px-2.5 py-0.5 text-xs font-semibold text-terracotta">
                          <AlertTriangle className="size-3.5" /> Grievance Flag
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="size-3.5" /> {pl.status}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-charcoal/65">
                      Deployed {formatDateKE(pl.deployment_date)} · Model: {pl.employment_model.replace(/_/g, " ")}
                    </p>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded bg-mist px-2 py-0.5">
                        Zero fee: {pl.zero_fee_confirmed ? "Confirmed" : "Check"}
                      </span>
                      <span className="rounded bg-mist px-2 py-0.5">
                        Transparent contract: {pl.contract_transparent ? "Yes" : "Pending"}
                      </span>
                      <span className="rounded bg-mist px-2 py-0.5">
                        Docs with worker: {pl.documents_returned_confirmed ? "Confirmed" : "Check"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-charcoal/60">No placement recorded yet.</p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await createPlacementAction({
                    candidate_id: candidate.id,
                    ...placementForm,
                  });
                  if (res.error) toast.error(res.error);
                  else toast.success("Placement recorded");
                });
              }}
              className="space-y-3 border-t pt-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-charcoal/60">Record placement</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <input required placeholder="Employer name *" value={placementForm.employer_name} onChange={(e) => setPlacementForm({ ...placementForm, employer_name: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <input required placeholder="Role title *" value={placementForm.role_title} onChange={(e) => setPlacementForm({ ...placementForm, role_title: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
                <select value={placementForm.corridor} onChange={(e) => setPlacementForm({ ...placementForm, corridor: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm">
                  {DESTINATION_CORRIDORS.map((c) => <option key={c}>{c}</option>)}
                </select>
                <select value={placementForm.employment_model} onChange={(e) => setPlacementForm({ ...placementForm, employment_model: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm">
                  <option value="direct_placement">Direct placement</option>
                  <option value="outsourced_eor">Outsourced (EOR: PAYE/NSSF/AHL/WIBA)</option>
                </select>
                <input type="date" value={placementForm.deployment_date} onChange={(e) => setPlacementForm({ ...placementForm, deployment_date: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm" />
              </div>
              <div className="space-y-1.5 text-xs">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={placementForm.zero_fee_confirmed} onChange={(e) => setPlacementForm({ ...placementForm, zero_fee_confirmed: e.target.checked })} />
                  Zero placement fee charged to worker confirmed
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={placementForm.contract_transparent} onChange={(e) => setPlacementForm({ ...placementForm, contract_transparent: e.target.checked })} />
                  Written, transparent contract explained to worker
                </label>
              </div>
              <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                Save placement
              </button>
            </form>
          </section>

          <section className="admin-card p-6 space-y-4">
            <h2 className="text-lg font-semibold text-ink">Post-Deployment Welfare Check-ins</h2>
            {data.checkins.length ? (
              <ul className="space-y-2.5">
                {data.checkins.map((ch) => (
                  <li key={ch.id} className="rounded-xl border border-border p-3.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink">
                        {formatDateKE(ch.checkin_date)} · {ch.channel}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          ch.wellbeing_status === "good"
                            ? "bg-emerald-500/15 text-emerald-700"
                            : ch.wellbeing_status === "needs_support"
                            ? "bg-golden-sand/25 text-ink"
                            : "bg-terracotta/15 text-terracotta"
                        }`}
                      >
                        {ch.wellbeing_status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-charcoal/80">{ch.summary}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-charcoal/60">No welfare check-ins logged yet.</p>
            )}

            {data.placements.length > 0 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const res = await addWelfareCheckinAction({
                      ...checkinForm,
                      placement_id: checkinForm.placement_id || data.placements[0].id,
                      candidate_id: candidate.id,
                    });
                    if (res.error) toast.error(res.error);
                    else {
                      toast.success("Welfare check-in recorded");
                      setCheckinForm({ ...checkinForm, summary: "" });
                    }
                  });
                }}
                className="space-y-2 border-t pt-4"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-charcoal/60">Log check-in</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input type="date" value={checkinForm.checkin_date} onChange={(e) => setCheckinForm({ ...checkinForm, checkin_date: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-xs" />
                  <select value={checkinForm.wellbeing_status} onChange={(e) => setCheckinForm({ ...checkinForm, wellbeing_status: e.target.value as typeof checkinForm.wellbeing_status })} className="h-9 rounded-md border border-border bg-white px-2.5 text-xs">
                    <option value="good">Good / Settled</option>
                    <option value="needs_support">Needs support</option>
                    <option value="urgent_escalation">Urgent grievance escalation</option>
                  </select>
                </div>
                <textarea required rows={2} placeholder="Check-in summary..." value={checkinForm.summary} onChange={(e) => setCheckinForm({ ...checkinForm, summary: e.target.value })} className="w-full rounded-md border border-border bg-white p-2.5 text-xs" />
                <button type="submit" disabled={isPending} className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                  Record check-in
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
