# Development Sales Platform

Sales system for property developments: agents capture buyers, follow up, and
reserve or sell stands; each development gets a public website with a live
stand plan. First client: Johan Nolan (eXp Realty), first development
St Helena Views (Kapteinskloof).

The full brief is in [CLAUDE.md](CLAUDE.md). Choices made along the way are in
[docs/DECISIONS.md](docs/DECISIONS.md).

## What's here (Phase 1: Foundation)

| Part | Where |
|---|---|
| Database tables and security rules | `supabase/migrations/` |
| Seed data: Johan's organisation and St Helena Views | `supabase/seeds/01_johan_nolan.sql` |
| Seed data: the fake Riverstone estate, with 48 stands and 24 fake buyers | `supabase/seeds/02_riverstone_demo.sql` |
| Test logins (local only) | `supabase/seeds/03_local_logins.sql` |
| St Helena Views price list, 11 Dec 2026 (275 stands) | `data/price-lists/` |
| Price list importer | `scripts/import-price-list.ts`, `src/lib/price-list/` |
| St Helena Views stand boundaries (site plan) and importer | `data/site-plans/`, `scripts/import-site-plan.ts` |
| Test: one organisation can't see or change another's data | `tests/db/tenant-isolation.test.ts` |
| Sign-in, and a signed-in overview page | `src/app/` |
| South African formats (R1 250 000, 16 Dec 2026, 082 123 4567) | `src/lib/format.ts` |
| All on-screen words (ready for Afrikaans later) | `src/copy/en.ts` |

## Phase 2: Development website

| Part | Where |
|---|---|
| The public site, e.g. `/s/st-helena-views` (or the development's own web address) | `src/app/s/[site]/` |
| Tappable stand plan, registration form | `src/components/site/` |
| Public data functions and registration (database) | `supabase/migrations/20261216000002_public_site.sql` |
| Welcome, new-lead and Hello Bond emails | `src/copy/emails.ts`, `src/lib/email/send.ts` |
| Privacy notice (`/privacy` on the development's address) | `src/app/s/[site]/privacy/` |
| Tests: the public site never shows private fields; registrations | `tests/db/public-site.test.ts`, `tests/unit/registration.test.ts` |

## Roles

- **Platform admin**: sees and manages everything.
- **Organisation owner** (e.g. Johan): everything in their own organisation.
- **Team member**: the developments they're assigned to, and their buyers.
- **Public visitor**: no direct access to any table.

## Running it on your computer

You need Node.js 22 and Docker (for a local Supabase).

```bash
npm install
cp .env.example .env.local
npx supabase start          # prints the local URL and publishable key: put them in .env.local
npx supabase db reset       # creates the tables and loads the seed data
npm run import:price-list -- data/price-lists/st-helena-views-2026-12-11.csv --development st-helena-views --date 2026-12-11
npm run import:site-plan -- data/site-plans/st-helena-views.json
npm run dev                 # open http://localhost:3000
```

Test logins (local only, password `Riverstone-demo-2026`):

| Email | Who |
|---|---|
| admin@platform.example.com | Platform admin: sees both organisations |
| johan@johan-nolan.example.com | Owner of Johan Nolan / eXp Realty: sees St Helena Views only |
| owner@riverstone.example.com | Owner of Riverstone Demo Realty: sees Riverstone only |
| agent@riverstone.example.com | Team member at Riverstone |

## Checks

```bash
npm test            # formats and price list reading
npm run test:db     # organisation separation (needs DATABASE_URL with the migrations applied)
npm run lint
npm run typecheck
```

The same checks run automatically on every pull request (GitHub Actions),
against a fresh database.

## Price lists

```bash
npm run import:price-list -- <file.csv> --development st-helena-views --date 2026-12-11 --dry-run
```

`--dry-run` shows what would change without changing anything. Drop it to
import. Every import is recorded with a list of what changed.

## Secrets

Never commit `.env.local` or any key. `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are safe in the browser.
`DATABASE_URL` contains a password and is only for scripts on your own computer.
