/**
 * All words shown on screen, in one place, so an Afrikaans version can be
 * added later by copying this file to af.ts and translating it.
 */
import type { BuyerStage, MemberRole, StandStatus } from "@/lib/domain";

export const en = {
  platformName: "Development Sales",
  home: {
    title: "Sell every stand, follow up every buyer",
    intro: "The sales system for property developments: buyers, stands, reservations and follow-ups in one place.",
    signIn: "Agent sign in",
  },
  login: {
    title: "Sign in",
    email: "Email address",
    password: "Password",
    submit: "Sign in",
    submitting: "Signing in…",
    failed: "That email and password don't match. Please try again.",
    noAccount: "Accounts are by invitation only. Ask your organisation owner to invite you.",
    linkFailed: "That link has expired or was already used. Please sign in, or ask for a new link.",
  },
  app: {
    signedInAs: "Signed in as",
    signOut: "Sign out",
    platformAdmin: "Platform admin",
    yourOrganisations: "Your organisations",
    noOrganisations: "You're not part of an organisation yet. Ask an organisation owner to add you.",
    developments: "Developments",
    noDevelopments: "No developments yet.",
    stands: "stands",
    buyers: "buyers",
    criticalList: "on the critical list",
    demo: "Demo data",
    loading: "Loading…",
    notConfigured: "Supabase isn't connected yet. See the README for setup steps.",
  },
  roles: {
    owner: "Owner",
    team_member: "Team member",
  } satisfies Record<MemberRole, string>,
  standStatus: {
    available: "Available",
    reserved: "Reserved",
    under_offer: "Under offer",
    sold: "Sold",
    withdrawn: "Withdrawn",
  } satisfies Record<StandStatus, string>,
  buyerStage: {
    new: "New",
    contacted: "Contacted",
    interested: "Interested",
    site_visit: "Site visit",
    reserved: "Reserved",
    sale: "Sale (OTP signed)",
    lost: "Lost",
  } satisfies Record<BuyerStage, string>,
} as const;

export const copy = en;
