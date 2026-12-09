import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { callRpc, jsonError, withTeam } from "@/lib/api/respond";
import { computeCartDiff } from "@/lib/cart-diff";
import { checkDiffEligible } from "@/lib/diff-eligibility";

// What changed in the cart since a cancelled or expired checkout's snapshot.
// `order_id=latest` means the caller's own most recent checkout, if it ended
// without payment in the last hour and no newer checkout has started. A paid
// or pending checkout has no diff.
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
      "id, status, created_by, created_at, updated_at, order_items(product_id, product_name, product_price, quantity)";
    const query = supabase.from("orders").select(select).eq("org_id", team.orgId);
    const { data: order, error } =
      requested === "latest"
        ? await query
            .eq("created_by", team.userId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : await query.eq("id", requested as string).maybeSingle();
    if (error) throw new Error(error.message);
    if (!order) return jsonError("Checkout not found.", 404);
    let hasNewerOrder = false;
    if (requested === "latest") {
      const { count, error: newerError } = await supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("org_id", team.orgId)
        .gt("created_at", order.created_at);
      if (newerError) throw new Error(newerError.message);
      hasNewerOrder = (count ?? 0) > 0;
    }
    const check = checkDiffEligible({
      latest: requested === "latest",
      status: order.status,
      endedAt: order.updated_at,
      hasNewerOrder,
      now: Date.now(),
    });
    if (!check.ok) return jsonError(check.error, check.status, check.code ? { status: check.code } : {});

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

    return NextResponse.json({
      ...computeCartDiff(order.id, order.order_items, current),
      outcome: order.status === "expired" ? "expired" : "cancelled",
      ended_at: order.updated_at,
    });
  });
}
