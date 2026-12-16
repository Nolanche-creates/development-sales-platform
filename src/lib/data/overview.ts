import "server-only";
import { redirect } from "next/navigation";
import type { MemberRole, StandStatus } from "@/lib/domain";
import { createClient } from "@/lib/supabase/server";

export type Overview = {
  user: { id: string; email: string | null; name: string | null; isPlatformAdmin: boolean };
  organisations: {
    id: string;
    name: string;
    isDemo: boolean;
    role: MemberRole | null; // null = seen as platform admin
    buyerCount: number;
    developments: {
      id: string;
      name: string;
      publicName: string;
      area: string | null;
      standsByStatus: Partial<Record<StandStatus, number>>;
      standCount: number;
      criticalCount: number;
    }[];
  }[];
};

/**
 * Everything the signed-in person may see, at a glance. All of it is fetched
 * as that person, so row-level security decides what comes back.
 */
export async function getOverview(): Promise<Overview> {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) redirect("/login");

  const [profile, memberships, organisations, developments, stands, buyers] = await Promise.all([
    supabase.from("profiles").select("full_name, is_platform_admin").eq("id", claims.sub).maybeSingle(),
    supabase.from("memberships").select("organisation_id, role").eq("user_id", claims.sub),
    supabase.from("organisations").select("id, name, is_demo").order("name"),
    supabase.from("developments").select("id, organisation_id, name, public_name, area").order("public_name"),
    supabase.from("stands").select("development_id, status, internal_flag").limit(10000),
    supabase.from("buyers").select("organisation_id").limit(10000),
  ]);

  for (const result of [profile, memberships, organisations, developments, stands, buyers]) {
    if (result.error) throw new Error(result.error.message);
  }

  const roleByOrg = new Map((memberships.data ?? []).map((m) => [m.organisation_id, m.role as MemberRole]));

  return {
    user: {
      id: claims.sub,
      email: (claims.email as string | undefined) ?? null,
      name: profile.data?.full_name ?? null,
      isPlatformAdmin: profile.data?.is_platform_admin ?? false,
    },
    organisations: (organisations.data ?? []).map((org) => ({
      id: org.id,
      name: org.name,
      isDemo: org.is_demo,
      role: roleByOrg.get(org.id) ?? null,
      buyerCount: (buyers.data ?? []).filter((b) => b.organisation_id === org.id).length,
      developments: (developments.data ?? [])
        .filter((d) => d.organisation_id === org.id)
        .map((d) => {
          const own = (stands.data ?? []).filter((s) => s.development_id === d.id);
          const standsByStatus: Partial<Record<StandStatus, number>> = {};
          for (const s of own) {
            const status = s.status as StandStatus;
            standsByStatus[status] = (standsByStatus[status] ?? 0) + 1;
          }
          return {
            id: d.id,
            name: d.name,
            publicName: d.public_name,
            area: d.area,
            standsByStatus,
            standCount: own.length,
            criticalCount: own.filter((s) => s.internal_flag).length,
          };
        }),
    })),
  };
}
