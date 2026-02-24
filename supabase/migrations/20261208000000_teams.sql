-- Users (synced from Clerk), teams, and team membership.
-- Each user belongs to exactly one team, and each team shares one cart.

create table public.users (
  id uuid primary key default gen_random_uuid(),
  clerk_id text not null unique,
  email text,
  first_name text,
  last_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null unique references public.users (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now()
);

create index organization_members_organization_id_idx
  on public.organization_members (organization_id);

alter table public.users enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;

-- Identity helpers. They read the Clerk user id from the JWT `sub` claim.
-- SECURITY DEFINER lets RLS policies call them without recursing through
-- the policies on users and organization_members.

create function public.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from public.users u where u.clerk_id = (auth.jwt() ->> 'sub')
$$;

create function public.current_org_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.organization_id
  from public.organization_members m
  join public.users u on u.id = m.user_id
  where u.clerk_id = (auth.jwt() ->> 'sub')
$$;

revoke execute on function public.current_app_user_id() from public, anon;
revoke execute on function public.current_org_id() from public, anon;
grant execute on function public.current_app_user_id() to authenticated, service_role;
grant execute on function public.current_org_id() to authenticated, service_role;

-- Read access: yourself and your teammates. All writes go through the
-- functions in the checkout migration or the service role.

create policy "users_select_self_or_teammates" on public.users
  for select to authenticated
  using (
    id = public.current_app_user_id()
    or id in (
      select m.user_id from public.organization_members m
      where m.organization_id = public.current_org_id()
    )
  );

create policy "organizations_select_own_team" on public.organizations
  for select to authenticated
  using (id = public.current_org_id());

create policy "organization_members_select_own_team" on public.organization_members
  for select to authenticated
  using (organization_id = public.current_org_id());
