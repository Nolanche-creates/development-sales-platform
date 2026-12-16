-- Phase 1: Foundation
--
-- The data model for the development sales platform, plus the row-level
-- security (RLS) rules that keep each organisation's data separate.
--
-- How it is organised:
--   1. Helper: updated_at timestamps
--   2. People and organisations: profiles, organisations, memberships
--   3. Developments: developments, assignments, house options, stands, price lists
--   4. Buyers and their history: buyers, interests, activities, tasks,
--      reservations, bond referrals, consent records
--   5. Audit log
--   6. Access-check functions used by the security rules
--   7. Row-level security rules
--
-- Ground rules (see docs/DECISIONS.md for the reasons):
--   * Every row of business data carries organisation_id. Foreign keys pair
--     (parent id, organisation_id), so a row can never point at a parent that
--     belongs to a different organisation.
--   * Lists of allowed values (stages, statuses) are text columns with CHECK
--     rules rather than Postgres enums, so they are easy to change later.
--   * Money is stored in Rand as numeric(12,2).
--   * Anonymous visitors (the public website) get no direct table access at
--     all. Phase 2 will add a narrow, read-only public view of stands that
--     leaves out internal flags.

-- ---------------------------------------------------------------------------
-- 1. Helper: keep updated_at current
-- ---------------------------------------------------------------------------

create schema if not exists private;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. People and organisations
-- ---------------------------------------------------------------------------

-- One profile per login. Created automatically when a login is created.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  -- Platform admins (Michelle) can see and manage everything.
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- An organisation is one agent's business (for example Johan Nolan's).
create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  contact_email text,
  reply_to_email text,
  phone text,
  -- Where Hello Bond referrals are emailed (Phase 2).
  hello_bond_email text,
  -- Logo, colours, fonts and so on for the organisation's own screens.
  brand_settings jsonb not null default '{}'::jsonb,
  -- A demo organisation holds only made-up data (Riverstone).
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Who belongs to which organisation, and in which role.
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'team_member')),
  created_at timestamptz not null default now(),
  unique (organisation_id, user_id)
);

create index memberships_user_id_idx on public.memberships (user_id);

-- ---------------------------------------------------------------------------
-- 3. Developments, stands and house options
-- ---------------------------------------------------------------------------

create table public.developments (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete cascade,
  name text not null,                 -- internal name, e.g. "Kapteinskloof"
  public_name text not null,          -- marketing name, e.g. "St Helena Views"
  -- The developer / seller company. INTERNAL ONLY: agents see it; the public
  -- website, exports and buyer emails never do.
  developer_name text,                -- e.g. "West Coast Miracles (Pty) Ltd"
  area text,                          -- e.g. "St Helena Bay, West Coast"
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  subdomain text unique,              -- e.g. "sthelenaviews.johannolan.co.za"
  theme jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'live', 'closed')),
  -- Settings for the public website. visible_stand_statuses decides which
  -- stands the public plan shows; noindex keeps search engines away until launch.
  public_settings jsonb not null default
    '{"visible_stand_statuses": ["available"], "noindex": true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organisation_id)
);

create index developments_organisation_id_idx on public.developments (organisation_id);

-- Which team members work on which development. Organisation owners see all
-- of their organisation's developments without needing an assignment.
create table public.development_assignments (
  development_id uuid not null,
  organisation_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (development_id, user_id),
  foreign key (development_id, organisation_id)
    references public.developments (id, organisation_id) on delete cascade
);

create index development_assignments_user_id_idx on public.development_assignments (user_id);

create table public.house_options (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  development_id uuid not null,
  name text not null,                 -- e.g. "Option A"
  bedrooms integer check (bedrooms >= 0),          -- null means "to be confirmed"
  bathrooms integer check (bathrooms >= 0),
  garage text check (garage in ('none', 'single', 'double')),
  size_m2 numeric(8, 2) check (size_m2 > 0),
  size_includes_garage boolean,
  description text,
  price numeric(12, 2) check (price >= 0),          -- null means "price on request"
  images text[] not null default '{}',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (development_id, name),
  unique (id, organisation_id),
  foreign key (development_id, organisation_id)
    references public.developments (id, organisation_id) on delete cascade
);

