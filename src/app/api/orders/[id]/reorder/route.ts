import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const orgId = await getUserOrgId(userId);

    if (!orgId) {
      return NextResponse.json({ error: "No organization found." }, { status: 404 });
    }

    const { id: orderId } = await params;
    const supabase = await createSupabaseServer();

    // Fetch the order and verify it's paid
    const { data: order } = await supabase
      .from("orders")
      .select("id, status")
      .eq("id", orderId)
      .single();

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (order.status !== "paid") {
      return NextResponse.json({ error: "Only paid orders can be re-ordered." }, { status: 400 });
    }

    // Get or create cart
    let { data: cart } = await supabase
      .from("carts")
      .select("*")
      .eq("org_id", orgId)
      .single();

    if (!cart) {
      const { data: newCart, error } = await supabase
        .from("carts")
        .insert({ org_id: orgId })
        .select()
        .single();

      if (error) {
        return NextResponse.json({ error: `Failed to create cart: ${error.message}` }, { status: 500 });
      }
      cart = newCart;
    }

    // Check cart lock
    if (cart.locked_by) {
      return NextResponse.json({ error: "Cart is locked." }, { status: 423 });
    }

    // Fetch order items
    const { data: orderItems } = await supabase
      .from("order_items")
      .select("product_id, product_name, quantity")
      .eq("order_id", order.id);

    if (!orderItems || orderItems.length === 0) {
      return NextResponse.json({ added: [], skipped: [] });
    }

    // Batch check which products are still active
    const productIds = orderItems.map((item) => item.product_id);
    const { data: products } = await supabase
      .from("products")
      .select("id, active")
      .in("id", productIds);

    const activeProductIds = new Set(
      (products || []).filter((p) => p.active).map((p) => p.id)
    );

    // Fetch existing cart items for merge
    const { data: existingCartItems } = await supabase
      .from("cart_items")
      .select("id, product_id, quantity")
      .eq("cart_id", cart.id);

    const cartItemsByProduct = new Map(
      (existingCartItems || []).map((item) => [item.product_id, item])
    );

    const added: { product_id: string; product_name: string; quantity: number }[] = [];
    const skipped: { product_id: string; product_name: string; reason: string }[] = [];

    for (const item of orderItems) {
      if (!activeProductIds.has(item.product_id)) {
        skipped.push({
          product_id: item.product_id,
          product_name: item.product_name,
          reason: "Product is no longer available",
        });
        continue;
      }

      const existing = cartItemsByProduct.get(item.product_id);

      if (existing) {
        await supabase
          .from("cart_items")
          .update({
            quantity: existing.quantity + item.quantity,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
      } else {
        await supabase
          .from("cart_items")
          .insert({
            cart_id: cart.id,
            product_id: item.product_id,
            quantity: item.quantity,
          });
      }

      added.push({
        product_id: item.product_id,
        product_name: item.product_name,
        quantity: item.quantity,
      });
    }

    return NextResponse.json({ added, skipped });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
