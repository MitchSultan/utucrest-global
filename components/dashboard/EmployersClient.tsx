"use client";

import { useMemo, useState, useTransition } from "react";
import { Building2, CheckCircle2, Plus, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import {
  convertInquiryToEmployerAction,
  saveEmployerAction,
} from "@/app/dashboard/employers/actions";
import type { DbEmployer, DbInquiry } from "@/lib/database.types";
import { DESTINATION_CORRIDORS, formatDateKE } from "@/lib/kenya";

export function EmployersClient({
  employers,
  employerInquiries,
}: {
  employers: DbEmployer[];
  employerInquiries: DbInquiry[];
}) {
  const [search, setSearch] = useState("");
  const [corridorFilter, setCorridorFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    name: "",
    sector: "",
    country: "Kenya",
    county_or_city: "Nairobi",
    corridor: "Kenya",
    service_model: "recruitment",
    contact_name: "",
    contact_email: "",
    contact_phone: "",
    status: "active",
    compliance_verified: true,
    zero_fee_agreement_signed: true,
    contract_notes: "",
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employers.filter((emp) => {
      if (corridorFilter !== "all" && emp.corridor !== corridorFilter) return false;
      if (q) {
        const hay = `${emp.name} ${emp.sector ?? ""} ${emp.contact_name ?? ""} ${emp.county_or_city ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [employers, search, corridorFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow text-deep-teal">Client CRM</p>
          <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
            Employers & Clients ({employers.length})
          </h1>
          <p className="mt-1 text-sm text-charcoal/70">
            Manage Kenyan and international hiring partners, EOR outsourcing clients, and zero-fee ethical agreements.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-deep-teal px-4 text-sm font-semibold text-white hover:bg-deep-teal-hover"
        >
          <Plus className="size-4" /> Add client
        </button>
      </header>

      {/* Pending Employer Inquiries to Convert */}
      {employerInquiries.length > 0 && (
        <section className="admin-card p-5 space-y-3 border-l-4 border-l-golden-sand">
          <h2 className="text-sm font-semibold text-ink">
            Inbound Employer Inquiries Ready to Convert ({employerInquiries.length})
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {employerInquiries.map((inq) => (
              <div key={inq.id} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-white p-3.5 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{inq.organization || inq.name}</p>
                  <p className="text-charcoal/70">
                    {inq.hiring_need || "Hiring brief"} · {inq.role_count ?? "?"} roles · {inq.location || "Kenya"}
                  </p>
                  <p className="mt-0.5 text-charcoal/60">{inq.email} · {formatDateKE(inq.created_at)}</p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await convertInquiryToEmployerAction(inq.id);
                      if (res.error) toast.error(res.error);
                      else toast.success("Converted inquiry to client record");
                    })
                  }
                  className="shrink-0 rounded-lg bg-deep-teal px-3 py-1.5 text-xs font-semibold text-white hover:bg-deep-teal-hover"
                >
                  Convert to Client
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="admin-card flex flex-wrap items-center gap-3 p-4">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search client organization, sector, or contact..."
          className="h-10 min-w-[220px] flex-1 rounded-lg border border-border bg-white px-3 text-sm"
        />
        <select
          value={corridorFilter}
          onChange={(e) => setCorridorFilter(e.target.value)}
          className="h-10 rounded-lg border border-border bg-white px-3 text-sm"
        >
          <option value="all">All corridors</option>
          {DESTINATION_CORRIDORS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </section>

      {filtered.length ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((emp) => (
            <article key={emp.id} className="admin-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-deep-teal/10 text-deep-teal">
                    <Building2 className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-ink">{emp.name}</h3>
                    <p className="text-xs text-charcoal/65">
                      {emp.sector || "General"} · {emp.county_or_city || emp.country}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                  {emp.status}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="rounded-full bg-deep-teal/10 px-2.5 py-0.5 font-medium text-deep-teal">
                  {emp.corridor}
                </span>
                <span className="rounded-full bg-mist px-2.5 py-0.5 font-medium capitalize">
                  {emp.service_model.replace(/_/g, " ")}
                </span>
                {emp.zero_fee_agreement_signed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-700">
                    <ShieldCheck className="size-3" /> Zero-Fee Signed
                  </span>
                )}
              </div>

              <div className="border-t pt-3 text-xs text-charcoal/75 space-y-0.5">
                <p>Contact: {emp.contact_name || "Not provided"}</p>
                <p>{emp.contact_email || "No email"} {emp.contact_phone ? `· ${emp.contact_phone}` : ""}</p>
              </div>
              {emp.contract_notes && (
                <p className="rounded-lg bg-mist/40 p-2.5 text-xs text-charcoal/80 line-clamp-2">
                  {emp.contract_notes}
                </p>
              )}
            </article>
          ))}
        </section>
      ) : (
        <div className="admin-card px-6 py-16 text-center">
          <Building2 className="mx-auto size-9 text-charcoal/35" />
          <p className="mt-2 text-base font-semibold text-ink">No employer clients added yet</p>
          <p className="mt-1 text-sm text-charcoal/65">
            Add employer organizations or convert inbound employer inquiries above.
          </p>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-xs">
          <div className="admin-popover max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-semibold text-ink">Add Employer / Client</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="size-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startTransition(async () => {
                  const res = await saveEmployerAction(form);
                  if (res.error) toast.error(res.error);
                  else {
                    toast.success("Client added");
                    setModalOpen(false);
                  }
                });
              }}
              className="mt-4 space-y-3"
            >
              <input required placeholder="Organization name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm" />
              <div className="grid gap-2 sm:grid-cols-2">
                <input placeholder="Sector (e.g. Healthcare)" value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} className="h-9 rounded-md border border-border bg-white px-3 text-sm" />
                <select value={form.corridor} onChange={(e) => setForm({ ...form, corridor: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm">
                  {DESTINATION_CORRIDORS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input placeholder="City / County" value={form.county_or_city} onChange={(e) => setForm({ ...form, county_or_city: e.target.value })} className="h-9 rounded-md border border-border bg-white px-3 text-sm" />
                <select value={form.service_model} onChange={(e) => setForm({ ...form, service_model: e.target.value })} className="h-9 rounded-md border border-border bg-white px-2.5 text-sm">
                  <option value="recruitment">Recruitment</option>
                  <option value="outsourcing_eor">Workforce Outsourcing (EOR)</option>
                  <option value="training">Worker Readiness Training</option>
                  <option value="hr_consulting">HR Consulting</option>
                </select>
                <input placeholder="Contact person" value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} className="h-9 rounded-md border border-border bg-white px-3 text-sm" />
                <input type="email" placeholder="Contact email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} className="h-9 rounded-md border border-border bg-white px-3 text-sm" />
              </div>
              <input placeholder="Contact phone (+254...)" value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm" />
              <textarea rows={3} placeholder="Contract terms & hiring brief notes..." value={form.contract_notes} onChange={(e) => setForm({ ...form, contract_notes: e.target.value })} className="w-full rounded-md border border-border bg-white p-3 text-sm" />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.zero_fee_agreement_signed} onChange={(e) => setForm({ ...form, zero_fee_agreement_signed: e.target.checked })} />
                Employer signed zero-worker-fee & ethical contract covenant
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.compliance_verified} onChange={(e) => setForm({ ...form, compliance_verified: e.target.checked })} />
                Due diligence & registration verified
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="h-9 rounded-lg border px-3 text-xs font-medium">Cancel</button>
                <button type="submit" disabled={isPending} className="inline-flex h-9 items-center gap-1 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white">
                  <CheckCircle2 className="size-3.5" /> Save Client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
