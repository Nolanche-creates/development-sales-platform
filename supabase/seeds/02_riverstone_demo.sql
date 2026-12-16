-- Riverstone: a FAKE practice estate for trying features and demos.
--
-- Everything in this file is made up: the organisation, the estate, the
-- stands and every buyer. Names, phone numbers and emails are fictional
-- (emails use the reserved example.com domain). Dates are relative to the day
-- the seed runs, so the Today screen always has something to show.
--
-- Safe to run more than once: it clears and recreates Riverstone's data.

delete from public.organisations where id = '10000000-0000-4000-8000-000000000002';

insert into public.organisations (
  id, name, slug, contact_email, reply_to_email, phone, hello_bond_email, brand_settings, is_demo
)
values (
  '10000000-0000-4000-8000-000000000002',
  'Riverstone Demo Realty',
  'riverstone-demo',
  'hello@riverstone.example.com',
  'sales@riverstone.example.com',
  '+27 21 000 0000',
  'referrals@hellobond.example.com',
  '{"colours": {"background": "#ffffff", "text": "#000000", "accent": "#ffe600"}, "heading_font": "script", "signature_name": "Rina Owner", "brokerage": "Riverstone Demo Realty (fictional)"}'::jsonb,
  true
);

insert into public.developments (
  id, organisation_id, name, public_name, developer_name, area, slug, theme, status, public_settings
)
values (
  '20000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000002',
  'Riverstone',
  'Riverstone Estate',
  'Riverstone Developments (Pty) Ltd (fictional)',
  'Riverstone, Western Cape (fictional)',
  'riverstone',
  '{"colours": {"background": "#ffffff", "text": "#000000", "accent": "#ffe600"}, "heading_font": "script"}'::jsonb,
  'live',
  $json${
    "visible_stand_statuses": ["available", "reserved"],
    "noindex": true,
    "content": {
      "tagline": "A practice estate for demos (fictional)",
      "intro": ["Riverstone Estate is a made-up development used to try out and demonstrate the platform. Nothing here is for sale."],
      "location": {"title": "Riverstone (fictional)", "text": "A fictional riverside town."},
      "highlights": ["48 stands in two phases", "Three house designs"],
      "journey": [
        {"title": "Reserve and sign", "text": "Choose a stand and reserve it for 14 days."},
        {"title": "Bond approval", "text": "Get your bond approved."},
        {"title": "Transfer", "text": "The stand registers to you."},
        {"title": "Build", "text": "Your home is built."}
      ],
      "fine_print": ["Demo data only."]
    }
  }$json$::jsonb
);

insert into public.house_options (
  organisation_id, development_id, name, bedrooms, bathrooms, garage,
  size_m2, size_includes_garage, description, price, sort_order
)
values
  ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002',
   'Option A', 2, 1, 'single', 110, true, 'Compact two-bedroom home.', 1150000, 1),
  ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002',
   'Option B', 2, 2, 'single', 135, false, 'Two bedrooms, main en-suite.', 1395000, 2),
  ('10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002',
   'Option C', 3, 2, 'double', 160, false, 'Three bedrooms, double garage.', 1695000, 3);

-- 48 stands in two phases, laid out as a simple grid on the stand plan.
-- Erf 101-124 are Phase 1, erf 201-224 are Phase 2.
insert into public.stands (
  organisation_id, development_id, erf_number, phase, size_m2, price, status,
  internal_flag, internal_flag_reason, plan_shape
)
select
  '10000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000002',
  (case when n <= 24 then 100 + n else 200 + n - 24 end)::text,
  case when n <= 24 then 'Phase 1' else 'Phase 2' end,
  420 + ((n * 37) % 260),
  (465000 + ((n * 53) % 40) * 10000)::numeric,
  case
    when n in (3, 7, 12, 18, 21) then 'sold'
    when n in (5, 14) then 'under_offer'
    when n in (2, 9, 16, 27) then 'reserved'
    when n = 44 then 'withdrawn'
    else 'available'
  end,
  n in (8, 30, 41),
  case n
    when 8 then 'Steep slope at the back: engineer''s report needed before sale.'
    when 30 then 'Servitude for a storm-water pipe along the side boundary.'
    when 41 then 'Neighbour dispute about the boundary wall; check with the developer.'
  end,
  jsonb_build_object(
    'type', 'rect',
    'x', ((n - 1) % 8) * 60,
    'y', ((n - 1) / 8) * 80,
    'width', 56,
    'height', 76
  )
from generate_series(1, 48) as n;

