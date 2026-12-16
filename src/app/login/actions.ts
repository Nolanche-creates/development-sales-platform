"use server";

import { redirect } from "next/navigation";
import { copy } from "@/copy/en";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error: string | null };

/** Only allow redirects to pages inside this site, never to another website. */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/app";
}

export async function signIn(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: copy.login.failed };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: copy.login.failed };

  redirect(safeNext(formData.get("next")));
}
