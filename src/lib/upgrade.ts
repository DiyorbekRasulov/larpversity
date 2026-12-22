import type { User } from "@supabase/supabase-js";
import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";

// Turning a guest into a real account keeps the same user id, so XP, streak
// and finished lessons all carry over. Three steps:
//   1. email: link an email to the guest account
//   2. confirm: the learner clicks the link Supabase emails them
//   3. password: set a password so they can sign in anywhere
export type UpgradeStep = "email" | "confirm" | "password" | "done";

export function upgradeStep(user: User | null | undefined): UpgradeStep {
  if (!user) return "email";
  if (user.is_anonymous) return user.new_email ? "confirm" : "email";
  return user.user_metadata?.upgrading ? "password" : "done";
}

// Shown on the profile for guests, and for anyone partway through saving.
export function canSaveProgress(user: User | null | undefined) {
  return !!user && (user.is_anonymous || !!user.user_metadata?.upgrading);
}

function redirectUrl() {
  if (Platform.OS !== "web" || typeof window === "undefined") return undefined;
  // Back to this screen, under the GitHub Pages base path (/larpversity).
  return `${window.location.origin}${process.env.EXPO_BASE_URL ?? ""}/save-progress`;
}

function friendly(error: { message: string; code?: string }) {
  if (
    error.code === "email_exists" ||
    /already been registered|already exists/i.test(error.message)
  ) {
    return "That email already has an account. Use a different email, or sign out and sign in to that account (this guest progress will not move over).";
  }
  if (error.code === "over_email_send_rate_limit") {
    return "Too many emails sent. Try again later.";
  }
  if (error.code === "reauthentication_needed") {
    return 'For safety, sign out and use "Forgot password" to set your password.';
  }
  return error.message;
}

export async function linkEmail(email: string): Promise<UpgradeStep> {
  const { data, error } = await supabase.auth.updateUser(
    { email: email.trim(), data: { upgrading: true } },
    { emailRedirectTo: redirectUrl() },
  );
  if (error) throw new Error(friendly(error));
  // With email confirmation turned off, the email is linked right away.
  await supabase.auth.refreshSession();
  return upgradeStep(data.user);
}

// Sends the same confirmation email again (no new email change).
export async function resendLink(email: string): Promise<void> {
  const { error } = await supabase.auth.resend({
    type: "email_change",
    email,
    options: { emailRedirectTo: redirectUrl() },
  });
  if (error) throw new Error(friendly(error));
}

// Supabase puts link problems (like an expired link) in the URL hash of the
// page it redirects to. Read it once so the learner knows what happened.
export function linkErrorFromUrl(): string | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const description = params.get("error_description");
  return description
    ? `That link didn't work: ${description.replace(/\+/g, " ")}`
    : null;
}

// After the learner clicks the link: fetch the latest user from the server
// and refresh the session so is_anonymous updates everywhere.
export async function checkConfirmed(): Promise<UpgradeStep> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw new Error(friendly(error));
  await supabase.auth.refreshSession();
  return upgradeStep(data.user);
}

export async function setPassword(password: string): Promise<UpgradeStep> {
  const { data, error } = await supabase.auth.updateUser({
    password,
    data: { upgrading: false },
  });
  if (error) throw new Error(friendly(error));
  await supabase.auth.refreshSession();
  return upgradeStep(data.user);
}
