import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";

// POST: Simulate payment and complete the order
export async function POST() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const orgId = await getUserOrgId(userId);

    if (!orgId) {
      return NextResponse.json({ error: "No organization found." }, { status: 404 });
    }

    const supabase = await createSupabaseServer();

    // Find the active pending order for this org
    const { data: pendingOrder } = await supabase
      .from("orders")
      .select("id, status, total_amount, expires_at")
      .eq("org_id", orgId)
      .eq("status", "pending")
      .limit(1)
      .single();

    if (!pendingOrder) {
      return NextResponse.json({ error: "No pending order found." }, { status: 400 });
    }

    // Check if the pending order has expired
    const expiresAt = new Date(pendingOrder.expires_at!);
    if (expiresAt <= new Date()) {
      // Transition to expired
      await supabase
        .from("orders")
        .update({ status: "expired", updated_at: new Date().toISOString() })
        .eq("id", pendingOrder.id);

      return NextResponse.json({ error: "Checkout has expired." }, { status: 400 });
    }

    // Update order status to paid
    const { data: updatedOrder, error: updateError } = await supabase
      .from("orders")
      .update({ status: "paid", updated_at: new Date().toISOString() })
      .eq("id", pendingOrder.id)
      .select("id, status, total_amount")
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    // Clear the org's cart items
    const { data: cart } = await supabase
      .from("carts")
      .select("id")
      .eq("org_id", orgId)
      .single();

    if (cart) {
      await supabase
        .from("cart_items")
        .delete()
        .eq("cart_id", cart.id);
    }

    return NextResponse.json({
      success: true,
      order: {
        id: updatedOrder.id,
        status: updatedOrder.status,
        total_amount: updatedOrder.total_amount,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
