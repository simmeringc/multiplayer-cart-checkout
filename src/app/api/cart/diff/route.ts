import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, withTeam } from "@/lib/api/respond";
import { computeCartDiff } from "@/lib/cart-diff";

// What changed in the cart since a cancelled checkout's snapshot.
export async function GET(req: NextRequest) {
  return withTeam(async ({ team, supabase }) => {
    const orderId = req.nextUrl.searchParams.get("order_id");
    if (!orderId || !z.uuid().safeParse(orderId).success) {
      return jsonError("order_id is required.", 400);
    }

    const { data: order, error } = await supabase
      .from("orders")
      .select("id, status, order_items(product_id, product_name, product_price, quantity)")
      .eq("id", orderId)
      .eq("org_id", team.orgId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!order || order.status !== "cancelled") {
      return jsonError("Cancelled order not found.", 404);
    }

    const { data: cart, error: cartError } = await supabase
      .from("carts")
      .select("cart_items(product_id, quantity, products(name, price))")
      .eq("org_id", team.orgId)
      .maybeSingle();
    if (cartError) throw new Error(cartError.message);

    const current = (cart?.cart_items ?? []).flatMap((item) =>
      item.products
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

    return NextResponse.json(computeCartDiff(order.id, order.order_items, current));
  });
}
