"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { LoginState } from "@/app/login/types";
import { createClient } from "@/utils/supabase/server";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
});

const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(8, "Confirm your new password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export async function login(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email")?.toString() || "",
    password: formData.get("password")?.toString() || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Enter your email and password." };
  }

  const supabase = createClient(await cookies());
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return { error: "Email or password is incorrect." };
  }

  if (data.user.app_metadata?.role !== "admin") {
    await supabase.auth.signOut();
    return { error: "This account is not authorized to access the dashboard." };
  }

  redirect("/dashboard");
}

export async function requestPasswordResetAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = forgotSchema.safeParse({
    email: formData.get("email")?.toString() || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Enter a valid email address." };
  }

  const headerStore = await headers();
  const origin =
    headerStore.get("origin") ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://utucrestglobal.co.ke";

  const supabase = createClient(await cookies());
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/confirm?next=/login/reset-password`,
  });

  if (error) {
    console.error("Password reset request error:", error.message);
    return { error: "Could not send reset email right now. Please try again shortly." };
  }

  return {
    success:
      "If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.",
  };
}

export async function resetPasswordAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password")?.toString() || "",
    confirmPassword: formData.get("confirmPassword")?.toString() || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid password." };
  }

  const supabase = createClient(await cookies());
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) {
    return { error: "Your reset session has expired. Please request a new reset link." };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    console.error("Password update error:", error.message);
    return { error: error.message || "Could not update password." };
  }

  if (userData.user.app_metadata?.role === "admin") {
    redirect("/dashboard");
  }

  return { success: "Password updated. You can now sign in." };
}

export async function logout() {
  const supabase = createClient(await cookies());
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error("Unable to sign out. Please try again.");
  redirect("/login");
}
