import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "./env";

/** A Supabase client for code that runs in the browser. */
export function createClient() {
  const { url, key } = supabaseEnv();
  return createBrowserClient(url, key);
}
