-- Johan Nolan's organisation and the Kapteinskloof (St Helena Views) development.
--
-- This is REAL reference data (no buyers). The stands themselves are loaded
-- from the developer's price list with `npm run import:price-list`.
--
-- Safe to run more than once.

insert into public.organisations (
  id, name, slug, contact_email, reply_to_email, phone, hello_bond_email, brand_settings, is_demo
)
values (
  '10000000-0000-4000-8000-000000000001',
  'Johan Nolan | eXp Realty',
  'johan-nolan',
  -- New-lead notifications go here, and buyers' replies to the welcome email land here.
  'johan.nolan@expsouthafrica.co.za',
  'johan.nolan@expsouthafrica.co.za',
  '+27 79 457 7401',
  -- Hello Bond referrals (only when the buyer ticks the box).
  'info@hellobond.co.za',
  '{
    "brokerage": "eXp Realty South Africa",
    "signature_name": "Johan Nolan",
    "website": "www.johannolan.co.za",
    "legal_lines": [
      "Johan Nolan · Full Status Property Practitioner · Registered with the PPRA · FFC N° 0615441",
      "eXp Realty South Africa (Pty) Ltd · Registered with the PPRA · Company Reg. 2020/480535/07 · Company FFC 202401016400246"
    ],
    "colours": {"background": "#ffffff", "text": "#000000", "accent": "#ffe600"},
    "heading_font": "script"
  }'::jsonb,
  false
)
on conflict (id) do nothing;

-- Fill in the email addresses on a database that was set up before they were known.
update public.organisations
set contact_email = coalesce(contact_email, 'johan.nolan@expsouthafrica.co.za'),
    reply_to_email = coalesce(reply_to_email, 'johan.nolan@expsouthafrica.co.za'),
    hello_bond_email = coalesce(hello_bond_email, 'info@hellobond.co.za')
where id = '10000000-0000-4000-8000-000000000001';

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

-- House options, from Johan's Option A, B and C brochures (Dec 2026).
-- package_price_from is the all-inclusive plot-and-plan price "from".
insert into public.house_options (
  organisation_id, development_id, name, bedrooms, bathrooms, garage,
  size_m2, size_includes_garage, description, package_price_from, images, sort_order
)
values
  ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
   'Option A', 2, 1, 'single', 125, true,
   'Easy coastal living. A compact, easy-care home with an open-plan kitchen and lounge, and an indoor braai that opens onto the patio. Ideal as a permanent home, a holiday base or a lock-up-and-go.',
   1885000, array['/developments/st-helena-views/option-a-braai-patio.jpg', '/developments/st-helena-views/option-a-kitchen-lounge.jpg'], 1),
  ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
   'Option B', 2, 2, 'single', 135, null,
   'A little extra comfort. Two bedrooms with a private en-suite for the main bedroom, an open-plan lounge, dining area and island kitchen opening onto the garden, and an indoor braai.',
   1945000, array['/developments/st-helena-views/hero-option-b-exterior.jpg', '/developments/st-helena-views/option-b-living.jpg'], 2),
  ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
   'Option C', 3, 2, 'double', 160, null,
   'Space to settle in. Three bedrooms including a main en-suite, a double garage, and an open-plan lounge, dining area and island kitchen flowing out to a covered stoep with a built-in braai.',
   2158000, array['/developments/st-helena-views/option-c-exterior.jpg', '/developments/st-helena-views/option-c-stoep-braai.jpg'], 3)
on conflict (development_id, name) do nothing;

-- Website content for St Helena Views. Only facts from the brief; Michelle to
-- review and extend (story, amenities). Set once: later edits are kept.
update public.developments
set public_settings = public_settings || jsonb_build_object('content', $json${
  "tagline": "Plot-and-plan living on the West Coast",
  "hero_image": "/developments/st-helena-views/hero-option-b-exterior.jpg",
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
    "Three house designs, from a 2-bedroom home to a 3-bedroom home with a double garage",
    "Standard features include aluminium windows, Caesarstone kitchen tops, built-in cupboards, a solar geyser and LED lighting",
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
    "Stand prices are for the plot only. House designs are sold as plot-and-plan packages, priced from the amounts shown.",
    "Images are illustrative. Furniture, appliances, décor and upgrades shown are not necessarily included. Prices, plans and availability are subject to change. E&OE.",
    "Sea views cannot be guaranteed. The open land across from the upper stands will be developed with homes of up to two storeys, with a 10 to 15 m greenbelt in between."
  ]
}$json$::jsonb)
where id = '20000000-0000-4000-8000-000000000001'
  and not (public_settings ? 'content');
