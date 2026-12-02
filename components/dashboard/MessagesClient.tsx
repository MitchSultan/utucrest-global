"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Mail, MessageCircle, Phone, Send } from "lucide-react";
import { toast } from "sonner";
import { logCommunicationAction } from "@/app/dashboard/candidates/actions";
import type { DbCommunication, DbEmailTemplate } from "@/lib/database.types";
import { buildWhatsAppUrl, formatDateTimeKE } from "@/lib/kenya";

export interface CommunicationInboxRow extends DbCommunication {
  candidateName: string | null;
  candidatePhone: string | null;
  candidateEmail: string | null;
}

export function MessagesClient({
  messages,
  candidatesList,
  templates,
  emailConfigured,
}: {
  messages: CommunicationInboxRow[];
  candidatesList: { id: string; first_name: string; last_name: string; email: string; phone: string }[];
  templates: DbEmailTemplate[];
  emailConfigured: boolean;
}) {
  const [channelFilter, setChannelFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    candidate_id: candidatesList[0]?.id ?? "",
    channel: "email" as "email" | "whatsapp" | "call" | "sms",
    template_key: "",
    subject: "",
    body: "",
  });

  const selectedCandidate = candidatesList.find((c) => c.id === form.candidate_id);

  const applyTemplate = (key: string) => {
    setForm((prev) => {
      const tpl = templates.find((t) => t.key === key);
      if (!tpl) return { ...prev, template_key: key };
      const candName = selectedCandidate
        ? `${selectedCandidate.first_name} ${selectedCandidate.last_name}`
        : "Candidate";
      const replacedSubject = tpl.subject.replace(/\{\{candidate_name\}\}/g, candName);
      const replacedBody = tpl.body.replace(/\{\{candidate_name\}\}/g, candName);
      return { ...prev, template_key: key, subject: replacedSubject, body: replacedBody };
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (channelFilter !== "all" && m.channel !== channelFilter) return false;
      if (q) {
        const hay = `${m.candidateName ?? ""} ${m.recipient ?? ""} ${m.subject ?? ""} ${m.body}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [messages, channelFilter, search]);

  const waUrl =
    selectedCandidate && form.body
      ? buildWhatsAppUrl(selectedCandidate.phone, form.body)
      : selectedCandidate
      ? buildWhatsAppUrl(selectedCandidate.phone)
      : null;

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow text-deep-teal">Communications</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
          Messages & Email Log
        </h1>
        <p className="mt-1 text-sm text-charcoal/70">
          Central inbox and communication log across email, WhatsApp click-to-chat, phone calls, and SMS notes.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        {/* Compose / Log Panel */}
        <section className="admin-card p-5 space-y-4 h-fit">
          <div>
            <h2 className="text-base font-semibold text-ink">Send or Log Communication</h2>
            <p className="mt-0.5 text-xs text-charcoal/65">
              {emailConfigured
                ? "Direct email delivery enabled via Resend + audit logged."
                : "Messages are logged in candidate history. Configure RESEND_API_KEY in env for direct email dispatch, or use mailto / WhatsApp links."}
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                const recipient =
                  form.channel === "email"
                    ? selectedCandidate?.email ?? ""
                    : selectedCandidate?.phone ?? "";
                const res = await logCommunicationAction({
                  candidate_id: form.candidate_id || null,
                  channel: form.channel,
                  recipient,
                  subject: form.subject || null,
                  body: form.body,
                  template_key: form.template_key || null,
                });
                if (res.error) toast.error(res.error);
                else {
                  toast.success(
                    res.deliveryStatus === "sent"
                      ? "Email sent and logged"
                      : "Communication logged",
                  );
                  setForm({ ...form, subject: "", body: "", template_key: "" });
                }
              });
            }}
            className="space-y-3"
          >
            <label className="block text-xs font-medium">
              Candidate
              <select
                value={form.candidate_id}
                onChange={(e) => setForm({ ...form, candidate_id: e.target.value })}
                className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
              >
                <option value="">General / No specific candidate</option>
                {candidatesList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.first_name} {c.last_name} ({c.phone})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-medium">
                Channel
                <select
                  value={form.channel}
                  onChange={(e) => setForm({ ...form, channel: e.target.value as typeof form.channel })}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                >
                  <option value="email">Email</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="call">Phone call note</option>
                  <option value="sms">SMS note</option>
                </select>
              </label>

              <label className="text-xs font-medium">
                Email template
                <select
                  value={form.template_key}
                  onChange={(e) => applyTemplate(e.target.value)}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-white px-2.5 text-sm"
                >
                  <option value="">Custom message</option>
                  {templates.map((t) => (
                    <option key={t.key} value={t.key}>{t.name}</option>
                  ))}
                </select>
              </label>
            </div>

            {form.channel === "email" && (
              <input
                placeholder="Email subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm"
              />
            )}

            <textarea
              required
              rows={6}
              placeholder="Write message or call summary..."
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className="w-full rounded-md border border-border bg-white p-3 text-sm"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white hover:bg-deep-teal-hover"
              >
                <Send className="size-3.5" />
                {form.channel === "email" && emailConfigured ? "Send & Log" : "Save to Log"}
              </button>
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <MessageCircle className="size-3.5" /> Open WhatsApp
                </a>
              )}
              {selectedCandidate?.email && form.channel === "email" && (
                <a
                  href={`mailto:${selectedCandidate.email}?subject=${encodeURIComponent(form.subject)}&body=${encodeURIComponent(form.body)}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-medium text-ink hover:bg-mist"
                >
                  <Mail className="size-3.5" /> Mail app
                </a>
              )}
            </div>
          </form>
        </section>

        {/* Inbox Feed */}
        <section className="admin-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search inbox..."
              className="h-9 min-w-[200px] flex-1 rounded-lg border border-border bg-white px-3 text-sm"
            />
            <div className="flex gap-1.5">
              {["all", "email", "whatsapp", "call", "sms"].map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                    channelFilter === ch ? "bg-deep-teal text-white" : "bg-mist text-charcoal"
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          {filtered.length ? (
            <ul className="divide-y divide-border">
              {filtered.map((msg) => (
                <li key={msg.id} className="p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-mist px-2.5 py-0.5 text-[11px] font-semibold uppercase">
                        {msg.channel === "email" && <Mail className="size-3" />}
                        {msg.channel === "whatsapp" && <MessageCircle className="size-3" />}
                        {msg.channel === "call" && <Phone className="size-3" />}
                        {msg.channel}
                      </span>
                      {msg.candidate_id && msg.candidateName ? (
                        <Link
                          href={`/dashboard/candidates/${msg.candidate_id}`}
                          className="text-sm font-semibold text-ink hover:text-deep-teal"
                        >
                          {msg.candidateName}
                        </Link>
                      ) : (
                        <span className="text-sm font-semibold text-ink">
                          {msg.recipient || "General"}
                        </span>
                      )}
                      <span className="rounded bg-deep-teal/10 px-1.5 py-0.5 text-[10px] font-medium capitalize text-deep-teal">
                        {msg.status}
                      </span>
                    </div>
                    <time className="text-[11px] text-charcoal/55">{formatDateTimeKE(msg.created_at)}</time>
                  </div>
                  {msg.subject && <p className="text-xs font-semibold text-ink">{msg.subject}</p>}
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-charcoal/85">{msg.body}</p>
                  <p className="text-[10px] text-charcoal/55">Logged by {msg.sent_by || "admin"}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-10 text-center text-sm text-charcoal/60">
              No communications logged yet. Use the form on the left to log or send your first message.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
