-- Orders. A checkout copies the cart into a pending order whose items keep
-- the product name and price at that moment (the snapshot).

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id) on delete cascade,
  created_by uuid not null references public.users (id),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'expired', 'cancelled')),
  total_amount integer not null check (total_amount >= 0), -- cents
  expires_at timestamptz not null,
  paid_at timestamptz,
  cancelled_by uuid references public.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The database, not the app, guarantees one checkout at a time per team.
create unique index orders_one_pending_per_org
  on public.orders (org_id) where status = 'pending';

create index orders_org_id_created_at_idx on public.orders (org_id, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id),
  product_name text not null,
  product_price integer not null check (product_price >= 0),
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now(),
  unique (order_id, product_id)
);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "orders_select_own_team" on public.orders
  for select to authenticated
  using (org_id = public.current_org_id());

create policy "order_items_select_own_team" on public.order_items
  for select to authenticated
  using (
    order_id in (select o.id from public.orders o where o.org_id = public.current_org_id())
  );
