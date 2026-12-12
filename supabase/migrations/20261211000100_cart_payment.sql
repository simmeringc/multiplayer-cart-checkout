-- confirm_checkout holds the cart lock and marks the order paid immediately
-- before subtracting the snapshot. Later edits must never change this diff.
alter table public.orders add column cart_payment jsonb;

create function app_private.capture_cart_payment()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  select jsonb_build_object(
    'shopper', app_private.display_name(new.created_by),
    'items', jsonb_agg(jsonb_build_object(
      'id', oi.product_id, 'name', oi.product_name,
      'before', ci.quantity, 'removed', least(ci.quantity, oi.quantity)
    ) order by oi.product_name, oi.product_id)
  ) into new.cart_payment
  from public.order_items oi
  join public.carts c on c.org_id = new.org_id
  join public.cart_items ci on ci.cart_id = c.id and ci.product_id = oi.product_id
  where oi.order_id = new.id
  having count(*) > 0;
  return new;
end;
$$;
revoke all on function app_private.capture_cart_payment() from public, anon, authenticated;
create trigger capture_cart_payment before update of status on public.orders
  for each row when (old.status = 'pending' and new.status = 'paid')
  execute function app_private.capture_cart_payment();
