import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";
import type { CartDiffItem, CartDiffResponse } from "@/lib/schemas/cart-diff";

export async function GET(req: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const orgId = await getUserOrgId(userId);

    if (!orgId) {
      return NextResponse.json({ error: "No organization found." }, { status: 404 });
    }

    const orderId = req.nextUrl.searchParams.get("order_id");

    if (!orderId) {
      return NextResponse.json({ error: "order_id query parameter is required." }, { status: 400 });
    }

    const supabase = await createSupabaseServer();

    // Look up the specific cancelled order
    const { data: order } = await supabase
      .from("orders")
      .select("id, org_id, status")
      .eq("id", orderId)
      .single();

    if (!order || order.org_id !== orgId || order.status !== "cancelled") {
      return NextResponse.json({ error: "Cancelled order not found." }, { status: 404 });
    }

    // Fetch the order snapshot items
    const { data: orderItems } = await supabase
      .from("order_items")
      .select("product_id, product_name, product_price, quantity")
      .eq("order_id", order.id);

    // Fetch current cart items with product details
    const { data: cart } = await supabase
      .from("carts")
      .select("id")
      .eq("org_id", orgId)
      .single();

    let currentCartItems: { product_id: string; quantity: number; products: { name: string; price: number } }[] = [];

    if (cart) {
      const { data: items } = await supabase
        .from("cart_items")
        .select("product_id, quantity, products(name, price)")
        .eq("cart_id", cart.id);

      currentCartItems = ((items ?? []) as unknown as typeof currentCartItems);
    }

    // Build maps
    const snapshotMap = new Map<string, { product_name: string; product_price: number; quantity: number }>();
    for (const item of orderItems ?? []) {
      snapshotMap.set(item.product_id, {
        product_name: item.product_name,
        product_price: item.product_price,
        quantity: item.quantity,
      });
    }

    const currentMap = new Map<string, { product_name: string; product_price: number; quantity: number }>();
    for (const item of currentCartItems) {
      currentMap.set(item.product_id, {
        product_name: item.products.name,
        product_price: item.products.price,
        quantity: item.quantity,
      });
    }

    // Compute diff
    const allProductIds = new Set([...snapshotMap.keys(), ...currentMap.keys()]);
    const diffItems: CartDiffItem[] = [];
    const summary = { added: 0, removed: 0, increased: 0, decreased: 0, unchanged: 0, price_changed: 0 };

    for (const productId of allProductIds) {
      const snapshot = snapshotMap.get(productId);
      const current = currentMap.get(productId);

      let status: CartDiffItem["status"];
      let product_name: string;
      let product_price: number;
      let snapshot_price: number;
      let current_price: number;
      let snapshot_quantity: number;
      let current_quantity: number;

      if (!snapshot && current) {
        status = "added";
        product_name = current.product_name;
        product_price = current.product_price;
        snapshot_price = 0;
        current_price = current.product_price;
        snapshot_quantity = 0;
        current_quantity = current.quantity;
      } else if (snapshot && !current) {
        status = "removed";
        product_name = snapshot.product_name;
        product_price = snapshot.product_price;
        snapshot_price = snapshot.product_price;
        current_price = 0;
        snapshot_quantity = snapshot.quantity;
        current_quantity = 0;
      } else if (snapshot && current) {
        product_name = current.product_name;
        product_price = current.product_price;
        snapshot_price = snapshot.product_price;
        current_price = current.product_price;
        snapshot_quantity = snapshot.quantity;
        current_quantity = current.quantity;

        if (current.quantity > snapshot.quantity) {
          status = "increased";
        } else if (current.quantity < snapshot.quantity) {
          status = "decreased";
        } else {
          status = "unchanged";
        }
      } else {
        continue;
      }

      const price_changed = snapshot_price !== 0 && current_price !== 0 && snapshot_price !== current_price;
      if (price_changed) summary.price_changed++;

      // If price changed but quantity didn't, still mark as unchanged for qty status
      // but the price_changed flag will trigger UI display
      summary[status]++;
      diffItems.push({
        product_id: productId,
        product_name,
        product_price,
        snapshot_price,
        current_price,
        snapshot_quantity,
        current_quantity,
        status,
        price_changed,
      });
    }

    const response: CartDiffResponse = {
      order_id: order.id,
      summary,
      items: diffItems,
    };

    return NextResponse.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
