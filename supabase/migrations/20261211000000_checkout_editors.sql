-- One row per editor and product, including products removed from the cart.
create table public.checkout_editors (
  order_id uuid not null references public.orders on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  user_id uuid not null references public.users on delete cascade,
  editor_name text not null,
  primary key (order_id, product_id, user_id)
);

alter table public.checkout_editors enable row level security;
revoke all on public.checkout_editors from public, anon, authenticated;
grant select on public.checkout_editors to authenticated;
create policy "read editors for visible orders" on public.checkout_editors
  for select to authenticated using (
    exists (select 1 from public.orders o where o.id = order_id)
  );

-- Cart functions already serialize writes on the cart row. Payment sets the
-- order to paid before subtracting quantities, so it never counts as an edit.
create function app_private.record_checkout_editor()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.quantity = old.quantity then return null; end if;
  insert into public.checkout_editors (order_id, product_id, user_id, editor_name)
  select o.id, coalesce(new.product_id, old.product_id), u.id, app_private.display_name(u.id)
  from public.carts c
  join public.orders o on o.org_id = c.org_id
  join public.users u on u.clerk_id = (auth.jwt() ->> 'sub')
  where c.id = coalesce(new.cart_id, old.cart_id)
    and o.status = 'pending' and o.expires_at > clock_timestamp()
  on conflict do nothing;
  return null;
end;
$$;
revoke all on function app_private.record_checkout_editor() from public, anon, authenticated;
create trigger record_checkout_editor after insert or update or delete on public.cart_items
  for each row execute function app_private.record_checkout_editor();
