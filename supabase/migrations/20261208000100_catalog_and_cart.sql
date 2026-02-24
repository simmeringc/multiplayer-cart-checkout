-- Product catalog and the shared team cart.

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price integer not null check (price >= 0), -- cents
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One cart per team. `updated_at` is bumped by every cart write so a
-- single Realtime subscription on this row covers every change.
create table public.carts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null unique references public.organizations (id) on delete cascade,
  locked_by uuid references public.users (id) on delete set null,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts (id) on delete cascade,
  product_id uuid not null references public.products (id),
  quantity integer not null check (quantity between 1 and 999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cart_id, product_id)
);

create index cart_items_cart_id_idx on public.cart_items (cart_id);

alter table public.products enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;

create policy "products_select_authenticated" on public.products
  for select to authenticated
  using (true);

create policy "carts_select_own_team" on public.carts
  for select to authenticated
  using (org_id = public.current_org_id());

create policy "cart_items_select_own_team" on public.cart_items
  for select to authenticated
  using (
    cart_id in (select c.id from public.carts c where c.org_id = public.current_org_id())
  );
