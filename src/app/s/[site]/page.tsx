import { Suspense, type CSSProperties } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { copy } from "@/copy/en";
import { EnquiryProvider } from "@/components/site/enquiry-context";
import { RegistrationForm } from "@/components/site/registration-form";
import { StandPlan } from "@/components/site/stand-plan";
import { formatArea, formatPhone, formatRand } from "@/lib/format";
import { getSite, type PublicHouseOption } from "@/lib/site/data";
import { registerInterest } from "./actions";

export async function generateMetadata({ params }: PageProps<"/s/[site]">): Promise<Metadata> {
  const { site } = await params;
  const data = await getSite(decodeURIComponent(site));
  if (!data) return { robots: { index: false, follow: false } };
  return {
    title: data.site.public_name,
    description: data.site.content.tagline,
    robots: data.site.noindex ? { index: false, follow: false } : { index: true, follow: true },
  };
}

export default function DevelopmentSite({ params }: PageProps<"/s/[site]">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <SiteContent params={params} />
    </Suspense>
  );
}

async function SiteContent({ params }: { params: PageProps<"/s/[site]">["params"] }) {
  const site = decodeURIComponent((await params).site);
  const data = await getSite(site);
  if (!data) notFound();
  const { site: dev, stands, houseOptions } = data;
  const c = dev.content;
  const colours = dev.theme.colours ?? {};
  const style = {
    "--site-bg": colours.background ?? "#ffffff",
    "--site-fg": colours.text ?? "#000000",
    "--site-accent": colours.accent ?? "#ffe600",
  } as CSSProperties;
  // On the development's own web address the privacy notice is /privacy; elsewhere /s/<slug>/privacy.
  const privacyHref = site.includes(".") ? "/privacy" : `/s/${site}/privacy`;

  return (
    <EnquiryProvider>
      <div style={style} className="flex min-h-screen flex-col bg-[var(--site-bg)] text-[var(--site-fg)]">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-black px-5 py-3 text-white">
          <span className="font-script text-2xl">{dev.public_name}</span>
          <a href="#register" className="rounded-full bg-[var(--site-accent)] px-4 py-2 text-sm font-semibold text-black">
            {copy.site.registerCta}
          </a>
        </header>

        <section className="relative overflow-hidden bg-black px-5 pt-12 pb-16 text-white">
          {c.hero_image && (
            <>
              <Image src={c.hero_image} alt="" fill priority sizes="100vw" className="object-cover" />
              <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/40 to-black/80" />
            </>
          )}
          <div className={`relative mx-auto max-w-3xl ${c.hero_image ? "pt-24" : ""}`}>
            {dev.area && <p className="text-sm uppercase tracking-widest text-[var(--site-accent)]">{dev.area}</p>}
            <h1 className="mt-3 font-script text-6xl leading-none sm:text-7xl">{dev.public_name}</h1>
            {c.tagline && <p className="mt-5 text-xl">{c.tagline}</p>}
            <a href="#register" className="mt-8 inline-block rounded-full bg-[var(--site-accent)] px-7 py-4 text-lg font-semibold text-black">
              {copy.site.registerCta}
            </a>
          </div>
        </section>

        <main className="mx-auto flex w-full max-w-3xl flex-col gap-16 px-5 py-12">
          {(c.intro?.length || c.location) && (
            <section className="flex flex-col gap-4 text-lg">
              {c.intro?.map((p) => <p key={p}>{p}</p>)}
              {c.location?.title && <h2 className="mt-4 font-script text-4xl">{c.location.title}</h2>}
              {c.location?.text && <p>{c.location.text}</p>}
            </section>
          )}

          {c.highlights && c.highlights.length > 0 && (
            <section>
              <h2 className="font-script text-4xl">{copy.site.highlightsTitle}</h2>
              <ul className="mt-5 flex flex-col gap-3 text-lg">
                {c.highlights.map((h) => (
                  <li key={h} className="flex gap-3">
                    <span aria-hidden className="mt-2 inline-block h-3 w-3 shrink-0 rounded-full bg-[var(--site-accent)] ring-2 ring-black" />
                    {h}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section id="stands">
            <h2 className="font-script text-4xl">{copy.site.standsTitle}</h2>
            <p className="mt-2">{copy.site.standsIntro}</p>
            <StandPlan stands={stands} statuses={dev.visible_stand_statuses} />
          </section>

          {houseOptions.length > 0 && (
            <section id="designs">
              <h2 className="font-script text-4xl">{copy.site.houseOptionsTitle}</h2>
              <p className="mt-2">{copy.site.houseOptionsIntro}</p>
              <ul className="mt-6 grid gap-4 sm:grid-cols-3">
                {houseOptions.map((h) => (
                  <HouseOptionCard key={h.id} option={h} />
                ))}
              </ul>
            </section>
          )}

          {c.journey && c.journey.length > 0 && (
            <section>
              <h2 className="font-script text-4xl">{copy.site.journeyTitle}</h2>
              <ol className="mt-6 flex flex-col gap-6">
                {c.journey.map((step, i) => (
                  <li key={step.title} className="flex gap-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black text-lg font-bold text-[var(--site-accent)]">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="text-lg font-semibold">{step.title}</h3>
                      <p className="mt-1">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {c.fine_print && c.fine_print.length > 0 && (
            <section className="rounded-2xl border-2 border-black p-5">
              <h2 className="text-lg font-semibold">{copy.site.finePrintTitle}</h2>
              <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
                {c.fine_print.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </section>
          )}

          <section id="register" className="scroll-mt-20">
            <h2 className="font-script text-4xl">{copy.form.title}</h2>
            <p className="mt-2 mb-6">{copy.form.intro}</p>
            <RegistrationForm
              action={registerInterest.bind(null, site)}
              stands={stands}
              houseOptions={houseOptions}
              organisationName={dev.organisation.name}
              privacyHref={privacyHref}
            />
          </section>
        </main>

        <footer className="mt-auto bg-black px-5 py-10 text-white">
          <div className="mx-auto flex max-w-3xl flex-col gap-2 text-sm">
            <p className="text-white/60">{copy.site.marketedBy}</p>
            <p className="text-lg font-semibold">{dev.organisation.name}</p>
            {dev.organisation.brokerage && <p>{dev.organisation.brokerage}</p>}
            {dev.organisation.phone && (
              <a href={`tel:${dev.organisation.phone.replace(/\s/g, "")}`} className="underline underline-offset-4">
                {formatPhone(dev.organisation.phone)}
              </a>
            )}
            {dev.organisation.website && (
              <a href={`https://${dev.organisation.website.replace(/^https?:\/\//, "")}`} className="underline underline-offset-4">
                {dev.organisation.website}
              </a>
            )}
            {dev.organisation.legal_lines.map((line) => (
              <p key={line} className="text-xs text-white/60">
                {line}
              </p>
            ))}
            <a href={privacyHref} className="mt-4 underline underline-offset-4">
              {copy.site.privacyNotice}
            </a>
          </div>
        </footer>
      </div>
    </EnquiryProvider>
  );
}

function HouseOptionCard({ option: h }: { option: PublicHouseOption }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border-2 border-black">
      {h.images[0] && (
        <div className="relative aspect-[4/3] w-full bg-neutral-100">
          <Image src={h.images[0]} alt={h.name} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
      <h3 className="font-script text-3xl">{h.name}</h3>
      <dl className="mt-3 flex flex-col gap-1">
        <div className="flex justify-between gap-2">
          <dt>{copy.site.bedrooms}</dt>
          <dd className="font-semibold">{h.bedrooms ?? copy.site.toBeConfirmed}</dd>
        </div>
        {h.bathrooms !== null && (
          <div className="flex justify-between gap-2">
            <dt>{copy.site.bathrooms}</dt>
            <dd className="font-semibold">{h.bathrooms}</dd>
          </div>
        )}
        {h.garage && <p className="font-semibold">{copy.site.garage[h.garage]}</p>}
        {h.size_m2 !== null && (
          <p>
            <span className="font-semibold">{formatArea(h.size_m2)}</span>
            {h.size_includes_garage && ` ${copy.site.sizeIncludesGarage}`}
          </p>
        )}
      </dl>
      {h.description && <p className="mt-3 text-sm">{h.description}</p>}
      <div className="mt-auto pt-4">
        {h.package_price_from !== null ? (
          <p>
            <span className="block text-xs uppercase tracking-wide">{copy.site.packageFrom}</span>
            <span className="text-xl font-bold">{formatRand(h.package_price_from)}</span>
          </p>
        ) : (
          <p className="text-lg font-bold">{h.price !== null ? formatRand(h.price) : copy.site.priceOnRequest}</p>
        )}
      </div>
      </div>
    </li>
  );
}
