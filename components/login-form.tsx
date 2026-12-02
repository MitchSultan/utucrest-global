"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login } from "@/app/login/actions";
import type { LoginState } from "@/app/login/types";

export function LoginForm({
  className,
  reason,
  ...props
}: React.ComponentProps<"form"> & { reason?: string }) {
  const [state, formAction, isPending] = useActionState<LoginState, FormData>(
    login,
    {},
  );

  return (
    <form action={formAction} className={className} {...props}>
      <div className="flex flex-col gap-5">
        <div className="mb-2">
          <h1 className="text-2xl font-semibold text-ink">Welcome back</h1>
          <p className="mt-1 text-sm text-charcoal/70">
            Sign in to the UtuCrest recruitment & workforce dashboard.
          </p>
        </div>
        {reason === "expired" && (
          <p className="rounded-lg border border-golden-sand/50 bg-golden-sand/15 px-3 py-2 text-xs text-ink" role="status">
            Your session expired or requires re-authentication. Please sign in again.
          </p>
        )}
        <label className="grid gap-2 text-sm font-medium" htmlFor="email">
          Email
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            className="h-11 rounded-md border border-border px-3 font-normal focus:border-deep-teal focus:outline-none focus:ring-1 focus:ring-deep-teal"
          />
        </label>
        <div className="grid gap-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium" htmlFor="password">
              Password
            </label>
            <Link
              href="/login/forgot-password"
              className="text-xs font-medium text-deep-teal hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="h-11 rounded-md border border-border px-3 text-sm font-normal focus:border-deep-teal focus:outline-none focus:ring-1 focus:ring-deep-teal"
          />
        </div>
        {state.error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={isPending}
          className="h-11 rounded-md bg-deep-teal px-4 font-semibold text-white transition hover:bg-deep-teal-hover disabled:opacity-60"
        >
          {isPending ? "Signing in..." : "Sign in"}
        </button>
      </div>
    </form>
  );
}
