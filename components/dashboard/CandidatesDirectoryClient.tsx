"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  LayoutGrid,
  List,
  Mail,
  Plus,
  Search,
  Star,
  Tag,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  bulkCandidatesAction,
  createCandidateAction,
  toggleShortlistAction,
  updateCandidateStageAction,
} from "@/app/dashboard/candidates/actions";
import type { CandidateStatus, DbCandidate } from "@/lib/database.types";
import {
  DESTINATION_CORRIDORS,
  KENYAN_COUNTIES,
  formatDateKE,
} from "@/lib/kenya";
import { toCsvCell } from "@/lib/audit";

export interface CandidateDirectoryRow extends DbCandidate {
  skills: string[];
  evalAvg: number | null;
  evalCount: number;
}

const stageColors: Record<CandidateStatus, string> = {
  registered: "bg-sky-500/12 text-sky-700",
  screening: "bg-golden-sand/25 text-ink",
  prepared: "bg-violet-500/12 text-violet-700",
  available: "bg-deep-teal/12 text-deep-teal",
  placed: "bg-emerald-500/15 text-emerald-700",
  inactive: "bg-mist text-charcoal/70",
};

export function CandidatesDirectoryClient({
  rows,
  totalCount,
  page,
  pageSize,
  initialFilters,
  openAddOnMount,
}: {
  rows: CandidateDirectoryRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  initialFilters: {
    q: string;
    status: string;
    skill: string;
    expMin: string;
    expMax: string;
    county: string;
    destination: string;
    availability: string;
    language: string;
    tag: string;
    source: string;
    dateFrom: string;
    dateTo: string;
    shortlisted: boolean;
    archived: boolean;
    sort: string;
    dir: string;
  };
  openAddOnMount?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [addModalOpen, setAddModalOpen] = useState(Boolean(openAddOnMount));
  const [bulkEmailOpen, setBulkEmailOpen] = useState(false);
  const [bulkValue, setBulkValue] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [isPending, startTransition] = useTransition();

  // Filter state
  const [q, setQ] = useState(initialFilters.q);
  const [status, setStatus] = useState(initialFilters.status);
  const [skill, setSkill] = useState(initialFilters.skill);
  const [expMin, setExpMin] = useState(initialFilters.expMin);
  const [expMax, setExpMax] = useState(initialFilters.expMax);
  const [county, setCounty] = useState(initialFilters.county);
  const [destination, setDestination] = useState(initialFilters.destination);
  const [availability, setAvailability] = useState(initialFilters.availability);
  const [language, setLanguage] = useState(initialFilters.language);
  const [tag, setTag] = useState(initialFilters.tag);
  const [source, setSource] = useState(initialFilters.source);
  const [dateFrom, setDateFrom] = useState(initialFilters.dateFrom);
  const [dateTo, setDateTo] = useState(initialFilters.dateTo);
  const [shortlisted, setShortlisted] = useState(initialFilters.shortlisted);
  const [archived, setArchived] = useState(initialFilters.archived);

  // Add candidate form state
  const [newCandidate, setNewCandidate] = useState({
    first_name: "",
    last_name: "",
    email: "",
    phone: "+254",
    current_title: "",
    county: "Nairobi",
    skill_level: "Skilled",
    years_experience: "",
    availability: "Immediate",
    salary_expectation_min: "",
    source: "manual",
    assigned_recruiter: "",
    languages: "English, Swahili",
    skills: "",
    destination_preference: ["Kenya"] as string[],
    professional_summary: "",
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const applyFilters = (overrides: Record<string, string | boolean | number> = {}) => {
    const params = new URLSearchParams(searchParams.toString());
    const next = {
      q,
      status,
      skill,
      expMin,
      expMax,
      county,
      destination,
      availability,
      language,
      tag,
      source,
      dateFrom,
      dateTo,
      shortlisted: shortlisted ? "1" : "",
      archived: archived ? "1" : "",
      sort: initialFilters.sort,
      dir: initialFilters.dir,
      page: "1",
      ...overrides,
    };

    Object.entries(next).forEach(([k, v]) => {
      const str = String(v ?? "").trim();
      if (!str || str === "false") {
        params.delete(k);
      } else {
        params.set(k, str);
      }
    });
    params.delete("new");
    router.push(`/dashboard/candidates?${params.toString()}`);
  };

  const resetFilters = () => {
    setQ("");
    setStatus("");
    setSkill("");
    setExpMin("");
    setExpMax("");
    setCounty("");
    setDestination("");
    setAvailability("");
    setLanguage("");
    setTag("");
    setSource("");
    setDateFrom("");
    setDateTo("");
    setShortlisted(false);
    setArchived(false);
    router.push("/dashboard/candidates");
  };

  const toggleSort = (col: string) => {
    const nextDir =
      initialFilters.sort === col && initialFilters.dir === "desc" ? "asc" : "desc";
    applyFilters({ sort: col, dir: nextDir, page: 1 });
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === rows.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(rows.map((r) => r.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleShortlist = (row: CandidateDirectoryRow) => {
    const next = !row.is_shortlisted;
    startTransition(async () => {
      const res = await toggleShortlistAction(row.id, next);
      if (res.error) toast.error(res.error);
      else toast.success(next ? "Candidate shortlisted" : "Removed from shortlist");
    });
  };

  const handleStageChange = (id: string, nextStatus: CandidateStatus) => {
    startTransition(async () => {
      const res = await updateCandidateStageAction(id, nextStatus);
      if (res.error) toast.error(res.error);
      else toast.success(`Stage updated to ${nextStatus}`);
    });
  };

  const runBulk = (action: "stage" | "assign" | "tag" | "archive", value?: string) => {
    if (!selectedIds.length) return;
    startTransition(async () => {
      const res = await bulkCandidatesAction({ candidateIds: selectedIds, action, value });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Updated ${selectedIds.length} candidate(s)`);
      setSelectedIds([]);
      setBulkValue("");
    });
  };

  const handleExportCsv = () => {
    const exportRows = selectedIds.length
      ? rows.filter((r) => selectedIds.includes(r.id))
      : rows;
    const headers = [
      "First Name",
      "Last Name",
      "Email",
      "Phone",
      "Title",
      "County",
      "Stage",
      "Experience Years",
      "Skills",
      "Source",
      "Assigned Recruiter",
      "Date Added",
    ];
    const lines = [
      headers.map(toCsvCell).join(","),
      ...exportRows.map((r) =>
        [
          r.first_name,
          r.last_name,
          r.email,
          r.phone,
          r.current_title ?? "",
          r.county ?? r.location ?? "",
          r.status,
          r.years_experience ?? "",
          r.skills.join("; "),
          r.source ?? "talent_pool",
          r.assigned_recruiter ?? "",
          formatDateKE(r.created_at),
        ]
          .map(toCsvCell)
          .join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `utucrest-candidates-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${exportRows.length} candidate(s) to CSV`);
  };

  const handleCreateCandidate = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createCandidateAction({
        first_name: newCandidate.first_name,
        last_name: newCandidate.last_name,
        email: newCandidate.email,
        phone: newCandidate.phone,
        current_title: newCandidate.current_title || null,
        county: newCandidate.county || null,
        location: newCandidate.county ? `${newCandidate.county}, Kenya` : null,
        skill_level: newCandidate.skill_level,
        years_experience: newCandidate.years_experience
          ? Number(newCandidate.years_experience)
          : null,
        availability: newCandidate.availability || null,
        salary_expectation_min: newCandidate.salary_expectation_min
          ? Number(newCandidate.salary_expectation_min)
          : null,
        source: newCandidate.source,
        assigned_recruiter: newCandidate.assigned_recruiter || null,
        languages: newCandidate.languages
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        skills: newCandidate.skills
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        destination_preference: newCandidate.destination_preference,
        open_to_international: newCandidate.destination_preference.some((d) => d !== "Kenya"),
        professional_summary: newCandidate.professional_summary || null,
      });

      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Candidate added to talent pool");
      setAddModalOpen(false);
      if (res.id) router.push(`/dashboard/candidates/${res.id}`);
    });
  };

  const handleBulkEmailSend = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await bulkCandidatesAction({
        candidateIds: selectedIds,
        action: "email",
        emailSubject,
        emailBody,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Email logged for ${selectedIds.length} candidate(s)`);
      setBulkEmailOpen(false);
      setEmailSubject("");
      setEmailBody("");
      setSelectedIds([]);
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-deep-teal">Talent Pool</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Candidates ({totalCount.toLocaleString()})
          </h1>
          <p className="mt-1 text-sm text-charcoal/65">
            Search, screen, evaluate, and place candidates across Kenya and global corridors. Zero fees.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-white px-3.5 text-sm font-medium text-ink hover:bg-mist"
          >
            <Download className="size-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white shadow-sm hover:bg-deep-teal-hover"
          >
            <Plus className="size-4" />
            Add candidate
          </button>
        </div>
      </header>

      {/* Search + Quick Filters + View Toggle */}
      <section className="admin-card p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters();
            }}
            className="flex min-w-[240px] flex-1 items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-charcoal/45" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search name, email, phone (+254...), role, or skill..."
                className="h-10 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-sm focus:border-deep-teal focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-10 rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white hover:bg-deep-teal-hover"
            >
              Search
            </button>
          </form>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              applyFilters({ status: e.target.value });
            }}
            aria-label="Filter by stage"
            className="h-10 rounded-lg border border-border bg-white px-3 text-sm"
          >
            <option value="">All stages</option>
            <option value="registered">Registered (New)</option>
            <option value="screening">Screening</option>
            <option value="prepared">Prepared</option>
            <option value="available">Available</option>
            <option value="placed">Placed</option>
            <option value="inactive">Inactive</option>
          </select>

          <button
            type="button"
            onClick={() => {
              const next = !shortlisted;
              setShortlisted(next);
              applyFilters({ shortlisted: next ? "1" : "" });
            }}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition ${
              shortlisted
                ? "border-golden-sand bg-golden-sand/20 text-ink"
                : "border-border bg-white text-charcoal/75 hover:bg-mist"
            }`}
          >
            <Star className={`size-4 ${shortlisted ? "fill-golden-sand text-golden-sand" : ""}`} />
            Shortlisted
          </button>

          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-sm font-medium text-ink hover:bg-mist"
          >
            <Filter className="size-4" />
            Filters
          </button>

          <div className="inline-flex rounded-lg border border-border bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              className={`rounded-md p-1.5 ${viewMode === "table" ? "bg-deep-teal text-white" : "text-charcoal/65"}`}
            >
              <List className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-label="Card view"
              className={`rounded-md p-1.5 ${viewMode === "cards" ? "bg-deep-teal text-white" : "text-charcoal/65"}`}
            >
              <LayoutGrid className="size-4" />
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="grid gap-3 border-t pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-charcoal/80">
              Skill keyword
              <input
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                placeholder="e.g. Nursing, React, Welding"
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-charcoal/80">
              County
              <select
                value={county}
                onChange={(e) => setCounty(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              >
                <option value="">Any county</option>
                {KENYAN_COUNTIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-charcoal/80">
              Destination preference
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              >
                <option value="">All corridors</option>
                {DESTINATION_CORRIDORS.map((corridor) => (
                  <option key={corridor} value={corridor}>{corridor}</option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-medium text-charcoal/80">
                Min yrs exp
                <input
                  type="number"
                  min={0}
                  value={expMin}
                  onChange={(e) => setExpMin(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                />
              </label>
              <label className="text-xs font-medium text-charcoal/80">
                Max yrs exp
                <input
                  type="number"
                  min={0}
                  value={expMax}
                  onChange={(e) => setExpMax(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                />
              </label>
            </div>
            <label className="text-xs font-medium text-charcoal/80">
              Availability
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              >
                <option value="">Any</option>
                <option value="Immediate">Immediate</option>
                <option value="2 weeks">2 weeks notice</option>
                <option value="1 month">1 month notice</option>
              </select>
            </label>
            <label className="text-xs font-medium text-charcoal/80">
              Language
              <input
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="e.g. Swahili, German, Arabic"
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-charcoal/80">
              Tag
              <input
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="e.g. Cohort-Q4"
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-charcoal/80">
              Source
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              >
                <option value="">All sources</option>
                <option value="talent_pool">Talent pool form</option>
                <option value="job_application">Job application</option>
                <option value="manual">Manual entry</option>
                <option value="referral">Referral</option>
                <option value="walk_in">Walk-in</option>
              </select>
            </label>
            <label className="text-xs font-medium text-charcoal/80">
              Added from
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-charcoal/80">
              Added to
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 self-end pb-2 text-xs font-medium text-ink">
              <input
                type="checkbox"
                checked={archived}
                onChange={(e) => setArchived(e.target.checked)}
                className="size-4"
              />
              Show archived candidates
            </label>
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => applyFilters()}
                className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white hover:bg-deep-teal-hover"
              >
                Apply filters
              </button>
              <button
                type="button"
                onClick={resetFilters}
                className="h-9 rounded-lg border border-border px-3 text-xs font-medium text-charcoal hover:bg-mist"
              >
                Reset
              </button>
            </div>
          </div>
        )}

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-deep-teal/30 bg-deep-teal/5 px-4 py-2.5 text-xs">
            <span className="font-semibold text-deep-teal">
              {selectedIds.length} selected
            </span>
            <select
              onChange={(e) => {
                if (e.target.value) runBulk("stage", e.target.value);
                e.target.value = "";
              }}
              defaultValue=""
              className="h-8 rounded-md border border-border bg-white px-2"
            >
              <option value="">Change stage...</option>
              <option value="screening">Screening</option>
              <option value="prepared">Prepared</option>
              <option value="available">Available</option>
              <option value="placed">Placed</option>
              <option value="inactive">Inactive</option>
            </select>
            <div className="flex items-center gap-1">
              <input
                value={bulkValue}
                onChange={(e) => setBulkValue(e.target.value)}
                placeholder="Recruiter or tag..."
                className="h-8 w-36 rounded-md border border-border bg-white px-2"
              />
              <button
                type="button"
                disabled={!bulkValue.trim() || isPending}
                onClick={() => runBulk("assign", bulkValue)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-white px-2.5 font-medium hover:bg-mist disabled:opacity-50"
              >
                <UserCheck className="size-3.5" /> Assign
              </button>
              <button
                type="button"
                disabled={!bulkValue.trim() || isPending}
                onClick={() => runBulk("tag", bulkValue)}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-white px-2.5 font-medium hover:bg-mist disabled:opacity-50"
              >
                <Tag className="size-3.5" /> Tag
              </button>
            </div>
            <button
              type="button"
              onClick={() => setBulkEmailOpen(true)}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-white px-2.5 font-medium hover:bg-mist"
            >
              <Mail className="size-3.5" /> Email
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-white px-2.5 font-medium hover:bg-mist"
            >
              <Download className="size-3.5" /> Export
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => runBulk("archive")}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-terracotta/40 bg-white px-2.5 font-medium text-terracotta hover:bg-terracotta/10"
            >
              <Archive className="size-3.5" /> Archive
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="ml-auto text-charcoal/60 hover:text-ink"
            >
              Clear
            </button>
          </div>
        )}
      </section>

      {/* Candidates Table or Card View */}
      {rows.length === 0 ? (
        <div className="admin-card px-6 py-16 text-center">
          <p className="text-base font-semibold text-ink">No candidates match these filters</p>
          <p className="mt-1 text-sm text-charcoal/65">
            Try clearing search filters or add a candidate manually.
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-mist"
            >
              Clear filters
            </button>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="rounded-lg bg-deep-teal px-4 py-2 text-sm font-semibold text-white"
            >
              Add candidate
            </button>
          </div>
        </div>
      ) : viewMode === "table" ? (
        <section className="admin-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="border-b bg-mist/50 text-[11px] uppercase tracking-wider text-charcoal/65">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === rows.length && rows.length > 0}
                      onChange={toggleSelectAll}
                      aria-label="Select all visible candidates"
                      className="size-4"
                    />
                  </th>
                  <th className="px-3 py-3 font-semibold">
                    <button type="button" onClick={() => toggleSort("first_name")} className="inline-flex items-center gap-1 hover:text-ink">
                      Candidate <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold">County / Location</th>
                  <th className="px-3 py-3 font-semibold">Skills</th>
                  <th className="px-3 py-3 font-semibold">
                    <button type="button" onClick={() => toggleSort("years_experience")} className="inline-flex items-center gap-1 hover:text-ink">
                      Exp <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-3 py-3 font-semibold">Stage</th>
                  <th className="px-3 py-3 font-semibold">Scorecard</th>
                  <th className="px-3 py-3 font-semibold">Source</th>
                  <th className="px-3 py-3 font-semibold">Recruiter</th>
                  <th className="px-3 py-3 font-semibold">
                    <button type="button" onClick={() => toggleSort("created_at")} className="inline-flex items-center gap-1 hover:text-ink">
                      Added <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right font-semibold">Star</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => {
                  const initials = `${row.first_name[0] ?? ""}${row.last_name[0] ?? ""}`.toUpperCase();
                  return (
                    <tr key={row.id} className="transition hover:bg-mist/25">
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(row.id)}
                          onChange={() => toggleSelect(row.id)}
                          aria-label={`Select ${row.first_name} ${row.last_name}`}
                          className="size-4"
                        />
                      </td>
                      <td className="px-3 py-3.5">
                        <Link
                          href={`/dashboard/candidates/${row.id}`}
                          className="flex items-center gap-3 group"
                        >
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-deep-teal/10 text-xs font-bold text-deep-teal">
                            {initials}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-ink group-hover:text-deep-teal">
                              {row.first_name} {row.last_name}
                            </span>
                            <span className="block truncate text-xs text-charcoal/65">
                              {row.current_title || row.email}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3.5 text-xs text-charcoal/80">
                        {row.county || row.location || "Not provided"}
                      </td>
                      <td className="max-w-[220px] px-3 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {row.skills.slice(0, 3).map((sk) => (
                            <span
                              key={sk}
                              className="rounded-full bg-mist px-2 py-0.5 text-[11px] font-medium text-charcoal"
                            >
                              {sk}
                            </span>
                          ))}
                          {row.skills.length > 3 && (
                            <span className="text-[11px] text-charcoal/60">
                              +{row.skills.length - 3}
                            </span>
                          )}
                          {row.skills.length === 0 && (
                            <span className="text-xs text-charcoal/45">No skills</span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 tabular-nums text-xs text-charcoal/80">
                        {row.years_experience !== null ? `${row.years_experience} yrs` : "—"}
                      </td>
                      <td className="px-3 py-3.5">
                        <select
                          value={row.status}
                          onChange={(e) =>
                            handleStageChange(row.id, e.target.value as CandidateStatus)
                          }
                          aria-label={`Stage for ${row.first_name}`}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize outline-none ${
                            stageColors[row.status]
                          }`}
                        >
                          <option value="registered">Registered</option>
                          <option value="screening">Screening</option>
                          <option value="prepared">Prepared</option>
                          <option value="available">Available</option>
                          <option value="placed">Placed</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </td>
                      <td className="px-3 py-3.5 text-xs tabular-nums">
                        {row.evalAvg !== null ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-ink">
                            <Star className="size-3.5 fill-golden-sand text-golden-sand" />
                            {row.evalAvg.toFixed(1)}/5
                            <span className="font-normal text-charcoal/55">({row.evalCount})</span>
                          </span>
                        ) : row.rating ? (
                          <span className="font-medium text-ink">{row.rating}/5</span>
                        ) : (
                          <span className="text-charcoal/45">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-xs capitalize text-charcoal/75">
                        {(row.source || "talent_pool").replace(/_/g, " ")}
                      </td>
                      <td className="px-3 py-3.5 text-xs text-charcoal/75">
                        {row.assigned_recruiter || "Unassigned"}
                      </td>
                      <td className="px-3 py-3.5 text-xs text-charcoal/70 whitespace-nowrap">
                        {formatDateKE(row.created_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleShortlist(row)}
                          aria-label={row.is_shortlisted ? "Remove shortlist" : "Shortlist candidate"}
                          className="rounded-md p-1.5 hover:bg-mist"
                        >
                          <Star
                            className={`size-4 ${
                              row.is_shortlisted
                                ? "fill-golden-sand text-golden-sand"
                                : "text-charcoal/40"
                            }`}
                          />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => {
            const initials = `${row.first_name[0] ?? ""}${row.last_name[0] ?? ""}`.toUpperCase();
            return (
              <article key={row.id} className="admin-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/dashboard/candidates/${row.id}`}
                      className="flex min-w-0 items-center gap-3"
                    >
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-deep-teal/10 text-sm font-bold text-deep-teal">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-ink hover:text-deep-teal">
                          {row.first_name} {row.last_name}
                        </h3>
                        <p className="truncate text-xs text-charcoal/65">
                          {row.current_title || "Role not provided"}
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleShortlist(row)}
                      className="rounded-md p-1 hover:bg-mist"
                      aria-label="Shortlist"
                    >
                      <Star
                        className={`size-4 ${
                          row.is_shortlisted ? "fill-golden-sand text-golden-sand" : "text-charcoal/40"
                        }`}
                      />
                    </button>
                  </div>
                  <div className="mt-4 space-y-1.5 text-xs text-charcoal/75">
                    <p>{row.county || row.location || "Location not provided"} · {row.years_experience ?? 0} yrs exp</p>
                    <p className="truncate">{row.phone} · {row.email}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {row.skills.slice(0, 4).map((sk) => (
                      <span key={sk} className="rounded-full bg-mist px-2 py-0.5 text-[11px] font-medium">
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs">
                  <span className={`rounded-full px-2.5 py-0.5 font-semibold capitalize ${stageColors[row.status]}`}>
                    {row.status}
                  </span>
                  <Link href={`/dashboard/candidates/${row.id}`} className="font-semibold text-deep-teal hover:underline">
                    Open profile →
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Server-side Pagination */}
      <nav className="flex flex-wrap items-center justify-between gap-3 text-sm" aria-label="Pagination">
        <p className="text-xs text-charcoal/65">
          Page {page} of {totalPages} · Showing {rows.length} of {totalCount} candidates
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => applyFilters({ page: page - 1 })}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-3 text-xs font-medium disabled:opacity-45"
          >
            <ChevronLeft className="size-4" /> Previous
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => applyFilters({ page: page + 1 })}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-white px-3 text-xs font-medium disabled:opacity-45"
          >
            Next <ChevronRight className="size-4" />
          </button>
        </div>
      </nav>

      {/* Add Candidate Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
          <div className="admin-popover max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <h2 className="text-lg font-semibold text-ink">Add candidate manually</h2>
                <p className="text-xs text-charcoal/65">
                  Register a walk-in, referral, or sourced candidate into the talent pool.
                </p>
              </div>
              <button type="button" onClick={() => setAddModalOpen(false)} className="rounded-lg p-1.5 hover:bg-mist">
                <X className="size-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCandidate} className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium">
                  First name *
                  <input
                    required
                    value={newCandidate.first_name}
                    onChange={(e) => setNewCandidate({ ...newCandidate, first_name: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-xs font-medium">
                  Last name *
                  <input
                    required
                    value={newCandidate.last_name}
                    onChange={(e) => setNewCandidate({ ...newCandidate, last_name: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-xs font-medium">
                  Email *
                  <input
                    type="email"
                    required
                    value={newCandidate.email}
                    onChange={(e) => setNewCandidate({ ...newCandidate, email: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-xs font-medium">
                  Phone (+254...) *
                  <input
                    required
                    value={newCandidate.phone}
                    onChange={(e) => setNewCandidate({ ...newCandidate, phone: e.target.value })}
                    placeholder="+254712345678"
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-xs font-medium">
                  Target / Current Role
                  <input
                    value={newCandidate.current_title}
                    onChange={(e) => setNewCandidate({ ...newCandidate, current_title: e.target.value })}
                    placeholder="e.g. Registered Nurse"
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-xs font-medium">
                  County
                  <select
                    value={newCandidate.county}
                    onChange={(e) => setNewCandidate({ ...newCandidate, county: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  >
                    {KENYAN_COUNTIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-medium">
                  Workforce Tier
                  <select
                    value={newCandidate.skill_level}
                    onChange={(e) => setNewCandidate({ ...newCandidate, skill_level: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  >
                    <option value="Semi-skilled">Semi-skilled</option>
                    <option value="Skilled">Skilled</option>
                    <option value="Technical">Technical</option>
                    <option value="Professional">Professional</option>
                  </select>
                </label>
                <label className="text-xs font-medium">
                  Years experience
                  <input
                    type="number"
                    min={0}
                    value={newCandidate.years_experience}
                    onChange={(e) => setNewCandidate({ ...newCandidate, years_experience: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-xs font-medium">
                  Expected salary (KES)
                  <input
                    type="number"
                    min={0}
                    value={newCandidate.salary_expectation_min}
                    onChange={(e) => setNewCandidate({ ...newCandidate, salary_expectation_min: e.target.value })}
                    placeholder="e.g. 65000"
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  />
                </label>
                <label className="text-xs font-medium">
                  Source
                  <select
                    value={newCandidate.source}
                    onChange={(e) => setNewCandidate({ ...newCandidate, source: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                  >
                    <option value="manual">Manual entry</option>
                    <option value="walk_in">Walk-in</option>
                    <option value="referral">Referral</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="talent_pool">Talent pool</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs font-medium">
                Skills (comma-separated)
                <input
                  value={newCandidate.skills}
                  onChange={(e) => setNewCandidate({ ...newCandidate, skills: e.target.value })}
                  placeholder="e.g. ICU Care, Patient Triage, BLS"
                  className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-medium">
                Languages (comma-separated)
                <input
                  value={newCandidate.languages}
                  onChange={(e) => setNewCandidate({ ...newCandidate, languages: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
                />
              </label>
              <div>
                <span className="block text-xs font-medium">Destination preference</span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {DESTINATION_CORRIDORS.map((corridor) => {
                    const active = newCandidate.destination_preference.includes(corridor);
                    return (
                      <button
                        key={corridor}
                        type="button"
                        onClick={() => {
                          setNewCandidate((prev) => ({
                            ...prev,
                            destination_preference: active
                              ? prev.destination_preference.filter((c) => c !== corridor)
                              : [...prev.destination_preference, corridor],
                          }));
                        }}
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
                <textarea
                  rows={3}
                  value={newCandidate.professional_summary}
                  onChange={(e) => setNewCandidate({ ...newCandidate, professional_summary: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-border bg-white p-3 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 border-t pt-4">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="h-10 rounded-lg border border-border px-4 text-sm font-medium hover:bg-mist"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="h-10 rounded-lg bg-deep-teal px-5 text-sm font-semibold text-white hover:bg-deep-teal-hover disabled:opacity-50"
                >
                  {isPending ? "Saving..." : "Save candidate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Email Modal */}
      {bulkEmailOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
          <div className="admin-popover w-full max-w-lg rounded-2xl border p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-semibold text-ink">
                Email {selectedIds.length} selected candidate(s)
              </h2>
              <button type="button" onClick={() => setBulkEmailOpen(false)}>
                <X className="size-4" />
              </button>
            </div>
            <form onSubmit={handleBulkEmailSend} className="mt-4 space-y-3">
              <input
                required
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="Email subject"
                className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm"
              />
              <textarea
                required
                rows={5}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                placeholder="Message body (logged to each candidate's communication log)..."
                className="w-full rounded-lg border border-border bg-white p-3 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkEmailOpen(false)}
                  className="h-9 rounded-lg border border-border px-3 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white"
                >
                  {isPending ? "Logging..." : "Send & Log"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