create index house_options_organisation_id_idx on public.house_options (organisation_id);

create table public.stands (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  development_id uuid not null,
  erf_number text not null,
  phase text,
  -- The developer's own reference for the stand (the "ID" column on their price list).
  developer_ref text,
  -- Street address. Agents only: the public website shows erf number, size and price, never addresses.
  street_address text,
  size_m2 numeric(10, 2) check (size_m2 > 0),
  price numeric(12, 2) check (price >= 0),          -- plot only, excludes the house
  status text not null default 'available'
    check (status in ('available', 'reserved', 'under_offer', 'sold', 'withdrawn')),
  -- The internal "critical list" flag. Agents only: never shown on a public
  -- page, export or buyer email.
  internal_flag boolean not null default false,
  internal_flag_reason text,
  -- Where the stand sits on the stand plan, e.g. {"type":"polygon","points":[[x,y],...]}
  plan_shape jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (development_id, erf_number),
  unique (id, organisation_id),
  foreign key (development_id, organisation_id)
    references public.developments (id, organisation_id) on delete cascade
);

create index stands_organisation_id_idx on public.stands (organisation_id);
create index stands_development_status_idx on public.stands (development_id, status);

-- Each uploaded price list, and what importing it changed.
create table public.price_lists (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  development_id uuid not null,
  file_name text not null,
  file_path text,                     -- location in file storage, if uploaded there
  list_date date,                     -- the date printed on the price list
  imported_by uuid references public.profiles (id) on delete set null,
  imported_at timestamptz not null default now(),
  summary jsonb not null default '{}'::jsonb,
  unique (id, organisation_id),
  foreign key (development_id, organisation_id)
    references public.developments (id, organisation_id) on delete cascade
);

create index price_lists_development_id_idx on public.price_lists (development_id);
create index price_lists_organisation_id_idx on public.price_lists (organisation_id);

create table public.price_list_changes (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  development_id uuid not null,
  price_list_id uuid not null,
  stand_id uuid,
  erf_number text not null,
  change_type text not null check (change_type in ('added', 'price', 'status', 'size', 'phase', 'address')),
  old_value text,
  new_value text,
  created_at timestamptz not null default now(),
  foreign key (price_list_id, organisation_id)
    references public.price_lists (id, organisation_id) on delete cascade,
  foreign key (stand_id, organisation_id)
    references public.stands (id, organisation_id) on delete set null (stand_id),
  foreign key (development_id, organisation_id)
    references public.developments (id, organisation_id) on delete cascade
);

create index price_list_changes_price_list_id_idx on public.price_list_changes (price_list_id);
create index price_list_changes_organisation_id_idx on public.price_list_changes (organisation_id);

-- ---------------------------------------------------------------------------
-- 4. Buyers and their history
-- ---------------------------------------------------------------------------

create table public.buyers (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations (id) on delete cascade,
  -- The development the buyer first enquired about. Team members see buyers
  -- in the developments they are assigned to.
  development_id uuid,
  full_name text not null,
  phone text,
  email text,
  source text not null default 'manual'
    check (source in ('website', 'facebook', 'whatsapp', 'referral', 'manual')),
  source_detail text,                 -- e.g. the ad campaign name
  assigned_agent_id uuid references public.profiles (id) on delete set null,
  stage text not null default 'new'
    check (stage in ('new', 'contacted', 'interested', 'site_visit', 'reserved', 'sale', 'lost')),
  lost_reason text,
  last_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organisation_id),
  foreign key (development_id, organisation_id)
    references public.developments (id, organisation_id) on delete set null (development_id)
);

create index buyers_organisation_id_idx on public.buyers (organisation_id);
create index buyers_assigned_agent_id_idx on public.buyers (assigned_agent_id);
create index buyers_development_id_idx on public.buyers (development_id);
create index buyers_phone_idx on public.buyers (organisation_id, phone);
create index buyers_email_idx on public.buyers (organisation_id, lower(email));

