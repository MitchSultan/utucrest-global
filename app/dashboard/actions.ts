"use server";

import { revalidatePath } from "next/cache";
import type { ContentActionState } from "@/components/dashboard/types";
import { getAdminContext } from "@/lib/admin";
import { logAuditEvent } from "@/lib/audit";
import type { EmploymentType, InsightStatus, JobStatus } from "@/lib/database.types";

function value(formData: FormData, key: string) {
  return formData.get(key)?.toString().trim() || "";
}

function toSlug(input: string) {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function textList(input: string) {
  return input
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

interface JobInput {
  slug: string;
  title: string;
  employer: string;
  sector_name: string;
  location: string;
  employment_type: EmploymentType;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  posted_date: string;
  closing_date: string | null;
  summary: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  candidate_notes: string | null;
  status: JobStatus;
  is_featured: boolean;
  is_urgent?: boolean;
  destination_corridor?: string;
  required_skills?: string[];
}

const employmentTypes: EmploymentType[] = ["Full-time", "Part-time", "Contract", "Internship"];
const jobStatuses: JobStatus[] = ["draft", "published", "closed", "filled"];
const insightStatuses: InsightStatus[] = ["draft", "published", "archived"];

function isEmploymentType(value: string): value is EmploymentType {
  return employmentTypes.some((employmentType) => employmentType === value);
}

function isJobStatus(value: string): value is JobStatus {
  return jobStatuses.some((status) => status === value);
}

function isInsightStatus(value: string): value is InsightStatus {
  return insightStatuses.some((status) => status === value);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function parseJobInput(
  formData: FormData,
  allowedStatuses: readonly JobStatus[],
): { data: JobInput } | { error: string } {
  const title = value(formData, "title");
  const slug = toSlug(value(formData, "slug") || title);
  const employer = value(formData, "employer");
  const sector = value(formData, "sector");
  const location = value(formData, "location");
  const summary = value(formData, "summary");
  const employmentType = value(formData, "employment_type");
  const status = value(formData, "status");

  if (!title || !slug || !employer || !sector || !location || !summary) {
    return { error: "Complete all required job fields." };
  }
  if (!isEmploymentType(employmentType)) {
    return { error: "Choose a valid employment type." };
  }
  if (!isJobStatus(status) || !allowedStatuses.includes(status)) {
    return { error: "Choose a valid job status." };
  }

  const salaryMinValue = value(formData, "salary_min");
  const salaryMaxValue = value(formData, "salary_max");
  const salaryMin = salaryMinValue ? Number(salaryMinValue) : null;
  const salaryMax = salaryMaxValue ? Number(salaryMaxValue) : null;
  if (
    (salaryMin !== null && (!Number.isInteger(salaryMin) || salaryMin < 0)) ||
    (salaryMax !== null && (!Number.isInteger(salaryMax) || salaryMax < 0)) ||
    (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax)
  ) {
    return { error: "Enter a valid salary range." };
  }

  const postedDate = value(formData, "posted_date") || new Date().toISOString().slice(0, 10);
  const closingDate = value(formData, "closing_date") || null;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(postedDate) ||
    (closingDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(closingDate)) ||
    (closingDate !== null && closingDate < postedDate)
  ) {
    return { error: "Enter valid job dates; the closing date cannot be before the posted date." };
  }

  return {
    data: {
      slug,
      title,
      employer,
      sector_name: sector,
      location,
      employment_type: employmentType,
      salary_min: salaryMin,
      salary_max: salaryMax,
      salary_currency: value(formData, "salary_currency") || "KES",
      posted_date: postedDate,
      closing_date: closingDate,
      summary,
      responsibilities: textList(value(formData, "responsibilities")),
      requirements: textList(value(formData, "requirements")),
      benefits: textList(value(formData, "benefits")),
      candidate_notes: value(formData, "candidate_notes") || null,
      status,
      is_featured: formData.get("is_featured") === "on",
      is_urgent: formData.get("is_urgent") === "on",
      destination_corridor: value(formData, "destination_corridor") || "Kenya",
      required_skills: value(formData, "required_skills")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    },
  };
}

interface InsightInput {
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  author: string;
  reading_time: number;
  cover_image_url: string | null;
  status: InsightStatus;
  published_date: string | null;
}

function parseInsightInput(
  formData: FormData,
  allowedStatuses: readonly InsightStatus[],
): { data: InsightInput } | { error: string } {
  const title = value(formData, "title");
  const slug = toSlug(value(formData, "slug") || title);
  const category = value(formData, "category");
  const excerpt = value(formData, "excerpt");
  const content = value(formData, "content");
  const author = value(formData, "author") || "Utu Crest Editorial";
  const status = value(formData, "status");
  const readingTime = Number(value(formData, "reading_time") || "5");

  if (!title || !slug || !category || !excerpt || !content) {
    return { error: "Complete all required article fields." };
  }
  if (!isInsightStatus(status) || !allowedStatuses.includes(status)) {
    return { error: "Choose a valid article status." };
  }
  if (!Number.isInteger(readingTime) || readingTime < 1 || readingTime > 120) {
    return { error: "Reading time must be between 1 and 120 minutes." };
  }

  const enteredDate = value(formData, "published_date");
  const publishedDate =
    status === "published"
      ? enteredDate || new Date().toISOString().slice(0, 10)
      : status === "archived"
        ? enteredDate || null
        : null;
  if (publishedDate && !/^\d{4}-\d{2}-\d{2}$/.test(publishedDate)) {
    return { error: "Enter a valid published date." };
  }

  const coverImageUrl = value(formData, "cover_image_url");
  if (coverImageUrl) {
    try {
      if (!["http:", "https:"].includes(new URL(coverImageUrl).protocol)) {
        return { error: "Cover image URL must use HTTP or HTTPS." };
      }
    } catch {
      return { error: "Enter a valid cover image URL." };
    }
  }

  return {
    data: {
      slug,
      title,
      category,
      excerpt,
      content,
      author,
      reading_time: readingTime,
      cover_image_url: coverImageUrl || null,
      status,
      published_date: publishedDate,
    },
  };
}

export async function createJobAction(
  _previousState: ContentActionState,
  formData: FormData,
): Promise<ContentActionState> {
  const context = await getAdminContext();
  if (!context) return { error: "You must be signed in as an administrator." };

  const parsed = parseJobInput(formData, ["draft", "published"]);
  if ("error" in parsed) return { error: parsed.error };

  const { data: createdJob, error } = await context.supabase
    .from("jobs")
    .insert(parsed.data)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not create job:", error.message);
    return {
      error: error.code === "23505"
        ? "That URL slug is already in use."
        : "The job could not be saved. Check the database configuration and try again.",
    };
  }

  if (createdJob) {
    await logAuditEvent(context.supabase, {
      entityType: "job",
      entityId: createdJob.id,
      action: "created",
      performedBy: context.user.email ?? "admin",
      details: { title: parsed.data.title, status: parsed.data.status },
    });
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/jobs");
  revalidatePath("/jobs");
  revalidatePath(`/jobs/${parsed.data.slug}`);
  return { success: "Job saved." };
}

export async function updateJobAction(
  jobId: string,
  _previousState: ContentActionState,
  formData: FormData,
): Promise<ContentActionState> {
  const context = await getAdminContext();
  if (!context) return { error: "You must be signed in as an administrator." };
  if (!isUuid(jobId)) return { error: "Invalid job." };

  const parsed = parseJobInput(formData, jobStatuses);
  if ("error" in parsed) return { error: parsed.error };

  const { data: currentJob, error: lookupError } = await context.supabase
    .from("jobs")
    .select("slug")
    .eq("id", jobId)
    .maybeSingle();
  if (lookupError) {
    console.error("Could not find job to update:", lookupError.message);
    return { error: "The job could not be loaded. Refresh and try again." };
  }
  if (!currentJob) return { error: "This job no longer exists." };

  const { data: updatedJob, error } = await context.supabase
    .from("jobs")
    .update({
      ...parsed.data,
      ...(parsed.data.status === "filled" ? { filled_at: new Date().toISOString() } : {}),
    })
    .eq("id", jobId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not update job:", error.message);
    return {
      error: error.code === "23505"
        ? "That URL slug is already in use."
        : "The job could not be updated. Check the database configuration and try again.",
    };
  }
  if (!updatedJob) return { error: "This job no longer exists." };

  await logAuditEvent(context.supabase, {
    entityType: "job",
    entityId: jobId,
    action: "updated",
    performedBy: context.user.email ?? "admin",
    details: { title: parsed.data.title, status: parsed.data.status },
  });

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/jobs");
  revalidatePath(`/dashboard/jobs/${jobId}`);
  revalidatePath("/jobs");
  revalidatePath(`/jobs/${currentJob.slug}`);
  revalidatePath(`/jobs/${parsed.data.slug}`);
  return { success: "Job updated." };
}

export async function deleteJobAction(
  jobId: string,
  _previousState: ContentActionState,
  _formData: FormData,
): Promise<ContentActionState> {
  void _previousState;
  void _formData;

  const context = await getAdminContext();
  if (!context) return { error: "You must be signed in as an administrator." };
  if (!isUuid(jobId)) return { error: "Invalid job." };

  const { data: job, error: lookupError } = await context.supabase
    .from("jobs")
    .select("slug")
    .eq("id", jobId)
    .maybeSingle();
  if (lookupError) {
    console.error("Could not find job to delete:", lookupError.message);
    return { error: "The job could not be loaded. Refresh and try again." };
  }
  if (!job) return { error: "This job no longer exists." };

  const { data: deletedJob, error } = await context.supabase
    .from("jobs")
    .delete()
    .eq("id", jobId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not delete job:", error.message);
    return { error: "The job could not be deleted. Refresh and try again." };
  }
  if (!deletedJob) return { error: "This job no longer exists." };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/jobs");
  revalidatePath("/jobs");
  revalidatePath(`/jobs/${job.slug}`);
  return { success: "Job and its linked applications were deleted." };
}

export async function createInsightAction(
  _previousState: ContentActionState,
  formData: FormData,
): Promise<ContentActionState> {
  const context = await getAdminContext();
  if (!context) return { error: "You must be signed in as an administrator." };

  const parsed = parseInsightInput(formData, ["draft", "published"]);
  if ("error" in parsed) return { error: parsed.error };

  const { error } = await context.supabase.from("insights").insert(parsed.data);

  if (error) {
    console.error("Could not create article:", error.message);
    return {
      error: error.code === "23505"
        ? "That URL slug is already in use."
        : "The article could not be saved. Check the database configuration and try again.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/insights");
  revalidatePath("/insights");
  revalidatePath(`/insights/${parsed.data.slug}`);
  return { success: "Article saved." };
}

export async function updateInsightAction(
  insightId: string,
  _previousState: ContentActionState,
  formData: FormData,
): Promise<ContentActionState> {
  const context = await getAdminContext();
  if (!context) return { error: "You must be signed in as an administrator." };
  if (!isUuid(insightId)) return { error: "Invalid article." };

  const parsed = parseInsightInput(formData, insightStatuses);
  if ("error" in parsed) return { error: parsed.error };

  const { data: currentInsight, error: lookupError } = await context.supabase
    .from("insights")
    .select("slug")
    .eq("id", insightId)
    .maybeSingle();
  if (lookupError) {
    console.error("Could not find article to update:", lookupError.message);
    return { error: "The article could not be loaded. Refresh and try again." };
  }
  if (!currentInsight) return { error: "This article no longer exists." };

  const { data: updatedInsight, error } = await context.supabase
    .from("insights")
    .update(parsed.data)
    .eq("id", insightId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not update article:", error.message);
    return {
      error: error.code === "23505"
        ? "That URL slug is already in use."
        : "The article could not be updated. Check the database configuration and try again.",
    };
  }
  if (!updatedInsight) return { error: "This article no longer exists." };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/insights");
  revalidatePath("/insights");
  revalidatePath(`/insights/${currentInsight.slug}`);
  revalidatePath(`/insights/${parsed.data.slug}`);
  return { success: "Article updated." };
}

export async function deleteInsightAction(
  insightId: string,
  _previousState: ContentActionState,
  _formData: FormData,
): Promise<ContentActionState> {
  void _previousState;
  void _formData;

  const context = await getAdminContext();
  if (!context) return { error: "You must be signed in as an administrator." };
  if (!isUuid(insightId)) return { error: "Invalid article." };

  const { data: insight, error: lookupError } = await context.supabase
    .from("insights")
    .select("slug")
    .eq("id", insightId)
    .maybeSingle();
  if (lookupError) {
    console.error("Could not find article to delete:", lookupError.message);
    return { error: "The article could not be loaded. Refresh and try again." };
  }
  if (!insight) return { error: "This article no longer exists." };

  const { data: deletedInsight, error } = await context.supabase
    .from("insights")
    .delete()
    .eq("id", insightId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Could not delete article:", error.message);
    return { error: "The article could not be deleted. Refresh and try again." };
  }
  if (!deletedInsight) return { error: "This article no longer exists." };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/insights");
  revalidatePath("/insights");
  revalidatePath(`/insights/${insight.slug}`);
  return { success: "Article deleted." };
}
