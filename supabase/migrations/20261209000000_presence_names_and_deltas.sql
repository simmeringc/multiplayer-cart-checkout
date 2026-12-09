-- Presence: the team channel is private. Only members of the team named in
-- the topic ("team:<org id>") can join it, see who is online, or announce
-- themselves.

create policy "team_presence_read" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'presence'
    and realtime.topic() = 'team:' || public.current_org_id()::text
  );

create policy "team_presence_write" on realtime.messages
  for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and realtime.topic() = 'team:' || public.current_org_id()::text
  );

-- Names: with no first or last name, use the part of the email before the @
-- and any +tag. Signed-in users can read only the id and name columns of
-- users, so teammates never see each other's email address or Clerk id.

revoke select on public.users from anon, authenticated;
grant select (id, first_name, last_name) on public.users to authenticated;

create function app_private.email_name(p_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(split_part(split_part(trim(coalesce(p_email, '')), '@', 1), '+', 1), '')
$$;

create or replace function app_private.display_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    nullif(trim(concat_ws(' ', u.first_name, u.last_name)), ''),
    app_private.email_name(u.email),
    'A teammate'
  )
  from public.users u
  where u.id = p_user_id
$$;

create or replace function public.provision_user(
  p_clerk_id text,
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
  perform pg_advisory_xact_lock(hashtext('provision_user:' || p_clerk_id));

  v_first_name := nullif(trim(p_first_name), '');
  v_last_name := nullif(trim(p_last_name), '');
  if v_first_name is null and v_last_name is null then
    v_first_name := app_private.email_name(p_email);
  end if;

  insert into public.users (clerk_id, email, first_name, last_name)
  values (p_clerk_id, nullif(trim(p_email), ''), v_first_name, v_last_name)
  on conflict (clerk_id) do update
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

update public.users
set first_name = app_private.email_name(email)
where first_name is null and last_name is null;

-- Cart +/- buttons send a change, not a total, so two teammates pressing "+"
-- at once add two. The result is capped at 999; 0 or less removes the item.

create function public.adjust_cart_item(p_item_id uuid, p_delta integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_cart public.carts;
  v_error jsonb;
  v_quantity integer;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 99 then
    return jsonb_build_object('error', 'invalid_quantity');
  end if;

  v_cart := app_private.lock_cart(v_caller.org_id);
  v_error := app_private.locked_error(v_cart, v_caller.user_id);
  if v_error is not null then
    return v_error;
  end if;

  select quantity + p_delta into v_quantity
  from public.cart_items
  where id = p_item_id and cart_id = v_cart.id;
  if v_quantity is null then
    return jsonb_build_object('error', 'item_not_found');
  end if;

  if v_quantity <= 0 then
    delete from public.cart_items where id = p_item_id;
  else
    update public.cart_items
    set quantity = least(v_quantity, 999), updated_at = now()
    where id = p_item_id;
  end if;

  perform app_private.touch_cart(v_cart.id);
  return jsonb_build_object('ok', true, 'quantity', greatest(least(v_quantity, 999), 0));
end;
$$;

revoke all on function app_private.email_name(text) from public, anon, authenticated;
revoke execute on function public.provision_user(text, text, text, text) from public, anon, authenticated;
grant execute on function public.provision_user(text, text, text, text) to service_role;
revoke execute on function public.adjust_cart_item(uuid, integer) from public, anon;
grant execute on function public.adjust_cart_item(uuid, integer) to authenticated, service_role;
