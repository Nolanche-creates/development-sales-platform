# Project brief: Development Sales Platform

> Working name. Replace "[Platform name]" throughout once a name is chosen.

## 1. What we are building

A sales system for **property developments** (plot-and-plan estates, stands, new homes). Estate agents use it to capture buyers, follow up and reserve or sell stands. Each development also gets a public website with a live stand plan.

- **First client:** Johan Nolan, eXp Realty South Africa (eXp ICON agent), St Helena Bay / West Coast.
- **First development:** Kapteinskloof (marketed as **St Helena Views**). The developer/seller is **West Coast Miracles (Pty) Ltd**.
- **Later:** other eXp agents who join under Johan each get their own account and developments. The system must be **multi-tenant from day one**, but we only build and polish Johan's account until the investor demo.
- **Goal of the first release:** a working, polished system for Johan that can be launched and demoed to investors.

The product owner is Michelle Nolan, who is not a developer. Explain decisions in plain language, keep the setup simple, and prefer managed services over self-hosted ones.

## 2. How to work on this project

- Work **one phase at a time** (section 9). At the end of each phase, stop, summarise what was built and how to test it, and wait for approval.
- Ask before adding a paid service, a new dependency that isn't small and standard, or anything that changes the data model in a way that is hard to undo.
- Keep a short `docs/DECISIONS.md` log: date, decision and the reason.
- Keep `.env.example` up to date. Never commit secrets.
- Write seed data for a **fake practice estate called "Riverstone"** with fake buyers, so features can be tried and demoed without touching real buyers.
- Use South African formats: Rand as `R1 250 000`, dates as `16 Dec 2026`, phone numbers as `+27` / `0xx xxx xxxx`, time zone `Africa/Johannesburg`.
- The UI is in English. Keep all copy in one place so an Afrikaans version can be added later.

## 3. Tech stack

| Part | Choice | Why |
|---|---|---|
| App + public sites | **Next.js** (App Router, TypeScript) | One codebase for the agent app and the development websites |
| Database, logins, file storage | **Supabase** (Postgres + Auth + Storage) | Row-level security keeps each agent's data separate |
| Styling | Tailwind CSS | Fast, consistent |
| Hosting | **Netlify** | Already in use for johannolan.co.za subdomains |
| Email | **Resend** (or Postmark) | Welcome emails and notifications |
| Later: ad leads | Meta Lead Ads webhook | Phase 5 |
| Later: WhatsApp | WhatsApp Business Cloud API (Meta) | Phase 6, needs Meta approval first |

Mobile first: agents and buyers will mostly use phones.

## 4. Users and roles

- **Platform admin** (Michelle): sees and manages every organisation, development and user.
- **Organisation owner** (an agent, e.g. Johan): manages their own developments, team, buyers and settings.
- **Team member**: works the buyers in the developments they are assigned to.
- **Buyer** (public, no login): views the development website and registers interest.

An **organisation** is one agent's business. Every row of business data belongs to exactly one organisation, and row-level security must make it impossible to read another organisation's data.

## 5. Data model (starting point; refine with me)

- **organisations**: name, brand settings, contact email, reply-to email, phone
- **users / memberships**: user ↔ organisation, role
- **developments**: organisation, name, public name (e.g. "St Helena Views"), developer name, area, slug/subdomain, brand theme, status (draft / live / closed), public-site settings
- **house_options**: development, name (Option A/B/C), bedrooms, bathrooms, garage, size m², description, price, images
- **stands**: development, erf number, phase, size m², price (plot only), status, `internal_flag` (see rules), position on the stand plan (shape/coordinates), notes
- **price_lists**: development, uploaded file, date, imported_by. Importing a new price list updates stand prices and statuses and logs what changed.
- **buyers**: organisation, name, phone, email, source (website / Facebook / WhatsApp / referral / manual), assigned agent, stage, bond status, consent records, created date
- **buyer_interests**: buyer ↔ stand and/or house option
- **activities**: buyer, type (call, email, WhatsApp, note, site visit, status change, system), summary, by whom, when
- **tasks / follow-ups**: buyer, due date, assigned to, done
- **reservations**: stand, buyer, start date, expiry (start + 14 days), outcome (active / converted to sale / expired / cancelled), reason
- **bond_referrals**: buyer, partner (Hello Bond), date referred, status, pre-approved amount, expiry date, notes

**Buyer stages:** New → Contacted → Interested → Site visit → Reserved → Sale (OTP signed) → Lost.

**Stand statuses:** Available → Reserved → Under offer → Sold, plus Withdrawn.

## 6. Features for the first release

### 6.1 Development website (public)
- Hero section, the development's story, location and amenities. **No full street addresses** for stands: erf number, size and price only.
- **Interactive stand plan** that reads live from the database. Tap a stand to see its erf number, size, price and status.
- Which statuses the public sees is a **per-development setting**. Default: show only Available stands.
- House options (A/B/C) with specs and images.
- **Registration form:** name, phone, email, stands or options of interest, and a message.
  - **Hello Bond tickbox**, **unticked by default**: "Yes, I'd like a free, no-obligation bond pre-approval from Hello Bond. I agree that my name, phone number and email may be shared with Hello Bond for this purpose."
  - Separate POPIA consent text and a link to a privacy notice.
- Not indexed by search engines until launch (`noindex` setting per development).
- Fast on mobile data and good on phones first.

### 6.2 Lead intake and welcome email
- A form submission creates a buyer, links their interests, logs an activity and assigns the buyer to the organisation owner by default.
- The buyer gets an automatic **welcome email in Johan's voice**. Reply-to is Johan's email, so replies land in his inbox.
- The organisation owner gets a "new lead" notification.
- Duplicate check on phone and email: link to the existing buyer instead of creating a second one.

