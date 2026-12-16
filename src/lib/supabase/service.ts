import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/**
 * A Supabase client with full access, bypassing row-level security. Server
 * code only, and only for jobs no signed-in user does: recording a website
 * registration and looking up where to send notification emails.
 */
export function createServiceClient() {
  const { url } = supabaseEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not set.");
  return createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
