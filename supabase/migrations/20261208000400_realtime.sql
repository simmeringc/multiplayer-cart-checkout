-- Realtime: every cart write bumps its carts row, and every checkout
-- transition updates an orders row. RLS decides who receives each change.
alter publication supabase_realtime add table public.carts, public.orders;
