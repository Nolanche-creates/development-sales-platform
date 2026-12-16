import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

/** A Supabase client for the public website: an anonymous visitor, no cookies. */
export function createPublicClient() {
  const { url, key } = supabaseEnv();
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