### 6.3 Hello Bond referral (tickbox only for now)
- If the tickbox is ticked: create a `bond_referral` with status **Referred**, email the buyer's name, phone, email and development to the Hello Bond contact (address set in organisation settings), and log the activity.
- Agents update the bond status by hand: Not requested / Referred / Pre-approved (amount + expiry date) / Not proceeding.
- **Never collect or store** payslips, bank statements, ID copies or credit information. Hello Bond handles all of that.
- Show bond status as a badge on the buyer card and in lists.

### 6.4 Agent app
- **Today screen** (the home page): a short, prioritised call list made up of:
  1. New leads not yet contacted
  2. Follow-ups due today or overdue
  3. Reservations expiring within 3 days
  4. Pre-approved buyers not contacted in 7 days
- **Search** by buyer name, phone number or erf number.
- **Buyer page**: details, interests, bond status and a timeline of every activity. Quick actions: log a call, add a note, set a follow-up, open WhatsApp (`wa.me` link), email.
- **Stands view**: the stand plan with every status visible, plus a list/table view.
- **Reserve a stand for a buyer**: starts a **14-day clock**. Daily reminders as expiry nears. On expiry the stand goes back to Available automatically and the buyer gets a follow-up task. A reservation can be converted to Under offer / Sold or cancelled with a reason.
- **Price list import**: upload CSV/XLSX, preview the changes, confirm.

### 6.5 Admin / owner dashboard
- Leads per development and per source, per week.
- Conversion funnel by stage.
- Reservations: active, converted, expired.
- Bond referrals: referred, pre-approved.
- These are the numbers for the investor demo. Keep them clean and simple.

## 7. Business rules for Kapteinskloof / St Helena Views

- Stand prices on the price list are **for the plot only**. House options are priced separately.
- House options:
  - **Option A**: 125 m² **including** the garage, 1 bathroom. Bedrooms TBC.
  - **Option B**: 2 bedrooms, 2 bathrooms (main en-suite), single garage.
  - **Option C**: 3 bedrooms, 2 bathrooms, double garage, 160 m².
- Buyer journey (show this on the website as simple steps):
  1. Reserve and sign.
  2. Bond approval within about 2 weeks of signing.
  3. The plot registers to the buyer (2 to 3 months, including municipal plan and HOA approval).
  4. Construction starts. The build is completed within 12 months of starting. With a bond, construction can't be delayed once plans are approved. Only interim interest is paid on bond draws during construction.
- Sea views **cannot be guaranteed** (some higher plots may have one). Open land across from the upper plots will get homes (up to double storey), with a 10 to 15 m greenbelt in between. Fibre can be laid from the kerb into the home.
- Some stands carry an **internal "critical list" flag**. Show it to agents in a standout colour. **Never** show the flag or its reason on any public page, export or buyer email.

## 8. Branding rules (Johan Nolan)

- Look: **black and white** with a **script/cursive heading font** and a **very bright yellow** accent to grab attention.
- **No pink**, anywhere.
- **No people in imagery**, especially older people.
- Never use the word **"porch"**. It's not used in South Africa.
- Renders and images: white-plaster boundary walls, white aluminium windows, interiors that look neither too upmarket nor cheap.
- Each development has its own theme stored in the database, so other agents can use their own branding later.
- Johan is with **eXp Realty**: show eXp branding where required, and keep it separate from the developer's name.

## 9. Build phases

**Phase 1: Foundation**
Next.js + Supabase project, logins, organisations and roles, row-level security, the data model, the Riverstone seed data, and Kapteinskloof stands loaded from a price list file. Include a test that proves one organisation can't read another's data.

**Phase 2: Development website**
Public site for Kapteinskloof with the live stand plan, house options, registration form, Hello Bond tickbox, POPIA consent, welcome email and new-lead notification.

**Phase 3: Agent app**
Today screen, search, buyer page and timeline, follow-ups, stands view, reservations with the 14-day clock, and bond status updates.

**Phase 4: Dashboard and demo polish**
Owner and admin dashboards, price list import with change preview, and a demo walkthrough on Riverstone.
→ **Investor demo is ready here.**

**Phase 5: Facebook/Instagram Lead Ads**
Webhook intake that tags the source and campaign.

**Phase 6: WhatsApp Business Cloud API**
Inbound messages create or update buyers. Outbound uses approved templates.

**Phase 7: Onboarding for multiple agents**
Platform admin can create an organisation, invite an agent, set up a development with its branding and import a price list, all without code.

## 10. Legal and privacy (POPIA)

- Record consent (what was agreed, wording version, timestamp) for each buyer.
- A privacy notice page per organisation: who the responsible party is, what is collected and why, and who it is shared with (Hello Bond only when the box is ticked).
- Buyers can ask to be deleted. Admins need a "delete buyer data" action that keeps an anonymised audit entry.
- Store only what is needed. No financial documents.

## 11. Still to decide (ask me when it matters)

- Platform name and domain. Kapteinskloof subdomain (e.g. `sthelenaviews.johannolan.co.za` already exists).
- Hello Bond contact email for referrals.
- Johan's reply-to email and the welcome email wording.
- Option A bedroom count and the house option prices.
- Which stand statuses the public Kapteinskloof site should show.

---

## Notes for developers

- Next.js version rules: see [AGENTS.md](AGENTS.md).
- Setup and commands: see [README.md](README.md). Decisions log: [docs/DECISIONS.md](docs/DECISIONS.md).
- Every new table in `public` must have row-level security; `tests/db/tenant-isolation.test.ts` fails if one doesn't.
