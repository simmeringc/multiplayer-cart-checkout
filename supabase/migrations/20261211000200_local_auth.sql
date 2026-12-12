-- Existing local installations already store the Supabase Auth subject here.
-- Rename in place so user IDs, memberships and order history stay intact.
alter table public.users rename column clerk_id to auth_id;
alter table public.users rename constraint users_clerk_id_key to users_auth_id_key;

create or replace function public.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from public.users u where u.auth_id = (auth.jwt() ->> 'sub')
$$;

-- Use the caller's row policies. The lookup accepts no user-supplied IDs.
create function public.current_team()
returns table (user_id uuid, organization_id uuid, role text)
language sql stable security invoker set search_path = ''
as $$
  select m.user_id, m.organization_id, m.role
  from public.organization_members m
  where m.user_id = public.current_app_user_id()
$$;

revoke execute on function public.current_team() from public, anon;
grant execute on function public.current_team() to authenticated;

create or replace function public.current_org_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select m.organization_id from public.organization_members m
  where m.user_id = public.current_app_user_id()
$$;

create or replace function app_private.caller(out user_id uuid, out org_id uuid, out role text)
language sql stable security definer set search_path = ''
as $$
  select user_id, organization_id, role from public.current_team()
$$;

create or replace function app_private.record_checkout_editor()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.quantity = old.quantity then return null; end if;
  insert into public.checkout_editors (order_id, product_id, user_id, editor_name)
  select o.id, coalesce(new.product_id, old.product_id), u.id, app_private.display_name(u.id)
  from public.carts c
  join public.orders o on o.org_id = c.org_id
  join public.users u on u.id = public.current_app_user_id()
  where c.id = coalesce(new.cart_id, old.cart_id)
    and o.status = 'pending' and o.expires_at > clock_timestamp()
  on conflict do nothing;
  return null;
end;
$$;

-- Postgres requires recreation to rename an input used by PostgREST.
drop function public.provision_user(text, text, text, text);
create function public.provision_user(
  p_auth_id text,
  p_email text,
  p_first_name text,
  p_last_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_org_id uuid;
  v_role text;
  v_first_name text;
  v_last_name text;
begin
  perform pg_advisory_xact_lock(hashtext('provision_user:' || p_auth_id));

  v_first_name := nullif(trim(p_first_name), '');
  v_last_name := nullif(trim(p_last_name), '');
  if v_first_name is null and v_last_name is null then
    v_first_name := app_private.email_name(p_email);
  end if;

  insert into public.users (auth_id, email, first_name, last_name)
  values (p_auth_id, nullif(trim(p_email), ''), v_first_name, v_last_name)
  on conflict (auth_id) do update
    set email = excluded.email,
        first_name = excluded.first_name,
        last_name = excluded.last_name,
        updated_at = now()
  returning id into v_user_id;

  select m.organization_id, m.role into v_org_id, v_role
  from public.organization_members m
  where m.user_id = v_user_id;

  if v_org_id is null then
    insert into public.organizations (name)
    values (coalesce(v_first_name, v_last_name, 'My') || '''s team')
    returning id into v_org_id;
    insert into public.organization_members (organization_id, user_id, role)
    values (v_org_id, v_user_id, 'admin');
    insert into public.carts (org_id) values (v_org_id);
    v_role := 'admin';
  end if;

  return jsonb_build_object('user_id', v_user_id, 'org_id', v_org_id, 'role', v_role);
end;
$$;

revoke execute on function public.provision_user(text, text, text, text) from public, anon, authenticated;
grant execute on function public.provision_user(text, text, text, text) to service_role;
