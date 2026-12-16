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
  site: {
    registerCta: "Register your interest",
    standsTitle: "Stand plan",
    standsIntro: "Tap a stand to see its size and price. Prices are for the plot only.",
    standsNone: "There are no stands to show right now. Register your interest and we'll let you know when new stands are released.",
    allPhases: "All phases",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    resetView: "Show the whole phase",
    planHint: "Tap an area to zoom in, then tap a stand for its size and price. Pinch or use + and − to zoom, and drag to move around.",
    notOnPlan: "Not on the plan yet",
    phase: "Phase",
    erf: "Erf",
    size: "Size",
    price: "Price",
    status: "Status",
    priceOnRequest: "Price on request",
    packageFrom: "Plot & plan from",
    toBeConfirmed: "To be confirmed",
    addToEnquiry: "I'm interested in this stand",
    removeFromEnquiry: "Remove from my enquiry",
    close: "Close",
    selectedStands: (n: number) => (n === 1 ? "1 stand selected" : `${n} stands selected`),
    houseOptionsTitle: "House designs",
    houseOptionsIntro: "Each design is sold together with a stand as one plot-and-plan package.",
    bedrooms: "Bedrooms",
    bathrooms: "Bathrooms",
    garage: { none: "No garage", single: "Single garage", double: "Double garage" } as Record<string, string>,
    sizeIncludesGarage: "including the garage",
    highlightsTitle: "Why St Helena Bay",
    journeyTitle: "How buying works",
    stepLabel: (n: number) => `Step ${n}`,
    finePrintTitle: "Good to know",
    marketedBy: "Marketed by",
    privacyNotice: "Privacy notice",
    notFound: "This development isn't available.",
  },
  form: {
    title: "Register your interest",
    intro: "Leave your details and we'll be in touch. There's no obligation.",
    fullName: "Full name",
    phone: "Phone number",
    phoneHint: "For example 082 123 4567",
    email: "Email address",
    stands: "Stands you're interested in",
    standsHint: "Tap stands on the plan to add them here.",
    noStandsSelected: "None selected yet. You can still register without choosing.",
    houseOptions: "House designs you like",
    message: "Message (optional)",
    readPrivacyNotice: "Read the privacy notice",
    submit: "Register my interest",
    submitting: "Sending…",
    thanksTitle: "Thank you!",
    thanksText: "We've received your details and will be in touch soon. Check your inbox for a welcome email.",
    errors: {
      fullName: "Please enter your name.",
      phone: "Please enter a valid phone number, for example 082 123 4567.",
      email: "Please enter a valid email address.",
      popia: "Please tick the box to agree, so we can contact you.",
      general: "Something went wrong and your details weren't sent. Please try again, or phone us.",
    },
  },
  legal: {
    /** Change the version whenever the wording changes: consent records keep both. */
    version: "2026-12-16",
    popia: (organisation: string) =>
      `I agree that ${organisation} may use my name, phone number and email address to contact me about this development, as explained in the privacy notice.`,
    helloBond:
      "Yes, I'd like a free, no-obligation bond pre-approval from Hello Bond. I agree that my name, phone number and email may be shared with Hello Bond for this purpose.",
  },
  privacy: {
    // DRAFT wording: to be reviewed before launch.
    title: "Privacy notice",
    updated: "Last updated 16 Dec 2026",
    sections: (org: { name: string; brokerage: string | null; email: string | null; phone: string | null }) => [
      {
        heading: "Who we are",
        body: [
          `${org.name}${org.brokerage ? ` (${org.brokerage})` : ""} is the responsible party for the personal information you give us on this website, as defined in the Protection of Personal Information Act (POPIA).`,
          [org.email && `Email: ${org.email}`, org.phone && `Phone: ${org.phone}`].filter(Boolean).join(" · "),
        ],
      },
      {
        heading: "What we collect",
        body: [
          "Your name, phone number and email address, the stands and house designs you're interested in, and any message you send us. We also keep a record of what you agreed to and when.",
          "We never ask for, collect or store payslips, bank statements, ID copies or credit information.",
        ],
      },
      {
        heading: "Why we use it",
        body: [
          "To answer your enquiry, keep you informed about this development, arrange site visits, and help you through reserving and buying a stand.",
        ],
      },
      {
        heading: "Who we share it with",
        body: [
          "Only if you tick the Hello Bond box, we share your name, phone number and email address, and the development you're interested in, with Hello Bond so they can contact you about a free, no-obligation bond pre-approval. Hello Bond handles any financial information directly with you.",
          "We use trusted service providers to run this website, store information and send emails. They may only use your information to provide that service to us.",
          "We don't sell your information.",
        ],
      },
      {
        heading: "How long we keep it",
        body: ["For as long as you're interested in this development, and afterwards only as long as the law requires."],
      },
      {
        heading: "Your rights",
        body: [
          "You may ask to see, correct or delete your information at any time, or ask us to stop contacting you. Contact us using the details above.",
          "If you're unhappy with how we handle your information, you may complain to the Information Regulator (South Africa): inforeg.org.za.",
        ],
      },
    ],
    back: "Back to the development",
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
