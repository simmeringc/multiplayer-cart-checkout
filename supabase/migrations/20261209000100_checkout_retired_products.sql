-- Checkout refuses a cart that still holds a product that is no longer sold,
-- so a snapshot always matches the live cart line for line.
create or replace function public.start_checkout()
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
  v_retired text[];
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

  -- A product that is no longer sold cannot be part of a snapshot. Say which
  -- ones, instead of leaving them out of the order without a word.
  select array_agg(p.name order by p.name) into v_retired
  from public.cart_items ci
  join public.products p on p.id = ci.product_id and not p.active
  where ci.cart_id = v_cart.id;
  if v_retired is not null then
    return jsonb_build_object('error', 'cart_has_retired_products', 'product_names', to_jsonb(v_retired));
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
