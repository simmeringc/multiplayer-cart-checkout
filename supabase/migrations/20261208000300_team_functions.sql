-- Every write goes through one of these functions. Each one runs in a
-- single transaction, checks team membership and the cart lock itself, and
-- returns jsonb: {"ok": true, ...} or {"error": "<code>", ...}.
--
-- Lock order is always cart row, then order row, so concurrent calls queue
-- up instead of deadlocking.

create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

-- The caller's internal user id, team id and role, from the JWT `sub` claim.
create function app_private.caller(out user_id uuid, out org_id uuid, out role text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, m.organization_id, m.role
  from public.users u
  join public.organization_members m on m.user_id = u.id
  where u.clerk_id = (auth.jwt() ->> 'sub')
$$;

create function app_private.display_name(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    nullif(trim(concat_ws(' ', u.first_name, u.last_name)), ''),
    u.email,
    'A teammate'
  )
  from public.users u
  where u.id = p_user_id
$$;

-- Locks and returns the team's cart, creating it on first use.
create function app_private.lock_cart(p_org_id uuid)
returns public.carts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
begin
  insert into public.carts (org_id) values (p_org_id) on conflict (org_id) do nothing;
  select * into v_cart from public.carts where org_id = p_org_id for update;
  return v_cart;
end;
$$;

-- Bumps carts.updated_at so Realtime subscribers refetch.
create function app_private.touch_cart(p_cart_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.carts set updated_at = now() where id = p_cart_id
$$;

-- Read-time expiry: there is no background job. Any call that looks at the
-- pending checkout first expires it if its time is up.
create function app_private.expire_stale_checkouts(p_org_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders
  set status = 'expired', updated_at = now()
  where org_id = p_org_id and status = 'pending' and expires_at <= now()
$$;

create function app_private.locked_error(p_cart public.carts, p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_cart.locked_by is not null and p_cart.locked_by <> p_user_id then
      jsonb_build_object(
        'error', 'cart_locked',
        'locked_by_name', app_private.display_name(p_cart.locked_by)
      )
  end
$$;

-- Service role only: create or update a user from Clerk and give a new
-- user their own team (as admin) with an empty cart.
create function public.provision_user(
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
  v_team_name text;
begin
  perform pg_advisory_xact_lock(hashtext('provision_user:' || p_clerk_id));

  insert into public.users (clerk_id, email, first_name, last_name)
  values (
    p_clerk_id,
    nullif(trim(p_email), ''),
    nullif(trim(p_first_name), ''),
    nullif(trim(p_last_name), '')
  )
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
    v_team_name := coalesce(
      nullif(trim(p_first_name), ''),
      nullif(split_part(trim(p_email), '@', 1), ''),
      'My'
    ) || '''s team';
    insert into public.organizations (name) values (v_team_name) returning id into v_org_id;
    insert into public.organization_members (organization_id, user_id, role)
    values (v_org_id, v_user_id, 'admin');
    insert into public.carts (org_id) values (v_org_id);
    v_role := 'admin';
  end if;

  return jsonb_build_object('user_id', v_user_id, 'org_id', v_org_id, 'role', v_role);
end;
$$;

create function public.add_to_cart(p_product_id uuid, p_quantity integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_cart public.carts;
  v_error jsonb;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then
    return jsonb_build_object('error', 'invalid_quantity');
  end if;

  v_cart := app_private.lock_cart(v_caller.org_id);
  v_error := app_private.locked_error(v_cart, v_caller.user_id);
  if v_error is not null then
    return v_error;
  end if;

  if not exists (select 1 from public.products where id = p_product_id and active) then
    return jsonb_build_object('error', 'product_unavailable');
  end if;

  insert into public.cart_items (cart_id, product_id, quantity)
  values (v_cart.id, p_product_id, p_quantity)
  on conflict (cart_id, product_id) do update
    set quantity = least(public.cart_items.quantity + excluded.quantity, 999),
        updated_at = now();

  perform app_private.touch_cart(v_cart.id);
  return jsonb_build_object('ok', true);
end;
$$;

-- Sets an item's quantity; 0 removes it.
create function public.set_cart_item_quantity(p_item_id uuid, p_quantity integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_cart public.carts;
  v_error jsonb;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;
  if p_quantity is null or p_quantity < 0 or p_quantity > 999 then
    return jsonb_build_object('error', 'invalid_quantity');
  end if;

  v_cart := app_private.lock_cart(v_caller.org_id);
  v_error := app_private.locked_error(v_cart, v_caller.user_id);
  if v_error is not null then
    return v_error;
  end if;

  if not exists (select 1 from public.cart_items where id = p_item_id and cart_id = v_cart.id) then
    return jsonb_build_object('error', 'item_not_found');
  end if;

  if p_quantity = 0 then
    delete from public.cart_items where id = p_item_id;
  else
    update public.cart_items set quantity = p_quantity, updated_at = now() where id = p_item_id;
  end if;

  perform app_private.touch_cart(v_cart.id);
  return jsonb_build_object('ok', true);
end;
$$;

-- Lock: blocks cart edits by everyone except the person holding the lock.
-- Unlock: only the holder or a team admin.
create function public.set_cart_lock(p_locked boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_cart public.carts;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;

  v_cart := app_private.lock_cart(v_caller.org_id);

  if p_locked then
    if v_cart.locked_by is not null and v_cart.locked_by <> v_caller.user_id then
      return jsonb_build_object(
        'error', 'cart_locked',
        'locked_by_name', app_private.display_name(v_cart.locked_by)
      );
    end if;
    update public.carts
    set locked_by = v_caller.user_id, locked_at = now(), updated_at = now()
    where id = v_cart.id;
  else
    if v_cart.locked_by is not null
      and v_cart.locked_by <> v_caller.user_id
      and v_caller.role <> 'admin' then
      return jsonb_build_object(
        'error', 'not_lock_holder',
        'locked_by_name', app_private.display_name(v_cart.locked_by)
      );
    end if;
    update public.carts
    set locked_by = null, locked_at = null, updated_at = now()
    where id = v_cart.id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- Snapshots the cart into a pending order. The cart row lock serializes
-- concurrent attempts, and the partial unique index backs it up.
create function public.start_checkout()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_cart public.carts;
  v_pending public.orders;
  v_total integer;
  v_order_id uuid;
  v_error jsonb;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;

  v_cart := app_private.lock_cart(v_caller.org_id);
  -- A locked cart can only be checked out by the lock holder.
  v_error := app_private.locked_error(v_cart, v_caller.user_id);
  if v_error is not null then
    return v_error;
  end if;

  perform app_private.expire_stale_checkouts(v_caller.org_id);

  select * into v_pending from public.orders
  where org_id = v_caller.org_id and status = 'pending';
  if found then
    return jsonb_build_object(
      'error', 'checkout_in_progress',
      'order_id', v_pending.id,
      'expires_at', v_pending.expires_at,
      'created_by_name', app_private.display_name(v_pending.created_by)
    );
  end if;

  select coalesce(sum(p.price * ci.quantity), 0)::integer into v_total
  from public.cart_items ci
  join public.products p on p.id = ci.product_id and p.active
  where ci.cart_id = v_cart.id;

  if v_total = 0 then
    return jsonb_build_object('error', 'cart_empty');
  end if;

  insert into public.orders (org_id, created_by, status, total_amount, expires_at)
  values (v_caller.org_id, v_caller.user_id, 'pending', v_total, now() + interval '5 minutes')
  returning id into v_order_id;

  insert into public.order_items (order_id, product_id, product_name, product_price, quantity)
  select v_order_id, p.id, p.name, p.price, ci.quantity
  from public.cart_items ci
  join public.products p on p.id = ci.product_id and p.active
  where ci.cart_id = v_cart.id;

  return jsonb_build_object('ok', true, 'order_id', v_order_id);
end;
$$;

-- The team's pending checkout, if any, after expiring a stale one.
create function public.get_checkout_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_pending public.orders;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;

  perform app_private.expire_stale_checkouts(v_caller.org_id);

  select * into v_pending from public.orders
  where org_id = v_caller.org_id and status = 'pending';
  if not found then
    return jsonb_build_object('active', false);
  end if;

  return jsonb_build_object(
    'active', true,
    'order', jsonb_build_object(
      'id', v_pending.id,
      'created_by', v_pending.created_by,
      'created_by_name', app_private.display_name(v_pending.created_by),
      'is_mine', v_pending.created_by = v_caller.user_id,
      'expires_at', v_pending.expires_at,
      'total_amount', v_pending.total_amount
    )
  );
end;
$$;

-- Simulated payment. Only the shopper who started the checkout can pay.
-- Removes exactly the snapshotted quantities from the cart, so anything a
-- teammate added during checkout stays in the cart.
create function public.confirm_checkout(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_cart public.carts;
  v_order public.orders;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;

  v_cart := app_private.lock_cart(v_caller.org_id);

  select * into v_order from public.orders
  where id = p_order_id and org_id = v_caller.org_id
  for update;
  if not found then
    return jsonb_build_object('error', 'order_not_found');
  end if;
  if v_order.status <> 'pending' then
    return jsonb_build_object('error', 'checkout_not_pending', 'status', v_order.status);
  end if;
  if v_order.created_by <> v_caller.user_id then
    return jsonb_build_object('error', 'not_checkout_owner');
  end if;
  if v_order.expires_at <= now() then
    update public.orders set status = 'expired', updated_at = now() where id = v_order.id;
    return jsonb_build_object('error', 'checkout_expired');
  end if;

  update public.orders
  set status = 'paid', paid_at = now(), updated_at = now()
  where id = v_order.id;

  -- Delete rows the snapshot fully covers first, then reduce the rest.
  delete from public.cart_items ci
  using public.order_items oi
  where oi.order_id = v_order.id
    and ci.cart_id = v_cart.id
    and ci.product_id = oi.product_id
    and ci.quantity <= oi.quantity;

  update public.cart_items ci
  set quantity = ci.quantity - oi.quantity, updated_at = now()
  from public.order_items oi
  where oi.order_id = v_order.id
    and ci.cart_id = v_cart.id
    and ci.product_id = oi.product_id
    and ci.quantity > oi.quantity;

  perform app_private.touch_cart(v_cart.id);
  return jsonb_build_object('ok', true, 'order_id', v_order.id);
end;
$$;

-- Cancel: the shopper who started the checkout, or a team admin.
create function public.cancel_checkout(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_order public.orders;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;

  perform app_private.lock_cart(v_caller.org_id);

  select * into v_order from public.orders
  where id = p_order_id and org_id = v_caller.org_id
  for update;
  if not found then
    return jsonb_build_object('error', 'order_not_found');
  end if;
  if v_order.status <> 'pending' then
    return jsonb_build_object('error', 'checkout_not_pending', 'status', v_order.status);
  end if;
  if v_order.created_by <> v_caller.user_id and v_caller.role <> 'admin' then
    return jsonb_build_object('error', 'not_checkout_owner');
  end if;
  if v_order.expires_at <= now() then
    update public.orders set status = 'expired', updated_at = now() where id = v_order.id;
    return jsonb_build_object('error', 'checkout_expired');
  end if;

  update public.orders
  set status = 'cancelled', cancelled_by = v_caller.user_id, updated_at = now()
  where id = v_order.id;

  return jsonb_build_object('ok', true, 'order_id', v_order.id);
end;
$$;

-- Adds a paid order's items back into the cart, merging quantities and
-- skipping products that are no longer sold.
create function public.reorder(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_cart public.carts;
  v_order public.orders;
  v_error jsonb;
  v_added jsonb;
  v_skipped jsonb;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;

  select * into v_order from public.orders
  where id = p_order_id and org_id = v_caller.org_id;
  if not found then
    return jsonb_build_object('error', 'order_not_found');
  end if;
  if v_order.status <> 'paid' then
    return jsonb_build_object('error', 'order_not_paid');
  end if;

  v_cart := app_private.lock_cart(v_caller.org_id);
  v_error := app_private.locked_error(v_cart, v_caller.user_id);
  if v_error is not null then
    return v_error;
  end if;

  select
    coalesce(jsonb_agg(jsonb_build_object(
      'product_id', oi.product_id, 'product_name', oi.product_name, 'quantity', oi.quantity
    )) filter (where p.active), '[]'::jsonb),
    coalesce(jsonb_agg(jsonb_build_object(
      'product_id', oi.product_id, 'product_name', oi.product_name,
      'reason', 'Product is no longer available'
    )) filter (where not p.active), '[]'::jsonb)
  into v_added, v_skipped
  from public.order_items oi
  join public.products p on p.id = oi.product_id
  where oi.order_id = v_order.id;

  insert into public.cart_items (cart_id, product_id, quantity)
  select v_cart.id, oi.product_id, oi.quantity
  from public.order_items oi
  join public.products p on p.id = oi.product_id and p.active
  where oi.order_id = v_order.id
  on conflict (cart_id, product_id) do update
    set quantity = least(public.cart_items.quantity + excluded.quantity, 999),
        updated_at = now();

  perform app_private.touch_cart(v_cart.id);
  return jsonb_build_object('ok', true, 'added', v_added, 'skipped', v_skipped);
end;
$$;

-- Team name and size for an invite link, so the join page can show who
-- you are joining before you are a member.
create function public.get_invite(p_invite_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_org public.organizations;
begin
  select * into v_org from public.organizations where invite_code = p_invite_code;
  if not found then
    return jsonb_build_object('error', 'invite_not_found');
  end if;

  select * into v_caller from app_private.caller();

  return jsonb_build_object(
    'ok', true,
    'team_name', v_org.name,
    'member_count', (select count(*) from public.organization_members where organization_id = v_org.id),
    'already_member', v_caller.org_id is not distinct from v_org.id
  );
end;
$$;

-- Moves the caller into the team behind an invite code. Their lock and any
-- checkout they started in the old team are released. The old team is
-- deleted (with its cart and orders) if they were its last member;
-- otherwise its earliest remaining member becomes admin if it has none.
create function public.join_team(p_invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller record;
  v_new_org_id uuid;
begin
  select * into v_caller from app_private.caller();
  if v_caller.user_id is null then
    return jsonb_build_object('error', 'not_a_member');
  end if;

  select id into v_new_org_id from public.organizations where invite_code = p_invite_code;
  if v_new_org_id is null then
    return jsonb_build_object('error', 'invite_not_found');
  end if;
  if v_new_org_id = v_caller.org_id then
    return jsonb_build_object('ok', true, 'org_id', v_new_org_id);
  end if;

  -- Leave nothing behind that only this user could finish.
  update public.carts set locked_by = null, locked_at = null, updated_at = now()
  where org_id = v_caller.org_id and locked_by = v_caller.user_id;
  update public.orders
  set status = 'cancelled', cancelled_by = v_caller.user_id, updated_at = now()
  where org_id = v_caller.org_id and created_by = v_caller.user_id and status = 'pending';

  delete from public.organization_members where user_id = v_caller.user_id;
  insert into public.organization_members (organization_id, user_id, role)
  values (v_new_org_id, v_caller.user_id, 'member');
  insert into public.carts (org_id) values (v_new_org_id) on conflict (org_id) do nothing;

  if not exists (select 1 from public.organization_members where organization_id = v_caller.org_id) then
    delete from public.organizations where id = v_caller.org_id;
  elsif not exists (
    select 1 from public.organization_members
    where organization_id = v_caller.org_id and role = 'admin'
  ) then
    update public.organization_members set role = 'admin'
    where id = (
      select id from public.organization_members
      where organization_id = v_caller.org_id
      order by created_at
      limit 1
    );
  end if;

  return jsonb_build_object('ok', true, 'org_id', v_new_org_id);
end;
$$;

-- Permissions: app_private is internal; the user-facing functions are for
-- signed-in users; provisioning is for the server's service role only.
revoke all on all functions in schema app_private from public, anon, authenticated;

revoke execute on function public.provision_user(text, text, text, text) from public, anon, authenticated;
grant execute on function public.provision_user(text, text, text, text) to service_role;

do $$
declare
  fn text;
begin
  foreach fn in array array[
    'public.add_to_cart(uuid, integer)',
    'public.set_cart_item_quantity(uuid, integer)',
    'public.set_cart_lock(boolean)',
    'public.start_checkout()',
    'public.get_checkout_status()',
    'public.confirm_checkout(uuid)',
    'public.cancel_checkout(uuid)',
    'public.reorder(uuid)',
    'public.get_invite(text)',
    'public.join_team(text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated, service_role', fn);
  end loop;
end;
$$;
