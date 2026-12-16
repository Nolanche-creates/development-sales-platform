import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { StandStatus } from "@/lib/domain";

export type SiteContent = {
  tagline?: string;
  hero_image?: string;
  intro?: string[];
  location?: { title?: string; text?: string };
  highlights?: string[];
  journey?: { title: string; text: string }[];
  fine_print?: string[];
};

export type Site = {
  id: string;
  slug: string;
  public_name: string;
  area: string | null;
  status: "draft" | "live" | "closed";
  theme: { colours?: { background?: string; text?: string; accent?: string } };
  content: SiteContent;
  noindex: boolean;
  visible_stand_statuses: StandStatus[];
  organisation: {
    name: string;
    slug: string;
    phone: string | null;
    contact_email: string | null;
    brokerage: string | null;
    website: string | null;
    legal_lines: string[];
  };
};

export type PlanShape =
  | { type: "rect"; x: number; y: number; width: number; height: number }
  | { type: "polygon"; points: [number, number][] };

export type PublicStand = {
  id: string;
  erf_number: string;
  phase: string | null;
  size_m2: number | null;
  price: number | null;
  status: StandStatus;
  plan_shape: PlanShape | null;
};

export type PublicHouseOption = {
  id: string;
  name: string;
  bedrooms: number | null;
  bathrooms: number | null;
  garage: "none" | "single" | "double" | null;
  size_m2: number | null;
  size_includes_garage: boolean | null;
  description: string | null;
  price: number | null;
  package_price_from: number | null;
  images: string[];
};

export type SiteData = { site: Site; stands: PublicStand[]; houseOptions: PublicHouseOption[] };

const toNumber = (value: number | string | null) => (value === null ? null : Number(value));

/**
 * Everything a development's public website shows. Read as an anonymous
 * visitor through the database's public functions, which never return
 * internal flags, addresses or seller details. Cached for 30 seconds, so the
 * stand plan stays close to live without a database call on every visit.
 */
export async function getSite(site: string): Promise<SiteData | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 300 });
  cacheTag(`site:${site}`);

  const supabase = createPublicClient();
  const [dev, stands, options] = await Promise.all([
    supabase.rpc("site_development", { site }),
    supabase.rpc("site_stands", { site }),
    supabase.rpc("site_house_options", { site }),
  ]);
  for (const result of [dev, stands, options]) {
    if (result.error) throw new Error(result.error.message);
  }
  if (!dev.data) return null;

  return {
    site: dev.data as Site,
    stands: ((stands.data ?? []) as PublicStand[]).map((s) => ({
      ...s,
      size_m2: toNumber(s.size_m2),
      price: toNumber(s.price),
    })),
    houseOptions: ((options.data ?? []) as PublicHouseOption[]).map((h) => ({
      ...h,
      size_m2: toNumber(h.size_m2),
      price: toNumber(h.price),
      package_price_from: toNumber(h.package_price_from),
    })),
  };
}
