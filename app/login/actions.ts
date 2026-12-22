"use server";
import { redirect } from "next/navigation";
import { cloud } from "../../lib/supabase/config";
import { serverClient } from "../../lib/supabase/server";

export async function signIn(_previous: { error: string; email: string }, form: FormData) {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!cloud) redirect("/");

  const supabase = await serverClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const message =
      error.code === "invalid_credentials" ? "Wrong email or password."
      : !error.status || error.status >= 500 ? "Could not reach your database. Check your internet, and that the Supabase project is not paused."
      : error.message;
    return { error: message, email };
  }
  redirect("/");
}
