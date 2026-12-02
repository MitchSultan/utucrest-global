"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordResetAction } from "@/app/login/actions";
import type { LoginState } from "@/app/login/types";

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(
    requestPasswordResetAction,
    {},
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Reset password</h1>
        <p className="mt-1 text-sm text-charcoal/70">
          Enter your admin email address and we&apos;ll send a recovery link.
        </p>
      </div>
      <label className="grid gap-2 text-sm font-medium" htmlFor="reset-email">
        Email
        <input
          id="reset-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="recruiter@utucrestglobal.co.ke"
          className="h-11 rounded-md border border-border px-3 font-normal focus:border-deep-teal focus:outline-none focus:ring-1 focus:ring-deep-teal"
        />
      </label>
      {state.error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">
          {state.success}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="h-11 rounded-md bg-deep-teal px-4 font-semibold text-white transition hover:bg-deep-teal-hover disabled:opacity-60"
      >
        {isPending ? "Sending link..." : "Send reset link"}
      </button>
      <Link href="/login" className="text-center text-sm font-medium text-deep-teal hover:underline">
        Back to sign in
      </Link>
    </form>
  );
}
