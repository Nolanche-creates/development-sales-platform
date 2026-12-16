-- Johan Nolan's organisation and the Kapteinskloof (St Helena Views) development.
--
-- This is REAL reference data (no buyers). The stands themselves are loaded
-- from the developer's price list with `npm run import:price-list`.
--
-- Safe to run more than once.

insert into public.organisations (id, name, slug, brand_settings, is_demo)
values (
  '10000000-0000-4000-8000-000000000001',
  'Johan Nolan | eXp Realty',
  'johan-nolan',
  '{
    "brokerage": "eXp Realty South Africa",
    "colours": {"background": "#ffffff", "text": "#000000", "accent": "#ffe600"},
    "heading_font": "script"
  }'::jsonb,
  false
)
on conflict (id) do nothing;

insert into public.developments (
  id, organisation_id, name, public_name, developer_name, area, slug, subdomain, theme, status
)
values (
  '20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'Kapteinskloof',
  'St Helena Views',
  -- Internal only: never shown on the public site, exports or buyer emails.
  'West Coast Miracles (Pty) Ltd / Britannia Beach Estate (Pty) Ltd',
  'St Helena Bay, West Coast',
  'st-helena-views',
  'sthelenaviews.johannolan.co.za',
  '{"colours": {"background": "#ffffff", "text": "#000000", "accent": "#ffe600"}, "heading_font": "script"}'::jsonb,
  'draft'
)
on conflict (id) do nothing;

-- House options from the brief. Prices and Option A's bedrooms are still to be
-- confirmed, so they are left empty (shown as "to be confirmed").
insert into public.house_options (
  organisation_id, development_id, name, bedrooms, bathrooms, garage,
  size_m2, size_includes_garage, description, sort_order
)
values
  ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
   'Option A', null, 1, null, 125, true,
   '125 m² including the garage, 1 bathroom.', 1),
  ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
   'Option B', 2, 2, 'single', null, null,
   '2 bedrooms, 2 bathrooms (main en-suite), single garage.', 2),
  ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
   'Option C', 3, 2, 'double', 160, null,
   '3 bedrooms, 2 bathrooms, double garage, 160 m².', 3)
on conflict (development_id, name) do nothing;
