# Decisions

A short log of choices made while building, and why. Newest at the bottom.

| Date | Decision | Reason |
|---|---|---|
| 16 Dec 2026 | Next.js 16 (App Router, TypeScript) with Tailwind CSS 4, Supabase for database and logins, Netlify for hosting. | As set out in the brief. Latest stable versions at the time of building. |
| 16 Dec 2026 | Every business table carries `organisation_id`, and links between tables pair the parent's id with its `organisation_id`. | Row-level security can then check one column on every table, and the database itself refuses a row that points at another organisation's buyer, stand or development. |
| 16 Dec 2026 | Lists of values (stages, statuses, sources, roles) are text columns with a CHECK rule, not Postgres "enum" types. | Much easier to add, rename or remove a value later. |
| 16 Dec 2026 | Money is stored in Rand with cents (`numeric(12,2)`). Prices may be empty, meaning "to be confirmed". | Exact amounts with no rounding errors; house option prices aren't known yet. |
| 16 Dec 2026 | Anonymous visitors have no direct access to any table. | The public website (Phase 2) will read stands through a narrow public view that leaves out internal flags, addresses and anything else private. This makes it impossible to leak the "critical list" flag by mistake. |
| 16 Dec 2026 | Team members see the developments they are assigned to (new `development_assignments` table), and the buyers in those developments or assigned to them. Owners see everything in their organisation. | Matches "works the buyers in the developments they are assigned to". Buyers have a `development_id` for the development they first enquired about. |
| 16 Dec 2026 | Bond status lives only on `bond_referrals` (no copy on the buyer). A buyer without a referral is "Not requested". | One source of truth, so the badge can never disagree with the referral. |
| 16 Dec 2026 | Consent records can be added but never edited; only a platform admin can delete them. | They are POPIA evidence. |
| 16 Dec 2026 | Public sign-up is switched off. People get logins by invitation. | Only agents and their teams use the app; buyers never log in. |
| 16 Dec 2026 | Owners can change their organisation's details but not its web address (slug) or demo flag; nobody can make themselves a platform admin. | Enforced in the database with column permissions, not just hidden in the app. |
| 16 Dec 2026 | Riverstone lives in its own fake organisation, "Riverstone Demo Realty", not in Johan's. | Demos and investor walkthroughs never show Johan's real buyers. It also gives the separation tests a second organisation. |
| 16 Dec 2026 | Stands also store the developer's own reference (`developer_ref`) and the street address (`street_address`). | Both are on the developer's price list and help agents. Addresses are agents-only: the public site will show erf, size and price only. |
| 16 Dec 2026 | The 11 Dec 2026 price list (.xls) was converted once to CSV (`data/price-lists/`). The importer reads CSV for now. | Reading old .xls files needs an extra library; we'll pick one in Phase 4 when building upload in the app. |
| 16 Dec 2026 | Importing a price list never wipes data because a cell is empty, never touches the critical-list flag, plan positions or notes, and leaves stands that are missing from the list alone (and reports them). | Price lists are messy; a missing cell or row shouldn't silently delete information. |
| 16 Dec 2026 | Database tests run on plain PostgreSQL with a small stand-in for Supabase's login system (`tests/db/supabase-shim.sql`), in GitHub Actions on every pull request. | They don't need a Supabase account or Docker, so they always run. The stand-in copies Supabase's security behaviour (roles, default permissions, `auth.uid()`). |
| 16 Dec 2026 | The developer/seller name is internal only (agents see it; the public site, exports and buyer emails don't). St Helena Views lists both West Coast Miracles (Pty) Ltd and Britannia Beach Estate (Pty) Ltd. | Michelle's instruction: both companies are involved, and this is not for the public. |