-- 24 fake buyers.
with people (n, full_name, phone, source, stage, created_days_ago, contacted_days_ago) as (
  values
    (1,  'Thandi Mokoena',      '+27 82 000 0101', 'website',  'new',        0, null),
    (2,  'Pieter van der Berg', '+27 83 000 0102', 'facebook', 'new',        1, null),
    (3,  'Ayesha Daniels',      '+27 72 000 0103', 'website',  'new',        2, null),
    (4,  'Sipho Ndlovu',        '+27 61 000 0104', 'whatsapp', 'contacted',  6, 2),
    (5,  'Marike Swanepoel',    '+27 82 000 0105', 'referral', 'contacted',  9, 4),
    (6,  'Lerato Khumalo',      '+27 79 000 0106', 'facebook', 'interested', 12, 3),
    (7,  'Johannes Botha',      '+27 84 000 0107', 'website',  'interested', 15, 9),
    (8,  'Fatima Isaacs',       '+27 73 000 0108', 'manual',   'interested', 20, 10),
    (9,  'Gert Coetzee',        '+27 82 000 0109', 'website',  'site_visit', 25, 1),
    (10, 'Nomsa Dlamini',       '+27 83 000 0110', 'facebook', 'site_visit', 28, 8),
    (11, 'Riaan Pretorius',     '+27 76 000 0111', 'referral', 'reserved',   35, 1),
    (12, 'Zanele Mthembu',      '+27 71 000 0112', 'website',  'reserved',   40, 2),
    (13, 'Charl du Toit',       '+27 82 000 0113', 'whatsapp', 'reserved',   45, 5),
    (14, 'Annelie Kruger',      '+27 84 000 0114', 'website',  'reserved',   30, 3),
    (15, 'Bongani Zulu',        '+27 60 000 0115', 'facebook', 'sale',       70, 12),
    (16, 'Elmarie Venter',      '+27 82 000 0116', 'referral', 'sale',       85, 20),
    (17, 'Kagiso Molefe',       '+27 83 000 0117', 'website',  'sale',       90, 15),
    (18, 'Hendrik Nel',         '+27 72 000 0118', 'manual',   'sale',       100, 30),
    (19, 'Precious Sithole',    '+27 74 000 0119', 'website',  'sale',       110, 25),
    (20, 'Wynand Smit',         '+27 82 000 0120', 'facebook', 'lost',       60, 40),
    (21, 'Naledi Mahlangu',     '+27 81 000 0121', 'website',  'lost',       50, 35),
    (22, 'Francois le Roux',    '+27 83 000 0122', 'website',  'contacted',  4, 3),
    (23, 'Yusuf Adams',         '+27 78 000 0123', 'whatsapp', 'interested', 18, 11),
    (24, 'Carla Fourie',        '+27 82 000 0124', 'facebook', 'new',        0, null)
)
insert into public.buyers (
  id, organisation_id, development_id, full_name, phone, email, source, stage,
  lost_reason, last_contacted_at, created_at
)
select
  ('30000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
  '10000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000002',
  full_name,
  phone,
  lower(replace(full_name, ' ', '.')) || '@example.com',
  source,
  stage,
  case when stage = 'lost' then 'Bought elsewhere' end,
  case when contacted_days_ago is not null then now() - make_interval(days => contacted_days_ago) end,
  now() - make_interval(days => created_days_ago)
from people;

-- Interests: each buyer is interested in one or two stands, and some in a house option.
insert into public.buyer_interests (organisation_id, buyer_id, stand_id, house_option_id)
select
  b.organisation_id,
  b.id,
  s.id,
  case when right(b.id::text, 2)::int % 3 = 0 then ho.id end
from public.buyers b
join public.stands s
  on s.development_id = b.development_id
 and s.erf_number = (100 + ((right(b.id::text, 2)::int * 5) % 24) + 1)::text
left join public.house_options ho
  on ho.development_id = b.development_id
 and ho.name = case right(b.id::text, 2)::int % 9 when 0 then 'Option C' when 3 then 'Option A' else 'Option B' end
where b.organisation_id = '10000000-0000-4000-8000-000000000002';

-- Reservations. Two expire within 3 days, one is converted, one expired.
insert into public.reservations (
  organisation_id, stand_id, buyer_id, starts_at, expires_at, outcome, outcome_reason, outcome_at
)
select
  '10000000-0000-4000-8000-000000000002',
  s.id,
  ('30000000-0000-4000-8000-' || lpad(r.buyer_n::text, 12, '0'))::uuid,
  now() - make_interval(days => r.started_days_ago),
  now() - make_interval(days => r.started_days_ago) + interval '14 days',
  r.outcome,
  r.reason,
  case when r.outcome <> 'active' then now() - make_interval(days => greatest(r.started_days_ago - 14, 0)) end
from (
  values
    ('102', 11, 12, 'active',    null),
    ('109', 12, 13, 'active',    null),
    ('116', 13, 5,  'active',    null),
    ('203', 14, 2,  'active',    null),
    ('103', 15, 60, 'converted', 'OTP signed'),
    ('112', 20, 40, 'expired',   'Buyer did not sign in time')
) as r (erf, buyer_n, started_days_ago, outcome, reason)
join public.stands s
  on s.development_id = '20000000-0000-4000-8000-000000000002' and s.erf_number = r.erf;

-- Bond referrals (Hello Bond).
insert into public.bond_referrals (
  organisation_id, buyer_id, status, referred_at, pre_approved_amount, pre_approval_expires_on, notes
)
select
  '10000000-0000-4000-8000-000000000002',
  ('30000000-0000-4000-8000-' || lpad(b.n::text, 12, '0'))::uuid,
  b.status,
  now() - make_interval(days => b.days_ago),
  b.amount,
  case when b.amount is not null then (now() + interval '80 days')::date end,
  b.notes
from (
  values
    (1,  'referred',       2,  null::numeric, null),
    (6,  'pre_approved',   10, 1850000,       'Pre-approved, ready to reserve.'),
    (7,  'pre_approved',   14, 2100000,       null),
    (9,  'referred',       20, null,          null),
    (11, 'pre_approved',   30, 1650000,       null),
    (12, 'pre_approved',   35, 1950000,       null),
    (15, 'pre_approved',   65, 2300000,       null),
    (20, 'not_proceeding', 55, null,          'Did not qualify for the amount needed.')
) as b (n, status, days_ago, amount, notes);

-- POPIA consent records for every buyer who came in through a form.
insert into public.consent_records (
  organisation_id, buyer_id, consent_type, granted, wording_version, wording_text, source, recorded_at
)
select
  b.organisation_id, b.id, 'popia_processing', true, 'demo-v1',
  'I agree that Riverstone Demo Realty may use my details to contact me about this development.',
  'website form', b.created_at
from public.buyers b
where b.organisation_id = '10000000-0000-4000-8000-000000000002'
  and b.source in ('website', 'facebook');

insert into public.consent_records (
  organisation_id, buyer_id, consent_type, granted, wording_version, wording_text, source, recorded_at
)
select
  r.organisation_id, r.buyer_id, 'hello_bond_sharing', true, 'demo-v1',
  'Yes, I''d like a free, no-obligation bond pre-approval from Hello Bond. I agree that my name, phone number and email may be shared with Hello Bond for this purpose.',
  'website form', r.referred_at
from public.bond_referrals r
where r.organisation_id = '10000000-0000-4000-8000-000000000002';

-- A short timeline for every buyer.
insert into public.activities (organisation_id, buyer_id, type, summary, occurred_at)
select b.organisation_id, b.id, 'system',
  'New lead from ' || case b.source
    when 'website' then 'the website'
    when 'facebook' then 'Facebook'
    when 'whatsapp' then 'WhatsApp'
    when 'referral' then 'a referral'
    else 'manual entry' end,
  b.created_at
from public.buyers b
where b.organisation_id = '10000000-0000-4000-8000-000000000002';

insert into public.activities (organisation_id, buyer_id, type, summary, occurred_at)
select b.organisation_id, b.id, 'call',
  'Called to introduce Riverstone and answer questions.', b.last_contacted_at
from public.buyers b
where b.organisation_id = '10000000-0000-4000-8000-000000000002'
  and b.last_contacted_at is not null;

insert into public.activities (organisation_id, buyer_id, type, summary, occurred_at)
select b.organisation_id, b.id, 'site_visit',
  'Site visit: walked Phase 1 and looked at the show house plans.',
  b.created_at + (b.last_contacted_at - b.created_at) / 2
from public.buyers b
where b.organisation_id = '10000000-0000-4000-8000-000000000002'
  and b.stage in ('site_visit', 'reserved', 'sale');

-- Follow-ups: some overdue, some due today, some later, some done.
insert into public.tasks (organisation_id, buyer_id, title, due_on, done_at)
select
  '10000000-0000-4000-8000-000000000002',
  ('30000000-0000-4000-8000-' || lpad(t.n::text, 12, '0'))::uuid,
  t.title,
  (now() at time zone 'Africa/Johannesburg')::date + t.due_in_days,
  case when t.done then now() - interval '1 day' end
from (
  values
    (4,  'Send Phase 1 price list',               -2, false),
    (5,  'Call back about Option B finishes',       0, false),
    (6,  'Book a site visit',                       0, false),
    (8,  'Follow up after Hello Bond referral',    -1, false),
    (10, 'Check if they are ready to reserve',      2, false),
    (22, 'Send the Riverstone brochure',            1, false),
    (23, 'Confirm house option choice',             5, false),
    (7,  'Send house option plans',                -5, true)
) as t (n, title, due_in_days, done);
