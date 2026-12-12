import type { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { asUser, cartContents, connect, productId, provision, resetData, rpc } from "./db";

const ALEX = "user_alex";
const SAM = "user_sam";
const OUTSIDER = "user_outsider";

let db: Client;
let cola: string;
let chips: string;
let teamId: string;

async function inviteCode(orgId: string) {
  const { rows } = await db.query("select invite_code from public.organizations where id = $1", [
    orgId,
  ]);
  return rows[0].invite_code as string;
}

beforeAll(async () => {
  db = await connect();
  cola = await productId(db, "Classic Cola");
  chips = await productId(db, "Potato Chips");
});

afterAll(async () => {
  if (!db) return;
  await resetData(db);
  await db.end();
});

// Alex owns the team (admin) and Sam joined it with the invite link.
beforeEach(async () => {
  await resetData(db);
  const alex = await provision(db, ALEX, "Alex");
  await provision(db, SAM, "Sam");
  await provision(db, OUTSIDER, "Olive");
  teamId = alex.org_id;
  expect(await rpc(db, SAM, "join_team", [await inviteCode(teamId)])).toMatchObject({ ok: true });
});

describe("checkout editors", () => {
  it("ignores edits after the deadline even before expiry is processed", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const order = await rpc(db, ALEX, "start_checkout");
    await db.query("update public.orders set expires_at = now() - interval '1 second' where id = $1", [order.order_id]);
    expect(await rpc(db, SAM, "add_to_cart", [chips, 1])).toMatchObject({ ok: true });
    expect(await asUser(db, ALEX, "select count(*)::int from public.checkout_editors")).toBe(0);
  });

  it("records distinct editors including removals only during the hold", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const order = await rpc(db, ALEX, "start_checkout");
    const edits = "select count(*)::int from public.checkout_editors where order_id = $1";
    expect(await asUser(db, ALEX, edits, [order.order_id])).toBe(0);
    await rpc(db, SAM, "add_to_cart", [chips, 1]);
    await rpc(db, SAM, "add_to_cart", [chips, 1]);
    const { rows } = await db.query("select id from public.cart_items where product_id = $1", [cola]);
    await rpc(db, ALEX, "adjust_cart_item", [rows[0].id, -1]);
    expect(await asUser(db, OUTSIDER, edits, [order.order_id])).toBe(0);
    await rpc(db, ALEX, "cancel_checkout", [order.order_id]);
    await rpc(db, ALEX, "add_to_cart", [chips, 1]);
    expect(await asUser(db, SAM, edits, [order.order_id])).toBe(2);
    const next = await rpc(db, SAM, "start_checkout");
    await rpc(db, SAM, "confirm_checkout", [next.order_id]);
    expect(await asUser(db, SAM, edits, [next.order_id])).toBe(0);
  });
});

