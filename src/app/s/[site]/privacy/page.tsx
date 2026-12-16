import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { copy } from "@/copy/en";
import { formatPhone } from "@/lib/format";
import { getSite } from "@/lib/site/data";

export const metadata: Metadata = {
  title: copy.privacy.title,
  robots: { index: false, follow: false },
};

export default function PrivacyPage({ params }: PageProps<"/s/[site]/privacy">) {
  return (
    <Suspense>
      <Privacy params={params} />
    </Suspense>
  );
}

async function Privacy({ params }: { params: PageProps<"/s/[site]/privacy">["params"] }) {
  const site = decodeURIComponent((await params).site);
  const data = await getSite(site);
  if (!data) notFound();
  const org = data.site.organisation;
  const sections = copy.privacy.sections({
    name: org.name,
    brokerage: org.brokerage,
    email: org.contact_email,
    phone: org.phone ? formatPhone(org.phone) : null,
  });

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-12">
      <a href={site.includes(".") ? "/" : `/s/${site}`} className="text-sm underline underline-offset-4">
        {copy.privacy.back}
      </a>
      <h1 className="mt-6 font-script text-5xl">{copy.privacy.title}</h1>
      <p className="mt-2 text-sm text-muted">
        {org.name} · {copy.privacy.updated}
      </p>
      {sections.map((section) => (
        <section key={section.heading} className="mt-8">
          <h2 className="text-xl font-semibold">{section.heading}</h2>
          {section.body.filter(Boolean).map((p) => (
            <p key={p} className="mt-3">
              {p}
            </p>
          ))}
        </section>
      ))}
    </main>
  );
}
