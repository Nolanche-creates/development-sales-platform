import { normalisePhone } from "@/lib/format";

export type RegistrationInput = {
  fullName: string;
  phone: string;
  email: string;
  standIds: string[];
  houseOptionIds: string[];
  message: string | null;
  popia: boolean;
  helloBond: boolean;
};

export type RegistrationErrors = Partial<Record<"fullName" | "phone" | "email" | "popia", true>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Accepts South African numbers in any common form, plus international numbers starting with +. */
export function cleanPhone(raw: string): string | null {
  const za = normalisePhone(raw);
  if (za) return za;
  const digits = raw.replace(/[^\d+]/g, "");
  return /^\+(?!27)\d{8,15}$/.test(digits) ? digits : null;
}

/** Checks a registration form and tidies its values. Never trusts the browser. */
export function parseRegistration(
  form: FormData,
): { ok: true; input: RegistrationInput } | { ok: false; errors: RegistrationErrors } {
  const text = (name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max);
  const ids = (name: string) =>
    [...new Set(form.getAll(name).map(String))].filter((id) => UUID.test(id)).slice(0, 50);

  const fullName = text("fullName", 120);
  const phone = cleanPhone(text("phone", 40));
  const email = text("email", 200).toLowerCase();
  const popia = form.get("popia") === "on";

  const errors: RegistrationErrors = {};
  if (fullName.length < 2) errors.fullName = true;
  if (!phone) errors.phone = true;
  if (!EMAIL.test(email)) errors.email = true;
  if (!popia) errors.popia = true;
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    input: {
      fullName,
      phone: phone!,
      email,
      standIds: ids("standIds"),
      houseOptionIds: ids("houseOptionIds"),
      message: text("message", 2000) || null,
      popia,
      helloBond: form.get("helloBond") === "on",
    },
  };
}

/** A hidden field people can't see; bots fill it in. */
export function looksLikeABot(form: FormData): boolean {
  return String(form.get("company") ?? "") !== "";
}
