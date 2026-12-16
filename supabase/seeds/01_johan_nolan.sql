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
    "signature_name": "Johan Nolan",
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

-- Website content for St Helena Views. Only facts from the brief; Michelle to
-- review and extend (story, amenities). Set once: later edits are kept.
update public.developments
set public_settings = public_settings || jsonb_build_object('content', $json${
  "tagline": "Plot-and-plan living on the West Coast",
  "intro": [
    "St Helena Views is a plot-and-plan development in St Helena Bay on the West Coast.",
    "Choose your stand, choose one of three house designs, and we'll guide you from reservation to the day you get your keys."
  ],
  "location": {
    "title": "St Helena Bay, West Coast",
    "text": "A relaxed West Coast town on the bay. Some of the higher stands may have a sea view, but sea views can't be guaranteed."
  },
  "highlights": [
    "Plot-and-plan: your stand and your home, built for you",
    "Three house designs to choose from",
    "Your home is completed within 12 months of building starting",
    "Fibre can be laid from the kerb into your home",
    "A 10 to 15 m greenbelt between the upper stands and the land across from them"
  ],
  "journey": [
    {"title": "Reserve and sign", "text": "Choose your stand and house design, reserve, and sign."},
    {"title": "Bond approval", "text": "Bond approval usually comes within about 2 weeks of signing."},
    {"title": "Your stand registers to you", "text": "Transfer takes 2 to 3 months, including the municipal plan and HOA approval."},
    {"title": "Building starts", "text": "Your home is completed within 12 months of building starting. With a bond, construction can't be delayed once plans are approved, and you only pay interim interest on the bond draws while it's built."}
  ],
  "fine_print": [
    "Stand prices are for the plot only. House designs are priced separately.",
    "Sea views cannot be guaranteed. The open land across from the upper stands will be developed with homes of up to two storeys, with a 10 to 15 m greenbelt in between."
  ]
}$json$::jsonb)
where id = '20000000-0000-4000-8000-000000000001'
  and not (public_settings ? 'content');