describe("teams", () => {
  it("resolves only the current shopper's membership from the session", async () => {
    const query = "select to_jsonb(t) from public.current_team() t";
    const alex = await asUser(db, ALEX, query);
    const sam = await asUser(db, SAM, query);
    expect(alex).toMatchObject({ organization_id: teamId, role: "admin" });
    expect(sam).toMatchObject({ organization_id: teamId, role: "member" });
    expect(await asUser(db, "user_unknown", query)).toBeUndefined();
    await expect(asUser(db, null, query)).rejects.toThrow(/permission denied/);
  });

  it("gives every new user a personal team they administer, once", async () => {
    const first = await provision(db, "user_new", "Nia");
    const again = await provision(db, "user_new", "Nia");
    expect(again).toEqual(first);
    expect(first.role).toBe("admin");
    const { rows } = await db.query("select name from public.organizations where id = $1", [
      first.org_id,
    ]);
    expect(rows[0].name).toBe("Nia's team");
  });

  it("moves a joining user and deletes the personal team they left empty", async () => {
    const { rows } = await db.query(
      `select o.name, m.role, (select count(*)::int from public.organizations) as team_count
       from public.organization_members m
       join public.users u on u.id = m.user_id
       join public.organizations o on o.id = m.organization_id
       where u.auth_id = $1`,
      [SAM]
    );
    expect(rows[0]).toMatchObject({ name: "Alex's team", role: "member", team_count: 2 });
  });

  it("promotes a remaining member when the only admin leaves", async () => {
    const olive = await provision(db, OUTSIDER, "Olive");
    await rpc(db, ALEX, "join_team", [await inviteCode(olive.org_id)]);
    const { rows } = await db.query(
      "select m.role from public.organization_members m join public.users u on u.id = m.user_id where u.auth_id = $1",
      [SAM]
    );
    expect(rows[0].role).toBe("admin");
  });

  it("releases the leaver's lock and cancels the checkout they started", async () => {
    await rpc(db, SAM, "add_to_cart", [cola, 1]);
    const started = await rpc(db, SAM, "start_checkout");
    await rpc(db, SAM, "set_cart_lock", [true]);
    const olive = await provision(db, OUTSIDER, "Olive");
    await rpc(db, SAM, "join_team", [await inviteCode(olive.org_id)]);

    const { rows } = await db.query(
      "select (select locked_by from public.carts where org_id = $1) as locked_by, (select status from public.orders where id = $2) as status",
      [teamId, started.order_id]
    );
    expect(rows[0]).toEqual({ locked_by: null, status: "cancelled" });
  });

  it("previews an invite and rejects unknown codes", async () => {
    const code = await inviteCode(teamId);
    expect(await rpc(db, OUTSIDER, "get_invite", [code])).toMatchObject({
      ok: true,
      team_name: "Alex's team",
      member_count: 2,
      already_member: false,
    });
    expect(await rpc(db, SAM, "get_invite", [code])).toMatchObject({ already_member: true });
    expect(await rpc(db, SAM, "get_invite", ["nope"])).toEqual({ error: "invite_not_found" });
    expect(await rpc(db, SAM, "join_team", ["nope"])).toEqual({ error: "invite_not_found" });
  });

  it("rejects callers who have not been provisioned", async () => {
    expect(await rpc(db, "user_unknown", "add_to_cart", [cola, 1])).toEqual({
      error: "not_a_member",
    });
  });
});

