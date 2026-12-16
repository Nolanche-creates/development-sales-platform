-- Phase 2: the public development website
--
-- Anonymous visitors still have no access to any table. Instead, the public
-- website reads through the functions below, which return ONLY the columns a
-- buyer may see. They structurally leave out:
--   * the internal "critical list" flag and its reason
--   * street addresses and the developer's own stand reference
--   * the developer / seller company name
--   * notes, buyers and anything else internal
--
-- Registrations go through register_interest(), which only trusted server
-- code (the service role) may call.

-- House designs are often sold as an all-in plot-and-plan package, priced
-- "from" the cheapest stand. Kept separate from the house-only price.
alter table public.house_options
  add column package_price_from numeric(12, 2) check (package_price_from >= 0);

-- Which developments a public site may show: draft (for previewing, kept out
-- of search engines) and live. Closed developments disappear.
create or replace function private.site_development_id(site text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.id
  from public.developments d
  where (d.slug = lower(site) or d.subdomain = lower(site))
    and d.status in ('draft', 'live')
  limit 1;
$$;

-- The stand statuses a development shows to the public (default: available only).
create or replace function private.visible_stand_statuses(dev_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select array_agg(value)
     from public.developments d,
          jsonb_array_elements_text(d.public_settings -> 'visible_stand_statuses') as value
     where d.id = dev_id),
    array['available']
  );
$$;

-- Public details of a development, by slug ("st-helena-views") or web address
-- ("sthelenaviews.johannolan.co.za").
create or replace function public.site_development(site text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'id', d.id,
    'slug', d.slug,
    'public_name', d.public_name,
    'area', d.area,
    'status', d.status,
    'theme', d.theme,
    'content', coalesce(d.public_settings -> 'content', '{}'::jsonb),
    'noindex', d.status <> 'live' or coalesce((d.public_settings ->> 'noindex')::boolean, true),
    'visible_stand_statuses', to_json(private.visible_stand_statuses(d.id)),
    'organisation', json_build_object(
      'name', o.name,
      'slug', o.slug,
      'phone', o.phone,
      'contact_email', o.contact_email,
      'brokerage', o.brand_settings ->> 'brokerage',
      'website', o.brand_settings ->> 'website',
      'legal_lines', coalesce(o.brand_settings -> 'legal_lines', '[]'::jsonb)
    )
  )
  from public.developments d
  join public.organisations o on o.id = d.organisation_id
  where d.id = private.site_development_id(site);
$$;

