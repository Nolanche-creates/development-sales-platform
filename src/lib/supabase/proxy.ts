import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Paths that need a signed-in user. */
const PROTECTED_PREFIXES = ["/app"];

/**
 * Hosts that serve the agent app. Any other host (for example
 * sthelenaviews.johannolan.co.za) is a development's public website.
 */
function isAppHost(host: string): boolean {
  const hostname = host.split(":")[0].toLowerCase();
  const appHosts = (process.env.APP_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return (
    appHosts.includes(hostname) ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".netlify.app")
  );
}

/** On a development's own web address, show its public site. */
export function rewriteDevelopmentHost(request: NextRequest): NextResponse | null {
  const host = request.headers.get("host") ?? "";
  if (!host || isAppHost(host)) return null;
  const hostname = host.split(":")[0].toLowerCase();
  const url = request.nextUrl.clone();
  url.pathname = `/s/${hostname}${request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname}`;
  return NextResponse.rewrite(url);
}

/**
 * Runs before every page: keeps the login session fresh and sends signed-out
 * visitors from the agent app to the sign-in page.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response; // not configured yet; pages show a helpful message

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([header, value]) => response.headers.set(header, value));
      },
    },
  });

  // Checks the login token's signature; refreshes it if it has expired.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const path = request.nextUrl.pathname;
  if (!signedIn && PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", path);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}
