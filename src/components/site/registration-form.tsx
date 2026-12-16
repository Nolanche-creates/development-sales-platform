"use client";

import { useActionState } from "react";
import Link from "next/link";
import { copy } from "@/copy/en";
import { formatRand } from "@/lib/format";
import type { PublicHouseOption, PublicStand } from "@/lib/site/data";
import type { RegisterState } from "@/app/s/[site]/actions";
import { useEnquiry } from "./enquiry-context";

const input =
  "w-full rounded-lg border-2 border-black/30 bg-white px-4 py-3 text-base text-black outline-none focus:border-black focus:ring-4 focus:ring-[var(--site-accent)]";

export function RegistrationForm({
  action,
  stands,
  houseOptions,
  organisationName,
  privacyHref,
}: {
  action: (state: RegisterState, form: FormData) => Promise<RegisterState>;
  stands: PublicStand[];
  houseOptions: PublicHouseOption[];
  organisationName: string;
  privacyHref: string;
}) {
  const { standIds, toggleStand } = useEnquiry();
  const [state, formAction, pending] = useActionState(action, { status: "idle" });
  const errors = state.errors ?? {};
  const typed = state.values ?? {};
  const typedText = (name: string) => (typeof typed[name] === "string" ? (typed[name] as string) : "");
  const typedIds = Array.isArray(typed.houseOptionIds) ? typed.houseOptionIds : [];

  if (state.status === "done") {
    return (
      <div className="rounded-2xl bg-[var(--site-accent)] p-6 text-black" role="status">
        <h3 className="font-script text-4xl">{copy.form.thanksTitle}</h3>
        <p className="mt-3 text-lg">{copy.form.thanksText}</p>
      </div>
    );
  }

  const selected = stands.filter((s) => standIds.includes(s.id));

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {/* Bots fill in fields people can't see. */}
      <div aria-hidden="true" className="hidden">
        <label>
          Company <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <Field label={copy.form.fullName} error={errors.fullName && copy.form.errors.fullName}>
        <input name="fullName" autoComplete="name" required defaultValue={typedText("fullName")} className={input} />
      </Field>
      <Field label={copy.form.phone} hint={copy.form.phoneHint} error={errors.phone && copy.form.errors.phone}>
        <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={typedText("phone")} className={input} />
      </Field>
      <Field label={copy.form.email} error={errors.email && copy.form.errors.email}>
        <input name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={typedText("email")} className={input} />
      </Field>

      <fieldset>
        <legend className="font-semibold">{copy.form.stands}</legend>
        <p className="text-sm opacity-70">{copy.form.standsHint}</p>
        {selected.length === 0 ? (
          <p className="mt-2 text-sm">{copy.form.noStandsSelected}</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {selected.map((s) => (
              <li key={s.id}>
                <input type="hidden" name="standIds" value={s.id} />
                <button
                  type="button"
                  onClick={() => toggleStand(s.id)}
                  className="rounded-full border-2 border-black bg-[var(--site-accent)] px-3 py-1 text-sm font-semibold text-black"
                  aria-label={`${copy.site.removeFromEnquiry}: ${copy.site.erf} ${s.erf_number}`}
                >
                  {copy.site.erf} {s.erf_number}
                  {s.price !== null && ` · ${formatRand(s.price)}`} ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      {houseOptions.length > 0 && (
        <fieldset>
          <legend className="font-semibold">{copy.form.houseOptions}</legend>
          <div className="mt-2 flex flex-wrap gap-3">
            {houseOptions.map((h) => (
              <label key={h.id} className="flex items-center gap-2 rounded-full border-2 border-black/30 px-4 py-2">
                <input type="checkbox" name="houseOptionIds" value={h.id} defaultChecked={typedIds.includes(h.id)} className="h-5 w-5 accent-black" />
                {h.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <Field label={copy.form.message}>
        <textarea name="message" rows={3} maxLength={2000} defaultValue={typedText("message")} className={input} />
      </Field>

      {/* Hello Bond: unticked by default, as required. */}
      <label className="flex items-start gap-3 rounded-lg border-2 border-black/15 p-4">
        <input type="checkbox" name="helloBond" defaultChecked={typed.helloBond === true} className="mt-1 h-5 w-5 shrink-0 accent-black" />
        <span className="text-sm">{copy.legal.helloBond}</span>
      </label>

      <div>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="popia" required defaultChecked={typed.popia === true} className="mt-1 h-5 w-5 shrink-0 accent-black" />
          <span className="text-sm">
            {copy.legal.popia(organisationName)}{" "}
            <Link href={privacyHref} className="underline underline-offset-2" target="_blank">
              {copy.form.readPrivacyNotice}
            </Link>
          </span>
        </label>
        {errors.popia && <p className="mt-2 text-sm font-semibold">{copy.form.errors.popia}</p>}
      </div>

      {state.status === "error" && !state.errors && (
        <p role="alert" className="rounded-lg border-l-4 border-black bg-[var(--site-accent)]/40 px-4 py-3 text-sm">
          {copy.form.errors.general}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-black px-6 py-4 text-lg font-semibold text-white disabled:opacity-60"
      >
        {pending ? copy.form.submitting : copy.form.submit}
      </button>
    </form>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | false | undefined; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-semibold">{label}</span>
      {hint && <span className="text-sm opacity-70">{hint}</span>}
      {children}
      {error && (
        <span role="alert" className="text-sm font-semibold">
          {error}
        </span>
      )}
    </label>
  );
}
