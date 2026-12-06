"use server";

import { redirect } from "next/navigation";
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

  const { data, error } = await supabase.auth.signUp({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (error) return { error: error.message };
  // With "Confirm email" switched on in Supabase, sign-up gives no session yet.
  // Without this message the user would silently land back on /login.
  if (!data.session) {
    return { notice: "Almost there! Check your inbox and click the link to confirm your email, then log in." };
  }
  redirect("/onboarding");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}