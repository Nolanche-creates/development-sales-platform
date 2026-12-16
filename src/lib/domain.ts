/**
 * The fixed lists of values used across the platform. These must match the
 * CHECK rules in supabase/migrations. Display labels live in src/copy.
 */
export const STAND_STATUSES = ["available", "reserved", "under_offer", "sold", "withdrawn"] as const;
export type StandStatus = (typeof STAND_STATUSES)[number];

export const BUYER_STAGES = ["new", "contacted", "interested", "site_visit", "reserved", "sale", "lost"] as const;
export type BuyerStage = (typeof BUYER_STAGES)[number];

export const BUYER_SOURCES = ["website", "facebook", "whatsapp", "referral", "manual"] as const;
export type BuyerSource = (typeof BUYER_SOURCES)[number];

export const MEMBER_ROLES = ["owner", "team_member"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

export const BOND_STATUSES = ["not_requested", "referred", "pre_approved", "not_proceeding"] as const;
export type BondStatus = (typeof BOND_STATUSES)[number];

export const DEVELOPMENT_STATUSES = ["draft", "live", "closed"] as const;
export type DevelopmentStatus = (typeof DEVELOPMENT_STATUSES)[number];

/** How long a reservation holds a stand. */
export const RESERVATION_DAYS = 14;

export const TIME_ZONE = "Africa/Johannesburg";