describe("shared cart", () => {
  it("merges quantities when teammates add the same product", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 2]);
    await rpc(db, SAM, "add_to_cart", [cola, 3]);
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 5 });
  });

  it("validates quantities and removes an item set to zero", async () => {
    expect(await rpc(db, ALEX, "add_to_cart", [cola, 0])).toEqual({ error: "invalid_quantity" });
    await rpc(db, ALEX, "add_to_cart", [cola, 2]);
    const { rows } = await db.query("select id from public.cart_items");
    expect(await rpc(db, SAM, "set_cart_item_quantity", [rows[0].id, 7])).toEqual({ ok: true });
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 7 });
    expect(await rpc(db, SAM, "set_cart_item_quantity", [rows[0].id, 0])).toEqual({ ok: true });
    expect(await cartContents(db, teamId)).toEqual({});
  });

  it("adds up +/- presses from teammates at the same moment", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 3]);
    const { rows } = await db.query("select id from public.cart_items");
    const other = await connect();
    try {
      const results = await Promise.all([
        rpc(db, ALEX, "adjust_cart_item", [rows[0].id, 1]),
        rpc(other, SAM, "adjust_cart_item", [rows[0].id, 1]),
      ]);
      expect(results.every((r) => r.ok)).toBe(true);
    } finally {
      await other.end();
    }
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 5 });
    expect(await rpc(db, SAM, "adjust_cart_item", [rows[0].id, 0])).toEqual({
      error: "invalid_quantity",
    });
    expect(await rpc(db, OUTSIDER, "adjust_cart_item", [rows[0].id, 1])).toEqual({
      error: "item_not_found",
    });
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 5 });
    expect(await rpc(db, SAM, "adjust_cart_item", [rows[0].id, -5])).toMatchObject({ ok: true });
    expect(await cartContents(db, teamId)).toEqual({});
  });

  it("refuses quantity changes from others while the cart is locked", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const { rows } = await db.query("select id from public.cart_items");
    await rpc(db, ALEX, "set_cart_lock", [true]);
    expect(await rpc(db, SAM, "adjust_cart_item", [rows[0].id, 1])).toMatchObject({
      error: "cart_locked",
    });
    expect(await rpc(db, ALEX, "adjust_cart_item", [rows[0].id, 1])).toMatchObject({ ok: true });
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 2 });
  });

  it("shows teammates names but never their email or auth id", async () => {
    await expect(asUser(db, SAM, "select first_name from public.users")).resolves.toBeDefined();
    await expect(asUser(db, SAM, "select email from public.users")).rejects.toThrow(/permission denied/);
    await expect(asUser(db, SAM, "select auth_id from public.users")).rejects.toThrow(/permission denied/);
  });

  it("lets only team members use the team's presence channel", async () => {
    // Announce and read back as each caller, then roll back so no row stays.
    async function presence(authId: string | null) {
      const topic = `team:${teamId}`;
      await db.query("begin");
      try {
        await db.query(authId ? "set local role authenticated" : "set local role anon");
        if (authId) {
          await db.query("select set_config('request.jwt.claims', $1, true)", [
            JSON.stringify({ sub: authId, role: "authenticated" }),
          ]);
        }
        await db.query("select set_config('realtime.topic', $1, true)", [topic]);
        const canRead = async () =>
          (await db.query("select count(*)::int as n from realtime.messages where topic = $1", [topic]))
            .rows[0].n;
        await db.query("savepoint s");
        let wrote = true;
        try {
          await db.query(
            "insert into realtime.messages (topic, extension, payload, event, private) values ($1, 'presence', '{}', 'probe', true)",
            [topic]
          );
        } catch {
          wrote = false;
          await db.query("rollback to savepoint s");
        }
        const read = await canRead().catch(() => 0);
        return { wrote, read };
      } finally {
        await db.query("rollback");
      }
    }
    expect(await presence(SAM)).toEqual({ wrote: true, read: 1 });
    expect(await presence(OUTSIDER)).toEqual({ wrote: false, read: 0 });
    expect(await presence(null)).toEqual({ wrote: false, read: 0 });
  });

  it("names people without a name by their email, minus any +tag", async () => {
    const { rows } = await db.query(
      "select public.provision_user('user_noname', 'nia+demo@example.com', '', '') as result"
    );
    const { rows: named } = await db.query(
      "select u.first_name, o.name from public.users u join public.organization_members m on m.user_id = u.id join public.organizations o on o.id = m.organization_id where o.id = $1",
      [rows[0].result.org_id]
    );
    expect(named[0]).toEqual({ first_name: "nia", name: "nia's team" });
  });

  it("bumps the cart row on every write so one Realtime subscription sees it", async () => {
    const before = await db.query("select updated_at from public.carts where org_id = $1", [teamId]);
    await rpc(db, SAM, "add_to_cart", [cola, 1]);
    const after = await db.query("select updated_at from public.carts where org_id = $1", [teamId]);
    expect(after.rows[0].updated_at.getTime()).toBeGreaterThan(
      before.rows[0].updated_at.getTime()
    );
  });

  it("only lets the lock holder edit a locked cart", async () => {
    expect(await rpc(db, SAM, "set_cart_lock", [true])).toEqual({ ok: true });
    expect(await rpc(db, ALEX, "add_to_cart", [cola, 1])).toEqual({
      error: "cart_locked",
      locked_by_name: "Sam Demo",
    });
    expect(await rpc(db, ALEX, "set_cart_lock", [true])).toMatchObject({ error: "cart_locked" });
    expect(await rpc(db, SAM, "add_to_cart", [cola, 1])).toEqual({ ok: true });
    expect(await rpc(db, ALEX, "start_checkout")).toMatchObject({ error: "cart_locked" });
    expect(await rpc(db, SAM, "start_checkout")).toMatchObject({ ok: true });
  });

  it("lets only the lock holder or an admin unlock", async () => {
    await rpc(db, ALEX, "set_cart_lock", [true]);
    expect(await rpc(db, SAM, "set_cart_lock", [false])).toMatchObject({
      error: "not_lock_holder",
    });
    await rpc(db, ALEX, "set_cart_lock", [false]);
    await rpc(db, SAM, "set_cart_lock", [true]);
    expect(await rpc(db, ALEX, "set_cart_lock", [false])).toEqual({ ok: true });
  });

  it("blocks direct table writes and anonymous calls", async () => {
    await expect(
      asUser(db, ALEX, "insert into public.cart_items (cart_id, product_id, quantity) select id, $1, 1 from public.carts", [cola])
    ).rejects.toThrow(/row-level security/);
    await expect(rpc(db, null, "add_to_cart", [cola, 1])).rejects.toThrow(/permission denied/);
    await expect(rpc(db, ALEX, "provision_user", ["x", "x@example.com", "X", "Y"])).rejects.toThrow(
      /permission denied/
    );
  });

  it("keeps each team's cart and orders private", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const started = await rpc(db, ALEX, "start_checkout");
    const seen = await asUser<number>(
      db,
      OUTSIDER,
      "select (select count(*) from public.cart_items) + (select count(*) from public.orders) + (select count(*) from public.users where id <> public.current_app_user_id())"
    );
    expect(Number(seen)).toBe(0);
    expect(
      Number(await asUser<number>(db, OUTSIDER, "select count(*) from public.order_items"))
    ).toBe(0);
    expect(Number(await asUser<number>(db, null, "select count(*) from public.order_items"))).toBe(0);
    expect(await rpc(db, OUTSIDER, "confirm_checkout", [started.order_id])).toEqual({
      error: "order_not_found",
    });
  });
});

