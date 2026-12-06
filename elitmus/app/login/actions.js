"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function login(prevState, formData) {
  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (error) return { error: error.message };
  redirect("/");
}

export async function signup(prevState, formData) {
  const supabase = await createClient();

  // The confirmation email links back to /auth/confirm on whichever site you signed up
  // on (localhost or the deployed URL), which logs you straight in. This URL must be in
  // Supabase → Authentication → URL Configuration → Redirect URLs.
  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const { data, error } = await supabase.auth.signUp({
    email: formData.get("email"),
    password: formData.get("password"),
    options: { emailRedirectTo: `${origin}/auth/confirm` },
  });

  if (error) return { error: error.message };
  // With "Confirm email" switched on in Supabase, sign-up gives no session yet.
  // Without this message the user would silently land back on /login.
  if (!data.session) {
    return { notice: "Almost there! Check your inbox and click the link to confirm your email. It logs you straight in." };
  }
  redirect("/onboarding");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}