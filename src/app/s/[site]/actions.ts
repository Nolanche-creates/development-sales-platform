"use server";

import { after } from "next/server";
import { copy } from "@/copy/en";
import { helloBondEmail, newLeadEmail, welcomeEmail, type InterestLine } from "@/copy/emails";
import { sendEmail } from "@/lib/email/send";
import { getSite } from "@/lib/site/data";
import { looksLikeABot, parseRegistration, type RegistrationErrors } from "@/lib/site/registration";
import { createServiceClient } from "@/lib/supabase/service";

export type RegisterState = {
  status: "idle" | "done" | "error";
  errors?: RegistrationErrors;
  /** What the visitor typed, so nothing is lost when we ask them to fix something. */
  values?: Record<string, string | string[] | boolean>;
};

function typedValues(form: FormData): RegisterState["values"] {
  return {
    fullName: String(form.get("fullName") ?? ""),
    phone: String(form.get("phone") ?? ""),
    email: String(form.get("email") ?? ""),
    message: String(form.get("message") ?? ""),
    houseOptionIds: form.getAll("houseOptionIds").map(String),
    helloBond: form.get("helloBond") === "on",
    popia: form.get("popia") === "on",
  };
}

export async function registerInterest(site: string, _previous: RegisterState, form: FormData): Promise<RegisterState> {
  // Pretend all went well for bots, so they don't try again.
  if (looksLikeABot(form)) return { status: "done" };

  const parsed = parseRegistration(form);
  if (!parsed.ok) return { status: "error", errors: parsed.errors, values: typedValues(form) };
  const input = parsed.input;

  const data = await getSite(site);
  if (!data) return { status: "error", values: typedValues(form) };
  const { site: dev, stands, houseOptions } = data;

  const supabase = createServiceClient();
  const { data: result, error } = await supabase.rpc("register_interest", {
    site,
    full_name: input.fullName,
    phone: input.phone,
    email: input.email,
    stand_ids: input.standIds,
    house_option_ids: input.houseOptionIds,
    message: input.message,
    popia_wording: copy.legal.popia(dev.organisation.name),
    popia_version: copy.legal.version,
    hello_bond: input.helloBond,
    hello_bond_wording: copy.legal.helloBond,
  });
  if (error || !result) {
    console.error("register_interest failed", error?.message);
    return { status: "error", values: typedValues(form) };
  }

  const registration = result as {
    buyer_id: string;
    is_new: boolean;
    organisation_id: string;
    assigned_agent_id: string | null;
    hello_bond_referred: boolean;
  };

  // Emails go out after the visitor has seen the thank-you message.
  after(() =>
    sendRegistrationEmails({
      registration,
      input,
      developmentName: dev.public_name,
      interests: [
        ...stands
          .filter((s) => input.standIds.includes(s.id))
          .map((s): InterestLine => ({ erf: s.erf_number, sizeM2: s.size_m2, price: s.price })),
        ...houseOptions.filter((h) => input.houseOptionIds.includes(h.id)).map((h): InterestLine => ({ houseOption: h.name })),
      ],
    }),
  );

  return { status: "done" };
}

async function sendRegistrationEmails(p: {
  registration: { buyer_id: string; is_new: boolean; organisation_id: string; assigned_agent_id: string | null; hello_bond_referred: boolean };
  input: { fullName: string; phone: string; email: string; message: string | null; helloBond: boolean };
  developmentName: string;
  interests: InterestLine[];
}) {
  const supabase = createServiceClient();
  const { registration, input } = p;

  const { data: org } = await supabase
    .from("organisations")
    .select("name, phone, contact_email, reply_to_email, hello_bond_email, brand_settings")
    .eq("id", registration.organisation_id)
    .single();
  if (!org) return;

  const brand = (org.brand_settings ?? {}) as { signature_name?: string; brokerage?: string };
  const agentName = brand.signature_name ?? org.name;

  // Who hears about new leads: the organisation's contact email, else the assigned agent.
  let notifyTo: string | null = org.contact_email;
  if (!notifyTo && registration.assigned_agent_id) {
    const { data: agent } = await supabase.auth.admin.getUserById(registration.assigned_agent_id);
    notifyTo = agent.user?.email ?? null;
  }

  const log = async (type: "email" | "system", summary: string) => {
    await supabase.from("activities").insert({
      organisation_id: registration.organisation_id,
      buyer_id: registration.buyer_id,
      type,
      summary,
    });
  };
  const outcome = async (what: string, to: string | null, send: () => ReturnType<typeof sendEmail>) => {
    if (!to) return log("system", `${what} not sent: no email address is set up for it`);
    const result = await send();
    return result.sent ? log("email", `${what} sent to ${to}`) : log("system", `${what} not sent: ${result.reason}`);
  };

  const welcome = welcomeEmail({
    firstName: input.fullName.split(/\s+/)[0],
    developmentName: p.developmentName,
    agentName,
    agentPhone: org.phone,
    brokerage: brand.brokerage ?? null,
    interests: p.interests,
  });
  await outcome("Welcome email", input.email, () =>
    sendEmail({ to: input.email, ...welcome, replyTo: org.reply_to_email ?? org.contact_email }),
  );

  const lead = newLeadEmail({
    buyerName: input.fullName,
    phone: input.phone,
    email: input.email,
    developmentName: p.developmentName,
    interests: p.interests,
    message: input.message,
    helloBond: input.helloBond,
    isNew: registration.is_new,
    appUrl: `${process.env.APP_URL ?? "http://localhost:3000"}/app`,
  });
  await outcome("New-lead notification", notifyTo, () => sendEmail({ to: notifyTo!, ...lead, replyTo: input.email }));

  if (registration.hello_bond_referred) {
    const bond = helloBondEmail({
      buyerName: input.fullName,
      phone: input.phone,
      email: input.email,
      developmentName: p.developmentName,
      agentName,
    });
    await outcome("Hello Bond referral email", org.hello_bond_email, () =>
      sendEmail({ to: org.hello_bond_email!, ...bond, replyTo: org.reply_to_email ?? org.contact_email }),
    );
  }
}
