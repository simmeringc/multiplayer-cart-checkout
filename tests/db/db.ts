import { existsSync } from "node:fs";
import { Client } from "pg";

// Talks to the local Supabase database (`npx supabase start`) and calls the
// app's functions the way PostgREST does: as the `authenticated` role with
// the Clerk user id in the JWT `sub` claim.

export const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export type RpcResult = Record<string, unknown> & { ok?: boolean; error?: string };

export async function connect(): Promise<Client> {
  const target = new URL(DATABASE_URL);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(target.hostname) ||
      (target.port === "54322" && existsSync(".env.local"))) {
    throw new Error("Database tests clear their tables. Use a separate local test stack and set DATABASE_URL.");
  }
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  return client;
}

/** Removes everything except the product catalog. */
export async function resetData(db: Client) {
  await db.query(
    "truncate public.order_items, public.orders, public.cart_items, public.carts, public.organization_members, public.organizations, public.users cascade"
  );
  await db.query("update public.products set active = true");
}

export async function provision(db: Client, clerkId: string, firstName: string) {
  const { rows } = await db.query(
    "select public.provision_user($1, $2, $3, 'Demo') as result",
    [clerkId, `${firstName.toLowerCase()}@example.com`, firstName]
  );
  return rows[0].result as { user_id: string; org_id: string; role: string };
}

/** Runs `sql` in its own transaction as the given Clerk user (or anon). */
export async function asUser<T = RpcResult>(
  db: Client,
  clerkId: string | null,
  sql: string,
  params: unknown[] = []
): Promise<T> {
  await db.query("begin");
  try {
    if (clerkId) {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: clerkId, role: "authenticated" }),
      ]);
    } else {
      await db.query("set local role anon");
    }
    const { rows } = await db.query(sql, params);
    await db.query("commit");
    return (rows[0] ? Object.values(rows[0])[0] : undefined) as T;
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}

export function rpc(db: Client, clerkId: string | null, fn: string, args: unknown[] = []) {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(", ");
  return asUser<RpcResult>(db, clerkId, `select public.${fn}(${placeholders})`, args);
}

export async function productId(db: Client, name: string): Promise<string> {
  const { rows } = await db.query("select id from public.products where name = $1", [name]);
  if (!rows[0]) throw new Error(`No product named ${name}`);
  return rows[0].id;
}

export async function cartContents(db: Client, orgId: string) {
  const { rows } = await db.query(
    `select p.name, ci.quantity
     from public.cart_items ci
     join public.carts c on c.id = ci.cart_id
     join public.products p on p.id = ci.product_id
     where c.org_id = $1
     order by p.name`,
    [orgId]
  );
  return Object.fromEntries(rows.map((r) => [r.name, r.quantity]));
}
