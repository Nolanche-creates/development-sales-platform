import type { NextRequest } from "next/server";
import { rewriteDevelopmentHost, updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // A development's own web address shows its public website; no login needed.
  const site = rewriteDevelopmentHost(request);
  if (site) return site;
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static files and images.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
