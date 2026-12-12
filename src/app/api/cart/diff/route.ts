import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { callRpc, jsonError, withTeam } from "@/lib/api/respond";
import { computeCartDiff } from "@/lib/cart-diff";
import { checkDiffEligible, LATEST_WINDOW_MS } from "@/lib/diff-eligibility";

// The latest team checkout can explain a payment to teammates or show
// the shopper what changed during an unpaid checkout.
export async function GET(req: NextRequest) {
  return withTeam(async ({ team, supabase }) => {
    const requested = req.nextUrl.searchParams.get("order_id");
    if (requested !== "latest" && !(requested && z.uuid().safeParse(requested).success)) {
      return jsonError("order_id is required.", 400);
    }

    // Expiry is applied when anyone reads the checkout, so read it first.
    // Otherwise an order past its hold would still look pending here.
    await callRpc(supabase, "get_checkout_status");

    const select =
      "id, status, created_by, created_at, updated_at, expires_at, paid_at, cart_payment, order_items(product_id, product_name, product_price, quantity)";
    const query = supabase.from("orders").select(select).eq("org_id", team.orgId);
    const { data: order, error } =
      requested === "latest"
        ? await query
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : await query.eq("id", requested as string).maybeSingle();
    if (error) throw new Error(error.message);
    // An empty cart notice is a normal result. Preserve errors for invalid direct links.
    if (!order) return requested === "latest" ? NextResponse.json(null) : jsonError("Checkout not found.", 404);
    if (requested === "latest" && order.created_by !== team.userId) {
      if (order.status !== "paid" || !order.cart_payment || !order.paid_at ||
          Date.now() - Date.parse(order.paid_at) > LATEST_WINDOW_MS) {
        return NextResponse.json(null);
      }
      return NextResponse.json({
        ...order.cart_payment,
        order_id: order.id,
        outcome: "paid",
        ended_at: order.paid_at,
      });
    }

    // Once the team has started a newer checkout this list is out of date,
    // whether it was asked for by link or as "latest".
    const { count, error: newerError } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("org_id", team.orgId)
      .gt("created_at", order.created_at);
    if (newerError) throw new Error(newerError.message);
    const hasNewerOrder = (count ?? 0) > 0;
    // An expired order ended when its hold ran out, not when expiry was applied.
    const endedAt = order.status === "expired" ? order.expires_at : order.updated_at;
    const check = checkDiffEligible({
      latest: requested === "latest",
      status: order.status,
      endedAt,
      hasNewerOrder,
      now: Date.now(),
    });
    if (!check.ok) {
      if (requested === "latest" || (hasNewerOrder && check.status === 404)) return NextResponse.json(null);
      return jsonError(check.error, check.status, check.code ? { status: check.code } : {});
    }

    const { data: cart, error: cartError } = await supabase
      .from("carts")
      .select("cart_items(product_id, quantity, products(name, price, active))")
      .eq("org_id", team.orgId)
      .maybeSingle();
    if (cartError) throw new Error(cartError.message);

    // Products that are no longer sold cannot be in a snapshot, so they are
    // not something a teammate added.
    const current = (cart?.cart_items ?? []).flatMap((item) =>
      item.products?.active
        ? [
            {
              product_id: item.product_id,
              product_name: item.products.name,
              product_price: item.products.price,
              quantity: item.quantity,
            },
          ]
        : []
    );

    const { data: edits, error: editsError } = await supabase
      .from("checkout_editors")
      .select("product_id, editor_name")
      .eq("order_id", order.id)
      .order("editor_name");
    if (editsError) throw new Error(editsError.message);

    const diff = computeCartDiff(order.id, order.order_items, current);
    for (const item of diff.items) {
      item.editors = edits.filter(edit => edit.product_id === item.product_id).map(edit => edit.editor_name);
    }
    return NextResponse.json({
      ...diff,
      outcome: order.status === "expired" ? "expired" : "cancelled",
      ended_at: endedAt,
    });
  });
}
