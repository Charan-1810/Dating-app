"use server";

import { redirect } from "next/navigation";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { CITIES, GENDERS, INTERESTED_IN, INTENTS, getAge } from "@/lib/options";

const isOneOf = (list, value) => list.some((o) => o.value === value);

export async function createProfile(prevState, formData) {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const profile = {
    id: user.id,
    name: formData.get("name")?.trim(),
    birthdate: formData.get("birthdate"),
    gender: formData.get("gender"),
    interested_in: formData.get("interested_in"),
    city: formData.get("city"),
    intent: formData.get("intent"),
    // An unticked checkbox isn't sent at all; a ticked one sends "on"
    elitmus_consent: formData.get("elitmus_consent") === "on",
  };

  if (!profile.name) return { error: "Please enter your first name." };
  if (!profile.birthdate || getAge(profile.birthdate) < 18) {
    return { error: "You must be 18 or older to join." };
  }
  if (
    !isOneOf(GENDERS, profile.gender) ||
    !isOneOf(INTERESTED_IN, profile.interested_in) ||
    !CITIES.includes(profile.city) ||
    !isOneOf(INTENTS, profile.intent)
  ) {
    return { error: "Please choose from the options." };
  }

  const { error } = await supabase.from("profiles").insert(profile);
  // 23505 = a profile already exists (e.g. the form was submitted twice): just carry on
  if (error && error.code !== "23505") return { error: error.message };

  redirect("/photos");
}