-- Which stands and/or house options a buyer is interested in.
create table public.buyer_interests (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  buyer_id uuid not null,
  stand_id uuid,
  house_option_id uuid,
  created_at timestamptz not null default now(),
  check (stand_id is not null or house_option_id is not null),
  foreign key (buyer_id, organisation_id)
    references public.buyers (id, organisation_id) on delete cascade,
  foreign key (stand_id, organisation_id)
    references public.stands (id, organisation_id) on delete cascade,
  foreign key (house_option_id, organisation_id)
    references public.house_options (id, organisation_id) on delete cascade
);

create index buyer_interests_buyer_id_idx on public.buyer_interests (buyer_id);
create index buyer_interests_stand_id_idx on public.buyer_interests (stand_id);
create index buyer_interests_organisation_id_idx on public.buyer_interests (organisation_id);

-- The buyer's timeline: every call, note, email and status change.
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  buyer_id uuid not null,
  type text not null
    check (type in ('call', 'email', 'whatsapp', 'note', 'site_visit', 'status_change', 'system')),
  summary text not null,
  created_by uuid references public.profiles (id) on delete set null,  -- null = the system
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (buyer_id, organisation_id)
    references public.buyers (id, organisation_id) on delete cascade
);

create index activities_buyer_id_idx on public.activities (buyer_id, occurred_at desc);
create index activities_organisation_id_idx on public.activities (organisation_id);

-- Follow-ups.
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  buyer_id uuid not null,
  title text not null,
  due_on date not null,
  assigned_to uuid references public.profiles (id) on delete set null,
  done_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (buyer_id, organisation_id)
    references public.buyers (id, organisation_id) on delete cascade
);

create index tasks_buyer_id_idx on public.tasks (buyer_id);
create index tasks_open_due_idx on public.tasks (organisation_id, due_on) where done_at is null;

-- Reserving a stand for a buyer starts a 14-day clock.
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  stand_id uuid not null,
  buyer_id uuid not null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,    -- filled in automatically: starts_at + 14 days
  outcome text not null default 'active'
    check (outcome in ('active', 'converted', 'expired', 'cancelled')),
  outcome_reason text,
  outcome_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at > starts_at),
  foreign key (stand_id, organisation_id)
    references public.stands (id, organisation_id) on delete cascade,
  foreign key (buyer_id, organisation_id)
    references public.buyers (id, organisation_id) on delete cascade
);

-- A stand can have only one active reservation at a time.
create unique index reservations_one_active_per_stand
  on public.reservations (stand_id) where outcome = 'active';
create index reservations_buyer_id_idx on public.reservations (buyer_id);
create index reservations_active_expiry_idx
  on public.reservations (organisation_id, expires_at) where outcome = 'active';

create or replace function private.set_reservation_expiry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.expires_at is null then
    new.expires_at = new.starts_at + interval '14 days';
  end if;
  return new;
end;
$$;

create trigger reservations_set_expiry
  before insert on public.reservations
  for each row execute function private.set_reservation_expiry();

-- Bond pre-approval referrals (Hello Bond). We never store payslips, bank
-- statements, ID copies or credit information.
create table public.bond_referrals (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  buyer_id uuid not null,
  partner text not null default 'Hello Bond',
  status text not null default 'referred'
    check (status in ('not_requested', 'referred', 'pre_approved', 'not_proceeding')),
  referred_at timestamptz,
  pre_approved_amount numeric(12, 2) check (pre_approved_amount >= 0),
  pre_approval_expires_on date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (buyer_id, organisation_id)
    references public.buyers (id, organisation_id) on delete cascade
);

create index bond_referrals_buyer_id_idx on public.bond_referrals (buyer_id);
create index bond_referrals_organisation_id_idx on public.bond_referrals (organisation_id);

