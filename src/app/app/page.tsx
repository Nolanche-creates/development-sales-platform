import { Suspense } from "react";
import { copy } from "@/copy/en";
import { getOverview } from "@/lib/data/overview";
import { STAND_STATUSES } from "@/lib/domain";

export default function AppHome() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 py-8">
      <header className="flex items-baseline justify-between gap-4 border-b-4 border-accent pb-4">
        <h1 className="font-script text-4xl">{copy.platformName}</h1>
        <form action="/auth/signout" method="post">
          <button className="text-sm font-medium underline underline-offset-4">{copy.app.signOut}</button>
        </form>
      </header>
      <Suspense fallback={<p className="mt-8 text-muted">{copy.app.loading}</p>}>
        <Overview />
      </Suspense>
    </main>
  );
}

async function Overview() {
  const { user, organisations } = await getOverview();

  return (
    <div className="mt-6 flex flex-col gap-8">
      <p className="text-sm text-muted">
        {copy.app.signedInAs} <span className="font-medium text-foreground">{user.name ?? user.email}</span>
        {user.isPlatformAdmin && (
          <span className="ml-2 rounded bg-foreground px-2 py-0.5 text-xs font-semibold text-accent">
            {copy.app.platformAdmin}
          </span>
        )}
      </p>

      <section>
        <h2 className="text-lg font-semibold">{copy.app.yourOrganisations}</h2>
        {organisations.length === 0 && <p className="mt-3 text-muted">{copy.app.noOrganisations}</p>}
        <ul className="mt-4 flex flex-col gap-6">
          {organisations.map((org) => (
            <li key={org.id} className="rounded-2xl border border-line p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-semibold">{org.name}</h3>
                {org.role && (
                  <span className="rounded-full border border-foreground px-2 py-0.5 text-xs">{copy.roles[org.role]}</span>
                )}
                {org.isDemo && (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold">{copy.app.demo}</span>
                )}
              </div>
              <p className="mt-1 text-sm text-muted">
                {org.buyerCount} {copy.app.buyers}
              </p>

              <h4 className="mt-4 text-sm font-semibold uppercase tracking-wide text-muted">{copy.app.developments}</h4>
              {org.developments.length === 0 && <p className="mt-2 text-sm text-muted">{copy.app.noDevelopments}</p>}
              <ul className="mt-2 flex flex-col gap-3">
                {org.developments.map((dev) => (
                  <li key={dev.id} className="rounded-xl bg-foreground/[0.03] p-4">
                    <p className="font-semibold">
                      {dev.publicName}
                      {dev.name !== dev.publicName && <span className="font-normal text-muted"> ({dev.name})</span>}
                    </p>
                    {dev.area && <p className="text-sm text-muted">{dev.area}</p>}
                    <p className="mt-2 text-sm">
                      {dev.standCount} {copy.app.stands}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-2 text-xs">
                      {STAND_STATUSES.filter((s) => dev.standsByStatus[s]).map((s) => (
                        <li key={s} className="rounded-full border border-line px-2 py-1">
                          {copy.standStatus[s]}: {dev.standsByStatus[s]}
                        </li>
                      ))}
                      {dev.criticalCount > 0 && (
                        <li className="rounded-full bg-critical px-2 py-1 font-semibold text-white">
                          {dev.criticalCount} {copy.app.criticalList}
                        </li>
                      )}
                    </ul>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