create or replace function public.site_stands(site text)
returns table (
  id uuid,
  erf_number text,
  phase text,
  size_m2 numeric,
  price numeric,
  status text,
  plan_shape jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.erf_number, s.phase, s.size_m2, s.price, s.status, s.plan_shape
  from public.stands s
  where s.development_id = private.site_development_id(site)
    and s.status = any (private.visible_stand_statuses(s.development_id))
  order by s.phase nulls last, s.erf_number;
$$;

create or replace function public.site_house_options(site text)
returns table (
  id uuid,
  name text,
  bedrooms integer,
  bathrooms integer,
  garage text,
  size_m2 numeric,
  size_includes_garage boolean,
  description text,
  price numeric,
  package_price_from numeric,
  images text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select h.id, h.name, h.bedrooms, h.bathrooms, h.garage, h.size_m2, h.size_includes_garage,
         h.description, h.price, h.package_price_from, h.images
  from public.house_options h
  where h.development_id = private.site_development_id(site)
  order by h.sort_order, h.name;
$$;

-- What the privacy notice needs to name the responsible party.
create or replace function public.site_organisation(org_slug text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'name', o.name,
    'slug', o.slug,
    'phone', o.phone,
    'contact_email', o.contact_email,
    'brokerage', o.brand_settings ->> 'brokerage'
  )
  from public.organisations o
  where o.slug = lower(org_slug);
$$;

revoke all on function public.site_development(text) from public;
revoke all on function public.site_stands(text) from public;
revoke all on function public.site_house_options(text) from public;
revoke all on function public.site_organisation(text) from public;
grant execute on function public.site_development(text) to anon, authenticated, service_role;
grant execute on function public.site_stands(text) to anon, authenticated, service_role;
grant execute on function public.site_house_options(text) to anon, authenticated, service_role;
grant execute on function public.site_organisation(text) to anon, authenticated, service_role;

-- South African phone numbers in one form (+27821234567), so "082 123 4567"
-- and "+27 82 123 4567" are recognised as the same number. Other numbers are
-- kept as digits.
create or replace function private.normalise_phone(raw text)
returns text
language sql
immutable
set search_path = ''
as $$
  with digits as (
    select regexp_replace(coalesce(raw, ''), '[^0-9+]', '', 'g') as d
  )
  select case
    when d = '' then null
    when d ~ '^\+27[0-9]{9}$' then d
    when d ~ '^0027[0-9]{9}$' then '+' || substr(d, 3)
    when d ~ '^27[0-9]{9}$' then '+' || d
    when d ~ '^0[0-9]{9}$' then '+27' || substr(d, 2)
    else d
  end
  from digits;
$$;

-- ---------------------------------------------------------------------------
-- Registering interest from the public website.
--
-- Creates the buyer (or finds them again by phone or email), links their
-- interests, logs the activity, records POPIA consent and, if the Hello Bond
-- box was ticked, creates a referral. All in one transaction.
-- ---------------------------------------------------------------------------

create or replace function public.register_interest(
  site text,
  full_name text,
  phone text,
  email text,
  stand_ids uuid[],
  house_option_ids uuid[],
  message text,
  popia_wording text,
  popia_version text,
  hello_bond boolean,
  hello_bond_wording text
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  dev public.developments;
  v_owner_id uuid;
  v_buyer_id uuid;
  is_new boolean := false;
  referral_created boolean := false;
  clean_phone text := private.normalise_phone(phone);
  clean_email text := nullif(lower(trim(coalesce(email, ''))), '');
begin
  select * into dev from public.developments d where d.id = private.site_development_id(site);
  if dev.id is null then
    raise exception 'Unknown development: %', site using errcode = 'P0002';
  end if;
  if coalesce(trim(full_name), '') = '' or (clean_phone is null and clean_email is null) then
    raise exception 'A name and a phone number or email address are needed' using errcode = '22023';
  end if;

  -- New leads go to the organisation owner (the first one, if there are several).
  select m.user_id into v_owner_id
  from public.memberships m
  where m.organisation_id = dev.organisation_id and m.role = 'owner'
  order by m.created_at
  limit 1;

  -- Duplicate check: same phone number or same email in this organisation.
  select b.id into v_buyer_id
  from public.buyers b
  where b.organisation_id = dev.organisation_id
    and (
      (clean_phone is not null and private.normalise_phone(b.phone) = clean_phone)
      or (clean_email is not null and lower(b.email) = clean_email)
    )
  order by b.created_at
  limit 1;

  if v_buyer_id is null then
    insert into public.buyers (
      organisation_id, development_id, full_name, phone, email, source, assigned_agent_id, stage
    )
    values (
      dev.organisation_id, dev.id, trim(full_name), clean_phone, clean_email, 'website', v_owner_id, 'new'
    )
    returning id into v_buyer_id;
    is_new := true;

    insert into public.activities (organisation_id, buyer_id, type, summary)
    values (dev.organisation_id, v_buyer_id, 'system', 'New lead from the ' || dev.public_name || ' website');
  else
    -- Fill in contact details we didn't have; never overwrite what we have.
    update public.buyers b
    set phone = coalesce(b.phone, clean_phone),
        email = coalesce(b.email, clean_email)
    where b.id = v_buyer_id;

    insert into public.activities (organisation_id, buyer_id, type, summary)
    values (dev.organisation_id, v_buyer_id, 'system', 'Registered again on the ' || dev.public_name || ' website');
  end if;

  -- Interests: only stands the public can see, and house options of this development.
  insert into public.buyer_interests (organisation_id, buyer_id, stand_id)
  select dev.organisation_id, v_buyer_id, s.id
  from public.stands s
  where s.id = any (coalesce(stand_ids, '{}'))
    and s.development_id = dev.id
    and s.status = any (private.visible_stand_statuses(dev.id))
    and not exists (
      select 1 from public.buyer_interests i where i.buyer_id = v_buyer_id and i.stand_id = s.id
    );

  insert into public.buyer_interests (organisation_id, buyer_id, house_option_id)
  select dev.organisation_id, v_buyer_id, h.id
  from public.house_options h
  where h.id = any (coalesce(house_option_ids, '{}'))
    and h.development_id = dev.id
    and not exists (
      select 1 from public.buyer_interests i
      where i.buyer_id = v_buyer_id and i.house_option_id = h.id and i.stand_id is null
    );

  if coalesce(trim(message), '') <> '' then
    insert into public.activities (organisation_id, buyer_id, type, summary)
    values (dev.organisation_id, v_buyer_id, 'note', 'Message from the website: ' || left(trim(message), 2000));
  end if;

  insert into public.consent_records (
    organisation_id, buyer_id, consent_type, granted, wording_version, wording_text, source
  )
  values (dev.organisation_id, v_buyer_id, 'popia_processing', true, popia_version, popia_wording, 'website form');

  if hello_bond then
    insert into public.consent_records (
      organisation_id, buyer_id, consent_type, granted, wording_version, wording_text, source
    )
    values (dev.organisation_id, v_buyer_id, 'hello_bond_sharing', true, popia_version, hello_bond_wording, 'website form');

    -- One open referral per buyer is enough.
    if not exists (
      select 1 from public.bond_referrals r
      where r.buyer_id = v_buyer_id and r.status in ('referred', 'pre_approved')
    ) then
      insert into public.bond_referrals (organisation_id, buyer_id, status, referred_at)
      values (dev.organisation_id, v_buyer_id, 'referred', now());
      referral_created := true;

      insert into public.activities (organisation_id, buyer_id, type, summary)
      values (dev.organisation_id, v_buyer_id, 'system', 'Asked for a Hello Bond pre-approval on the website');
    end if;
  end if;

  return json_build_object(
    'buyer_id', v_buyer_id,
    'is_new', is_new,
    'organisation_id', dev.organisation_id,
    'development_id', dev.id,
    'assigned_agent_id', v_owner_id,
    'hello_bond_referred', referral_created
  );
end;
$$;

revoke all on function public.register_interest(text, text, text, text, uuid[], uuid[], text, text, text, boolean, text)
  from public, anon, authenticated;
grant execute on function public.register_interest(text, text, text, text, uuid[], uuid[], text, text, text, boolean, text)
  to service_role;