-- POPIA: what each buyer agreed to, the exact wording and when.
create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null,
  buyer_id uuid not null,
  consent_type text not null
    check (consent_type in ('popia_processing', 'hello_bond_sharing', 'marketing')),
  granted boolean not null,
  wording_version text not null,
  wording_text text not null,
  source text,                        -- e.g. "website form"
  recorded_at timestamptz not null default now(),
  foreign key (buyer_id, organisation_id)
    references public.buyers (id, organisation_id) on delete cascade
);

create index consent_records_buyer_id_idx on public.consent_records (buyer_id);
create index consent_records_organisation_id_idx on public.consent_records (organisation_id);

-- ---------------------------------------------------------------------------
-- 5. Audit log (e.g. "buyer data deleted on request", kept anonymised)
-- ---------------------------------------------------------------------------

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid references public.organisations (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_organisation_id_idx on public.audit_log (organisation_id, created_at desc);

-- updated_at triggers
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger organisations_updated_at before update on public.organisations
  for each row execute function private.set_updated_at();
create trigger developments_updated_at before update on public.developments
  for each row execute function private.set_updated_at();
create trigger house_options_updated_at before update on public.house_options
  for each row execute function private.set_updated_at();
create trigger stands_updated_at before update on public.stands
  for each row execute function private.set_updated_at();
create trigger buyers_updated_at before update on public.buyers
  for each row execute function private.set_updated_at();
create trigger tasks_updated_at before update on public.tasks
  for each row execute function private.set_updated_at();
create trigger reservations_updated_at before update on public.reservations
  for each row execute function private.set_updated_at();
create trigger bond_referrals_updated_at before update on public.bond_referrals
  for each row execute function private.set_updated_at();

-- Create a profile whenever a login is created.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- 6. Access-check functions
--
-- These run with the definer's rights so they can look up memberships without
-- tripping over the security rules themselves. Each one only answers a yes/no
-- question about the signed-in user (auth.uid()).
-- ---------------------------------------------------------------------------

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.is_platform_admin from public.profiles p where p.id = (select auth.uid())),
    false
  );
$$;

create or replace function private.is_org_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.organisation_id = org_id and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.is_org_owner(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.organisation_id = org_id
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
  );
$$;

