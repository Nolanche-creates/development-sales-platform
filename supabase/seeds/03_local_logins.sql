-- Test logins for LOCAL DEVELOPMENT ONLY.
--
-- Never run this against the live database: the password below is public.
-- On the live system, people are invited by email instead.
--
-- Everyone's password is:  Riverstone-demo-2026
--
--   admin@platform.example.com        platform admin (sees everything)
--   johan@johan-nolan.example.com     owner of Johan Nolan | eXp Realty
--   owner@riverstone.example.com      owner of Riverstone Demo Realty
--   agent@riverstone.example.com      team member, assigned to Riverstone Estate

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  u.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  u.email, extensions.crypt('Riverstone-demo-2026', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}'::jsonb,
  jsonb_build_object('full_name', u.full_name), now(), now(),
  '', '', '', ''
from (
  values
    ('00000000-0000-4000-8000-000000000001'::uuid, 'admin@platform.example.com',     'Platform Admin'),
    ('00000000-0000-4000-8000-000000000002'::uuid, 'johan@johan-nolan.example.com',  'Johan (test login)'),
    ('00000000-0000-4000-8000-000000000003'::uuid, 'owner@riverstone.example.com',   'Rina Owner (demo)'),
    ('00000000-0000-4000-8000-000000000004'::uuid, 'agent@riverstone.example.com',   'Andile Agent (demo)')
) as u (id, email, full_name)
on conflict (id) do nothing;

insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id::text, u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.id in (
  '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000004'
)
and not exists (select 1 from auth.identities i where i.user_id = u.id);

update public.profiles set is_platform_admin = true
where id = '00000000-0000-4000-8000-000000000001';

insert into public.memberships (organisation_id, user_id, role)
values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002', 'owner'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'owner'),
  ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004', 'team_member')
on conflict (organisation_id, user_id) do nothing;

insert into public.development_assignments (development_id, organisation_id, user_id)
values ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002',
        '00000000-0000-4000-8000-000000000004')
on conflict do nothing;

-- Share Riverstone's buyers between the owner and the team member.
update public.buyers
set assigned_agent_id = case
  when right(id::text, 2)::int % 2 = 0 then '00000000-0000-4000-8000-000000000004'::uuid
  else '00000000-0000-4000-8000-000000000003'::uuid
end
where organisation_id = '10000000-0000-4000-8000-000000000002';

update public.tasks t
set assigned_to = b.assigned_agent_id
from public.buyers b
where t.buyer_id = b.id and b.organisation_id = '10000000-0000-4000-8000-000000000002';