describe("checkout", () => {
  it("refuses to check out an empty cart", async () => {
    expect(await rpc(db, ALEX, "start_checkout")).toEqual({ error: "cart_empty" });
  });

  it("allows one checkout per team and names who started it", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 2]);
    const started = await rpc(db, ALEX, "start_checkout");
    expect(started).toMatchObject({ ok: true });
    expect(await rpc(db, SAM, "start_checkout")).toMatchObject({
      error: "checkout_in_progress",
      order_id: started.order_id,
      created_by_name: "Alex Demo",
    });
    expect(await rpc(db, SAM, "get_checkout_status")).toMatchObject({
      active: true,
      order: { id: started.order_id, is_mine: false, total_amount: 300 },
    });
  });

  it("lets exactly one of two simultaneous checkouts win", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const other = await connect();
    try {
      const results = await Promise.all([
        rpc(db, ALEX, "start_checkout"),
        rpc(other, SAM, "start_checkout"),
      ]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect(results.filter((r) => r.error === "checkout_in_progress")).toHaveLength(1);
    } finally {
      await other.end();
    }
  });

  it("snapshots names and prices at checkout time", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 2]);
    const started = await rpc(db, ALEX, "start_checkout");
    await db.query("update public.products set price = 999 where id = $1", [cola]);
    try {
      const { rows } = await db.query(
        "select product_name, product_price, quantity from public.order_items where order_id = $1",
        [started.order_id]
      );
      expect(rows).toEqual([{ product_name: "Classic Cola", product_price: 150, quantity: 2 }]);
    } finally {
      await db.query("update public.products set price = 150 where id = $1", [cola]);
    }
  });

  it("shows teammates only the quantities payment removed, even after later edits", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 2]);
    await rpc(db, ALEX, "add_to_cart", [chips, 3]);
    const started = await rpc(db, ALEX, "start_checkout");
    const read = (user: string) => asUser(db, user,
      "select cart_payment from public.orders where id = $1", [started.order_id]);
    expect(await read(SAM)).toBeNull();
    await rpc(db, SAM, "add_to_cart", [cola, 1]);
    await rpc(db, ALEX, "confirm_checkout", [started.order_id]);
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 1 });
    await rpc(db, SAM, "add_to_cart", [chips, 5]);
    expect(await read(SAM)).toEqual({
      shopper: "Alex Demo",
      items: [
        { id: cola, name: "Classic Cola", before: 3, removed: 2 },
        { id: chips, name: "Potato Chips", before: 3, removed: 3 },
      ],
    });
    expect(await read(OUTSIDER)).toBeUndefined();
  });

  it("removes only the snapshotted quantities when paid", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 2]);
    const started = await rpc(db, ALEX, "start_checkout");
    // Sam keeps shopping while Alex is paying.
    await rpc(db, SAM, "add_to_cart", [cola, 1]);
    await rpc(db, SAM, "add_to_cart", [chips, 3]);
    expect(await rpc(db, ALEX, "confirm_checkout", [started.order_id])).toMatchObject({ ok: true });
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 1, "Potato Chips": 3 });
  });

  it("handles items removed or reduced during checkout", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 3]);
    await rpc(db, ALEX, "add_to_cart", [chips, 1]);
    const started = await rpc(db, ALEX, "start_checkout");
    const { rows } = await db.query(
      "select ci.id, p.name from public.cart_items ci join public.products p on p.id = ci.product_id"
    );
    const byName = Object.fromEntries(rows.map((r) => [r.name, r.id]));
    await rpc(db, SAM, "set_cart_item_quantity", [byName["Classic Cola"], 1]);
    await rpc(db, SAM, "set_cart_item_quantity", [byName["Potato Chips"], 0]);
    expect(await rpc(db, ALEX, "confirm_checkout", [started.order_id])).toMatchObject({ ok: true });
    expect(await cartContents(db, teamId)).toEqual({});
    expect(await asUser(db, SAM, "select cart_payment->'items' from public.orders where id = $1",
      [started.order_id])).toEqual([{ id: cola, name: "Classic Cola", before: 1, removed: 1 }]);
  });

  it("lets teammates read the frozen snapshot, and nobody outside the team", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 4]);
    await rpc(db, ALEX, "add_to_cart", [chips, 3]);
    const started = await rpc(db, ALEX, "start_checkout");
    // Sam keeps shopping; the snapshot must not move.
    await rpc(db, SAM, "add_to_cart", [cola, 2]);

    const readItems = `select coalesce(jsonb_agg(jsonb_build_array(product_name, product_price, quantity) order by product_name), '[]'::jsonb)
      from public.order_items where order_id = $1`;
    const sees = (user: string) => asUser<unknown[]>(db, user, readItems, [started.order_id]);
    expect(await sees(SAM)).toEqual([
      ["Classic Cola", 150, 4],
      ["Potato Chips", 125, 3],
    ]);
    expect(await sees(ALEX)).toEqual(await sees(SAM));
    expect(await sees(OUTSIDER)).toEqual([]);
    expect(await rpc(db, SAM, "get_checkout_status")).toMatchObject({
      active: true,
      order: { id: started.order_id, is_mine: false, total_amount: 975 },
    });
  });

  it("does not let an admin pay for a teammate's checkout", async () => {
    await rpc(db, SAM, "add_to_cart", [cola, 1]);
    const started = await rpc(db, SAM, "start_checkout");
    expect(await rpc(db, ALEX, "confirm_checkout", [started.order_id])).toEqual({
      error: "not_checkout_owner",
    });
    const { rows } = await db.query("select status from public.orders where id = $1", [
      started.order_id,
    ]);
    expect(rows[0].status).toBe("pending");
  });

  it("only lets the shopper who started it pay, and only once", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const started = await rpc(db, ALEX, "start_checkout");
    expect(await rpc(db, SAM, "confirm_checkout", [started.order_id])).toEqual({
      error: "not_checkout_owner",
    });
    expect(await rpc(db, ALEX, "confirm_checkout", [started.order_id])).toMatchObject({ ok: true });
    expect(await rpc(db, ALEX, "confirm_checkout", [started.order_id])).toEqual({
      error: "checkout_not_pending",
      status: "paid",
    });
    const { rows } = await db.query("select status, paid_at from public.orders where id = $1", [
      started.order_id,
    ]);
    expect(rows[0].status).toBe("paid");
    expect(rows[0].paid_at).toBeInstanceOf(Date);
  });

  it("expires a checkout after five minutes and frees the team to start again", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const started = await rpc(db, ALEX, "start_checkout");
    const { rows } = await db.query(
      "select expires_at - created_at as window from public.orders where id = $1",
      [started.order_id]
    );
    expect(rows[0].window).toMatchObject({ minutes: 5 });

    await db.query("update public.orders set expires_at = now() - interval '1 second'");
    expect(await rpc(db, ALEX, "confirm_checkout", [started.order_id])).toEqual({
      error: "checkout_expired",
    });
    expect(await rpc(db, SAM, "get_checkout_status")).toEqual({ active: false });
    expect(await rpc(db, SAM, "start_checkout")).toMatchObject({ ok: true });
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 1 });
  });

  it("lets the shopper or an admin cancel, and records who did", async () => {
    await rpc(db, SAM, "add_to_cart", [cola, 1]);
    const started = await rpc(db, SAM, "start_checkout");
    expect(await rpc(db, ALEX, "cancel_checkout", [started.order_id])).toMatchObject({ ok: true });
    const { rows } = await db.query(
      "select o.status, u.auth_id from public.orders o join public.users u on u.id = o.cancelled_by where o.id = $1",
      [started.order_id]
    );
    expect(rows[0]).toEqual({ status: "cancelled", auth_id: ALEX });
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 1 });

    const again = await rpc(db, ALEX, "start_checkout");
    expect(await rpc(db, SAM, "cancel_checkout", [again.order_id])).toEqual({
      error: "not_checkout_owner",
    });
  });
});