-- Owners see every development in their organisation; team members see the
-- developments they are assigned to.
create or replace function private.can_access_development(dev_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin() or exists (
    select 1
    from public.developments d
    join public.memberships m
      on m.organisation_id = d.organisation_id and m.user_id = (select auth.uid())
    where d.id = dev_id
      and (
        m.role = 'owner'
        or exists (
          select 1 from public.development_assignments a
          where a.development_id = d.id and a.user_id = m.user_id
        )
      )
  );
$$;

-- Owners see every buyer in their organisation; team members see buyers
-- assigned to them, plus buyers in the developments they are assigned to.
create or replace function private.can_access_buyer(target_buyer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin() or exists (
    select 1
    from public.buyers b
    join public.memberships m
      on m.organisation_id = b.organisation_id and m.user_id = (select auth.uid())
    where b.id = target_buyer_id
      and (
        m.role = 'owner'
        or b.assigned_agent_id = m.user_id
        or exists (
          select 1 from public.development_assignments a
          where a.development_id = b.development_id and a.user_id = m.user_id
        )
      )
  );
$$;

-- Do two people share an organisation? (So team mates can see each other's names.)
create or replace function private.shares_org_with(other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships mine
    join public.memberships theirs on theirs.organisation_id = mine.organisation_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = other_user_id
  );
$$;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke all on all functions in schema private from public;
grant execute on function
  private.is_platform_admin(),
  private.is_org_member(uuid),
  private.is_org_owner(uuid),
  private.can_access_development(uuid),
  private.can_access_buyer(uuid),
  private.shares_org_with(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Row-level security
--
-- Every table has RLS switched on. Policies are written for signed-in users
-- only ("to authenticated"); anonymous visitors match no policy, so they can
-- read and write nothing. The service role (server-side admin key) bypasses
-- RLS and must only ever be used in trusted server code.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.organisations enable row level security;
alter table public.memberships enable row level security;
alter table public.developments enable row level security;
alter table public.development_assignments enable row level security;
alter table public.house_options enable row level security;
alter table public.stands enable row level security;
alter table public.price_lists enable row level security;
alter table public.price_list_changes enable row level security;
alter table public.buyers enable row level security;
alter table public.buyer_interests enable row level security;
alter table public.activities enable row level security;
alter table public.tasks enable row level security;
alter table public.reservations enable row level security;
alter table public.bond_referrals enable row level security;
alter table public.consent_records enable row level security;
alter table public.audit_log enable row level security;

-- Anonymous visitors get nothing, even if a policy is added by mistake later.
revoke all on all tables in schema public from anon;

-- profiles ------------------------------------------------------------------
create policy "profiles: read self, team mates; admins read all"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or private.shares_org_with(id)
    or private.is_platform_admin()
  );

create policy "profiles: update self; admins update all"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or private.is_platform_admin())
  with check (id = (select auth.uid()) or private.is_platform_admin());

-- Signed-in users may only change their own name and phone number, never
-- whether they are a platform admin.
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- organisations ---------------------------------------------------------------
create policy "organisations: members read"
  on public.organisations for select to authenticated
  using (private.is_org_member(id) or private.is_platform_admin());

create policy "organisations: owners update"
  on public.organisations for update to authenticated
  using (private.is_org_owner(id) or private.is_platform_admin())
  with check (private.is_org_owner(id) or private.is_platform_admin());

create policy "organisations: admins create"
  on public.organisations for insert to authenticated
  with check (private.is_platform_admin());

create policy "organisations: admins delete"
  on public.organisations for delete to authenticated
  using (private.is_platform_admin());

-- Owners may change their organisation's details, but not its slug or whether
-- it is a demo organisation. (Platform admin tools use the service role.)
revoke update on public.organisations from authenticated;
grant update (name, contact_email, reply_to_email, phone, hello_bond_email, brand_settings)
  on public.organisations to authenticated;

-- memberships -----------------------------------------------------------------
create policy "memberships: members read their organisation's team"
  on public.memberships for select to authenticated
  using (private.is_org_member(organisation_id) or private.is_platform_admin());

create policy "memberships: owners add"
  on public.memberships for insert to authenticated
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "memberships: owners change"
  on public.memberships for update to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin())
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "memberships: owners remove"
  on public.memberships for delete to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin());

-- developments ----------------------------------------------------------------
create policy "developments: read if owner or assigned"
  on public.developments for select to authenticated
  using (private.can_access_development(id));

create policy "developments: owners create"
  on public.developments for insert to authenticated
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "developments: owners change"
  on public.developments for update to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin())
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "developments: owners delete"
  on public.developments for delete to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin());

-- development_assignments -----------------------------------------------------
create policy "assignments: members read"
  on public.development_assignments for select to authenticated
  using (private.is_org_member(organisation_id) or private.is_platform_admin());

create policy "assignments: owners manage"
  on public.development_assignments for all to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin())
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());

-- house_options, stands, price_lists, price_list_changes ----------------------
-- Readable by anyone who can see the development; changed by owners.
create policy "house_options: read with development"
  on public.house_options for select to authenticated
  using (private.can_access_development(development_id));
create policy "house_options: owners manage"
  on public.house_options for all to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin())
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "stands: read with development"
  on public.stands for select to authenticated
  using (private.can_access_development(development_id));
create policy "stands: owners manage"
  on public.stands for all to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin())
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "price_lists: read with development"
  on public.price_lists for select to authenticated
  using (private.can_access_development(development_id));
create policy "price_lists: owners manage"
  on public.price_lists for all to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin())
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "price_list_changes: read with development"
  on public.price_list_changes for select to authenticated
  using (private.can_access_development(development_id));
create policy "price_list_changes: owners manage"
  on public.price_list_changes for all to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin())
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());

