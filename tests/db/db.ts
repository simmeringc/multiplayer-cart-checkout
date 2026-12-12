import { Client } from "pg";

export type RpcResult = Record<string, unknown> & { ok?: boolean; error?: string };

export async function connect(): Promise<Client> {
  // Never inherit DATABASE_URL or default to the demo stack.
  const client = new Client({
    host: "127.0.0.1", port: 56322, database: "postgres", user: "postgres", password: "postgres",
  });
  await client.connect();
  try {
    await requireDisposableStack(client);
    return client;
  } catch (error) {
    await client.end();
    throw error;
  }
}

async function requireDisposableStack(db: Client) {
  const { rows } = await db.query("select to_regnamespace('cart_checkout_disposable_test') is not null as disposable");
  if (rows[0]?.disposable !== true) {
    throw new Error("Refusing to clear an unmarked database. Run npm run test:db:setup.");
  }
}

/** Removes everything except the product catalog. */
export async function resetData(db: Client) {
  await requireDisposableStack(db);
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