describe("checking out again after a cancel or expiry", () => {
  const snapshotOf = async (orderId: unknown) => {
    const { rows } = await db.query(
      "select product_name as name, quantity from public.order_items where order_id = $1 order by product_name",
      [orderId]
    );
    return rows;
  };

  it("takes a fresh snapshot of the live cart and never restores the old one", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 2]);
    const first = await rpc(db, ALEX, "start_checkout");
    const firstSnapshot = await snapshotOf(first.order_id);
    expect(await rpc(db, ALEX, "cancel_checkout", [first.order_id])).toMatchObject({ ok: true });

    // The cart is the same shared cart, and teammates keep editing it.
    await rpc(db, SAM, "add_to_cart", [chips, 3]);
    await rpc(db, SAM, "add_to_cart", [cola, 1]);

    const second = await rpc(db, ALEX, "start_checkout");
    expect(second).toMatchObject({ ok: true });
    expect(second.order_id).not.toBe(first.order_id);
    expect(await snapshotOf(second.order_id)).toEqual([
      { name: "Classic Cola", quantity: 3 },
      { name: "Potato Chips", quantity: 3 },
    ]);

    // The first snapshot is untouched history, not an active checkout.
    expect(await snapshotOf(first.order_id)).toEqual(firstSnapshot);
    const { rows } = await db.query("select id, status from public.orders order by created_at");
    expect(rows).toEqual([
      { id: first.order_id, status: "cancelled" },
      { id: second.order_id, status: "pending" },
    ]);
    expect(await rpc(db, ALEX, "confirm_checkout", [first.order_id])).toEqual({
      error: "checkout_not_pending",
      status: "cancelled",
    });
  });

  it("starts again after an expiry, from the cart as it is now", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const first = await rpc(db, ALEX, "start_checkout");
    await db.query("update public.orders set expires_at = now() - interval '1 second'");
    await rpc(db, SAM, "add_to_cart", [chips, 2]);

    const second = await rpc(db, ALEX, "start_checkout");
    expect(second).toMatchObject({ ok: true });
    expect(await snapshotOf(second.order_id)).toEqual([
      { name: "Classic Cola", quantity: 1 },
      { name: "Potato Chips", quantity: 2 },
    ]);
    const { rows } = await db.query("select status from public.orders where id = $1", [
      first.order_id,
    ]);
    expect(rows[0].status).toBe("expired");
  });

  it("still allows one active checkout per team, and respects the cart lock", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const first = await rpc(db, ALEX, "start_checkout");
    await rpc(db, ALEX, "cancel_checkout", [first.order_id]);

    expect(await rpc(db, SAM, "set_cart_lock", [true])).toMatchObject({ ok: true });
    expect(await rpc(db, ALEX, "start_checkout")).toMatchObject({ error: "cart_locked" });
    await rpc(db, SAM, "set_cart_lock", [false]);

    expect(await rpc(db, SAM, "start_checkout")).toMatchObject({ ok: true });
    expect(await rpc(db, ALEX, "start_checkout")).toMatchObject({
      error: "checkout_in_progress",
    });
  });
});

