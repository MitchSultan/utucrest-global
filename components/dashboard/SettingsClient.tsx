"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { KeyRound, LogOut, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { logout } from "@/app/login/actions";
import {
  updateEmailTemplateAction,
  updateSiteSettingAction,
} from "@/app/dashboard/settings/actions";
import type { DbEmailTemplate } from "@/lib/database.types";

export function SettingsClient({
  email,
  templates,
  siteSettings,
}: {
  email: string;
  templates: DbEmailTemplate[];
  siteSettings: { key: string; value: unknown }[];
}) {
  const [tplState, setTplState] = useState<Record<string, { subject: string; body: string }>>(() =>
    Object.fromEntries(templates.map((t) => [t.key, { subject: t.subject, body: t.body }])),
  );
  const [settingsState, setSettingsState] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      siteSettings.map((s) => [s.key, typeof s.value === "string" ? s.value : JSON.stringify(s.value)]),
    ),
  );
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow text-deep-teal">Configuration & Auth</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-charcoal/70">
          Manage email templates (congratulations, rejection, interview invite), agency settings, and account security.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
        {/* Email Templates */}
        <section className="admin-card p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Mail className="size-5 text-deep-teal" />
            <div>
              <h2 className="text-lg font-semibold text-ink">Email Templates</h2>
              <p className="text-xs text-charcoal/60">
                Variables: <code>{"{{candidate_name}}"}</code>, <code>{"{{job_title}}"}</code>, <code>{"{{employer_name}}"}</code>
              </p>
            </div>
          </div>

          {templates.length ? (
            <div className="space-y-5">
              {templates.map((tpl) => {
                const current = tplState[tpl.key] ?? { subject: tpl.subject, body: tpl.body };
                return (
                  <div key={tpl.key} className="rounded-xl border border-border p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-ink">{tpl.name}</h3>
                      <span className="rounded bg-mist px-2 py-0.5 text-[10px] font-mono text-charcoal/75">
                        {tpl.key}
                      </span>
                    </div>
                    <input
                      value={current.subject}
                      onChange={(e) =>
                        setTplState((prev) => ({
                          ...prev,
                          [tpl.key]: { ...current, subject: e.target.value },
                        }))
                      }
                      className="h-9 w-full rounded-md border border-border bg-white px-3 text-sm"
                    />
                    <textarea
                      rows={5}
                      value={current.body}
                      onChange={(e) =>
                        setTplState((prev) => ({
                          ...prev,
                          [tpl.key]: { ...current, body: e.target.value },
                        }))
                      }
                      className="w-full rounded-md border border-border bg-white p-3 text-xs leading-relaxed"
                    />
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await updateEmailTemplateAction({
                            key: tpl.key,
                            subject: current.subject,
                            body: current.body,
                          });
                          if (res.error) toast.error(res.error);
                          else toast.success(`Saved "${tpl.name}" template`);
                        })
                      }
                      className="h-9 rounded-lg bg-deep-teal px-4 text-xs font-semibold text-white hover:bg-deep-teal-hover"
                    >
                      Save template
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-charcoal/65">
              Run the latest SQL migration to seed customizable email templates.
            </p>
          )}
        </section>

        <div className="space-y-6">
          {/* Account & Security */}
          <section className="admin-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-ink">Account & Security</h2>
            <div className="rounded-xl bg-mist/50 p-3.5 text-xs space-y-1">
              <p className="font-semibold text-ink">{email}</p>
              <p className="text-charcoal/70">Role: Admin (app_metadata.role = &quot;admin&quot;)</p>
            </div>
            <div className="flex flex-col gap-2">
              <Link
                href="/login/reset-password"
                className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-white px-3 text-xs font-semibold text-ink hover:bg-mist"
              >
                <KeyRound className="size-3.5" /> Change password
              </Link>
              <form action={logout}>
                <button
                  type="submit"
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-terracotta/40 bg-terracotta/10 px-3 text-xs font-semibold text-terracotta hover:bg-terracotta/15"
                >
                  <LogOut className="size-3.5" /> Sign out of dashboard
                </button>
              </form>
            </div>
          </section>

          {/* Ethical Promises */}
          <section className="admin-card p-6 space-y-3 border-l-4 border-l-deep-teal">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-deep-teal" />
              <h2 className="text-base font-semibold text-ink">UtuCrest Brand Safeguards</h2>
            </div>
            <ul className="space-y-2 text-xs text-charcoal/80 list-disc list-inside">
              <li><strong>Zero placement fees</strong> charged to workers under all corridors.</li>
              <li><strong>Document protection:</strong> never collect or retain original passports, IDs, or certificates.</li>
              <li><strong>Transparent contracts</strong> explained prior to deployment.</li>
              <li><strong>Post-deployment welfare</strong> check-ins and grievance escalation.</li>
            </ul>
          </section>

          {/* Agency Settings */}
          <section className="admin-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-ink">Agency Contact & Settings</h2>
            {siteSettings.map((setting) => (
              <div key={setting.key} className="space-y-1">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-charcoal/60">
                  {setting.key.replace(/_/g, " ")}
                </label>
                <div className="flex gap-2">
                  <input
                    value={settingsState[setting.key] ?? ""}
                    onChange={(e) =>
                      setSettingsState((prev) => ({ ...prev, [setting.key]: e.target.value }))
                    }
                    className="h-9 flex-1 rounded-md border border-border bg-white px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await updateSiteSettingAction(
                          setting.key,
                          settingsState[setting.key] ?? "",
                        );
                        if (res.error) toast.error(res.error);
                        else toast.success("Setting updated");
                      })
                    }
                    className="h-9 rounded-md border border-border bg-white px-3 text-xs font-semibold hover:bg-mist"
                  >
                    Save
                  </button>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