-- buyers ----------------------------------------------------------------------
create policy "buyers: read if allowed"
  on public.buyers for select to authenticated
  using (private.can_access_buyer(id));

-- Owners can add any buyer to their organisation. Team members can add buyers
-- assigned to themselves.
create policy "buyers: add"
  on public.buyers for insert to authenticated
  with check (
    private.is_platform_admin()
    or private.is_org_owner(organisation_id)
    or (private.is_org_member(organisation_id) and assigned_agent_id = (select auth.uid()))
  );

create policy "buyers: change if allowed"
  on public.buyers for update to authenticated
  using (private.can_access_buyer(id))
  with check (
    private.is_platform_admin()
    or private.is_org_owner(organisation_id)
    or (private.is_org_member(organisation_id) and private.can_access_buyer(id))
  );

create policy "buyers: owners delete"
  on public.buyers for delete to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin());

-- Everything hanging off a buyer: visible and editable to whoever can see the
-- buyer; deleted only by owners.
create policy "buyer_interests: read" on public.buyer_interests for select to authenticated
  using (private.can_access_buyer(buyer_id));
create policy "buyer_interests: add" on public.buyer_interests for insert to authenticated
  with check (private.can_access_buyer(buyer_id));
create policy "buyer_interests: change" on public.buyer_interests for update to authenticated
  using (private.can_access_buyer(buyer_id)) with check (private.can_access_buyer(buyer_id));
create policy "buyer_interests: remove" on public.buyer_interests for delete to authenticated
  using (private.can_access_buyer(buyer_id));

create policy "activities: read" on public.activities for select to authenticated
  using (private.can_access_buyer(buyer_id));
create policy "activities: add" on public.activities for insert to authenticated
  with check (private.can_access_buyer(buyer_id));
create policy "activities: owners change" on public.activities for update to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin())
  with check (private.is_org_owner(organisation_id) or private.is_platform_admin());
create policy "activities: owners delete" on public.activities for delete to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "tasks: read" on public.tasks for select to authenticated
  using (private.can_access_buyer(buyer_id));
create policy "tasks: add" on public.tasks for insert to authenticated
  with check (private.can_access_buyer(buyer_id));
create policy "tasks: change" on public.tasks for update to authenticated
  using (private.can_access_buyer(buyer_id)) with check (private.can_access_buyer(buyer_id));
create policy "tasks: owners delete" on public.tasks for delete to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "reservations: read" on public.reservations for select to authenticated
  using (private.can_access_buyer(buyer_id));
create policy "reservations: add" on public.reservations for insert to authenticated
  with check (private.can_access_buyer(buyer_id));
create policy "reservations: change" on public.reservations for update to authenticated
  using (private.can_access_buyer(buyer_id)) with check (private.can_access_buyer(buyer_id));
create policy "reservations: owners delete" on public.reservations for delete to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin());

create policy "bond_referrals: read" on public.bond_referrals for select to authenticated
  using (private.can_access_buyer(buyer_id));
create policy "bond_referrals: add" on public.bond_referrals for insert to authenticated
  with check (private.can_access_buyer(buyer_id));
create policy "bond_referrals: change" on public.bond_referrals for update to authenticated
  using (private.can_access_buyer(buyer_id)) with check (private.can_access_buyer(buyer_id));
create policy "bond_referrals: owners delete" on public.bond_referrals for delete to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin());

-- Consent records are evidence: they can be added, never edited, and only
-- removed by a platform admin (as part of a "delete buyer data" request).
create policy "consent_records: read" on public.consent_records for select to authenticated
  using (private.can_access_buyer(buyer_id));
create policy "consent_records: add" on public.consent_records for insert to authenticated
  with check (private.can_access_buyer(buyer_id));
create policy "consent_records: admins delete" on public.consent_records for delete to authenticated
  using (private.is_platform_admin());

-- audit_log: owners and admins read; written only by trusted server code.
create policy "audit_log: owners read" on public.audit_log for select to authenticated
  using (private.is_org_owner(organisation_id) or private.is_platform_admin());
