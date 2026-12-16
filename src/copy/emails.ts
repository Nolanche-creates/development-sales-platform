/**
 * Email wording, in one place. DRAFTS: Michelle and Johan to approve the
 * welcome email before launch.
 */
import { formatArea, formatPhone, formatRand } from "@/lib/format";

export type InterestLine = { erf?: string; sizeM2?: number | null; price?: number | null; houseOption?: string };

function interestText(lines: InterestLine[]): string {
  return lines
    .map((l) =>
      l.erf
        ? `- Erf ${l.erf}${l.sizeM2 ? `, ${formatArea(l.sizeM2)}` : ""}${l.price ? `, ${formatRand(l.price)}` : ""}`
        : `- ${l.houseOption}`,
    )
    .join("\n");
}

export function welcomeEmail(p: {
  firstName: string;
  developmentName: string;
  agentName: string;
  agentPhone: string | null;
  brokerage: string | null;
  interests: InterestLine[];
}) {
  const subject = `Thanks for your interest in ${p.developmentName}`;
  const text = [
    `Hi ${p.firstName},`,
    "",
    `Thank you for registering your interest in ${p.developmentName}. I'm ${p.agentName}, and I'll personally help you find the right stand and home.`,
    p.interests.length > 0 ? `\nYou told us you're interested in:\n${interestText(p.interests)}` : "",
    "",
    "I'll be in touch shortly to answer your questions and, if you'd like, arrange a visit to the site.",
    `If you'd like to chat sooner, simply reply to this email${p.agentPhone ? ` or call me on ${formatPhone(p.agentPhone)}` : ""}.`,
    "",
    "Kind regards,",
    p.agentName,
    p.brokerage ?? "",
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");
  return { subject, text };
}

export function newLeadEmail(p: {
  buyerName: string;
  phone: string | null;
  email: string | null;
  developmentName: string;
  interests: InterestLine[];
  message: string | null;
  helloBond: boolean;
  isNew: boolean;
  appUrl: string;
}) {
  const subject = `${p.isNew ? "New lead" : "Returning lead"}: ${p.buyerName} (${p.developmentName})`;
  const text = [
    `${p.buyerName} registered interest in ${p.developmentName} on the website.${p.isNew ? "" : " They were already in your buyer list, so the enquiry was added to their record."}`,
    "",
    `Phone: ${p.phone ? formatPhone(p.phone) : "-"}`,
    `Email: ${p.email ?? "-"}`,
    `Hello Bond pre-approval: ${p.helloBond ? "Yes, referred" : "No"}`,
    p.interests.length > 0 ? `\nInterested in:\n${interestText(p.interests)}` : "",
    p.message ? `\nMessage:\n${p.message}` : "",
    "",
    `Open the app: ${p.appUrl}`,
  ].join("\n");
  return { subject, text };
}

/** Only what Hello Bond needs: never anything else about the buyer or the stand. */
export function helloBondEmail(p: { buyerName: string; phone: string | null; email: string | null; developmentName: string; agentName: string }) {
  const subject = `Bond pre-approval request: ${p.buyerName}`;
  const text = [
    "Hello Bond team,",
    "",
    `${p.buyerName} has asked for a free, no-obligation bond pre-approval while enquiring about ${p.developmentName}, and agreed that we may share these details with you:`,
    "",
    `Name: ${p.buyerName}`,
    `Phone: ${p.phone ? formatPhone(p.phone, "international") : "-"}`,
    `Email: ${p.email ?? "-"}`,
    `Development: ${p.developmentName}`,
    "",
    "Thank you,",
    p.agentName,
  ].join("\n");
  return { subject, text };
}