describe("checkout edge cases", () => {
  it("refuses to snapshot a cart that holds a product no longer sold, and says which", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    await rpc(db, ALEX, "add_to_cart", [chips, 1]);
    await db.query("update public.products set active = false where id = $1", [chips]);
    try {
      expect(await rpc(db, ALEX, "start_checkout")).toEqual({
        error: "cart_has_retired_products",
        product_names: ["Potato Chips"],
      });
      expect(Number((await db.query("select count(*) from public.orders")).rows[0].count)).toBe(0);
    } finally {
      await db.query("update public.products set active = true");
    }
  });

  it("lets the shopper pay even if a teammate locks the cart meanwhile", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 2]);
    const started = await rpc(db, ALEX, "start_checkout");
    await rpc(db, SAM, "add_to_cart", [chips, 1]);
    expect(await rpc(db, SAM, "set_cart_lock", [true])).toMatchObject({ ok: true });
    expect(await rpc(db, ALEX, "confirm_checkout", [started.order_id])).toMatchObject({ ok: true });
    expect(await cartContents(db, teamId)).toEqual({ "Potato Chips": 1 });
  });
});

describe("reorder", () => {
  it("merges a paid order back into the cart and skips retired products", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 2]);
    await rpc(db, ALEX, "add_to_cart", [chips, 1]);
    const started = await rpc(db, ALEX, "start_checkout");
    await rpc(db, ALEX, "confirm_checkout", [started.order_id]);
    await rpc(db, SAM, "add_to_cart", [cola, 1]);
    await db.query("update public.products set active = false where id = $1", [chips]);

    const result = await rpc(db, SAM, "reorder", [started.order_id]);
    expect(result).toMatchObject({
      ok: true,
      added: [{ product_name: "Classic Cola", quantity: 2 }],
      skipped: [{ product_name: "Potato Chips" }],
    });
    expect(await cartContents(db, teamId)).toEqual({ "Classic Cola": 3 });
  });

  it("only reorders paid orders", async () => {
    await rpc(db, ALEX, "add_to_cart", [cola, 1]);
    const started = await rpc(db, ALEX, "start_checkout");
    expect(await rpc(db, ALEX, "reorder", [started.order_id])).toEqual({
      error: "order_not_paid",
    });
  });
});
