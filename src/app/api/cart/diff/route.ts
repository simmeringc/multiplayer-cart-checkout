import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { callRpc, jsonError, withTeam } from "@/lib/api/respond";
import { computeCartDiff } from "@/lib/cart-diff";

const DAY_MS = 24 * 60 * 60 * 1000;

// What changed in the cart since a cancelled or expired checkout's snapshot.
// `order_id=latest` means the caller's own most recent checkout, if it ended
// without payment in the last day. A paid or pending checkout has no diff.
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
      "id, status, created_by, updated_at, order_items(product_id, product_name, product_price, quantity)";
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
    if (order.status === "pending" || order.status === "paid") {
      // 409 for an explicit id so the page can tell this from a missing order.
      return jsonError(
        order.status === "paid" ? "This checkout was paid." : "This checkout is still open.",
        requested === "latest" ? 404 : 409,
        { status: order.status }
      );
    }
    if (
      requested === "latest" &&
      Date.now() - new Date(order.updated_at).getTime() > DAY_MS
    ) {
      return jsonError("Checkout not found.", 404);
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

    return NextResponse.json({
      ...computeCartDiff(order.id, order.order_items, current),
      outcome: order.status === "expired" ? "expired" : "cancelled",
      ended_at: order.updated_at,
    });
  });
}
