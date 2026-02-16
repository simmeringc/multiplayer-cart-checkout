import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserAndOrgId } from "@/lib/supabase/helpers";
import { toggleCartLockSchema } from "@/lib/schemas/cart";

export async function POST(req: NextRequest) {
  try {
    const { userId: clerkUserId } = await auth();

    if (!clerkUserId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = toggleCartLockSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { locked } = parsed.data;
    const supabase = await createSupabaseServer();

    const ids = await getUserAndOrgId(clerkUserId);

    if (!ids) {
      return NextResponse.json({ error: "No organization found." }, { status: 404 });
    }

    const { userId, orgId } = ids;

    // Get existing cart
    const { data: cart } = await supabase
      .from("carts")
      .select("*")
      .eq("org_id", orgId)
      .single();

    if (!cart) {
      return NextResponse.json({ error: "Cart not found." }, { status: 404 });
    }

    // Update lock state
    const { error: updateError } = await supabase
      .from("carts")
      .update({
        locked_by: locked ? userId : null,
        locked_at: locked ? new Date().toISOString() : null,
      })
      .eq("id", cart.id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    // Fetch updated cart with items
    const { data: updatedCart } = await supabase
      .from("carts")
      .select("*")
      .eq("id", cart.id)
      .single();

    const { data: cartItems } = await supabase
      .from("cart_items")
      .select("*, products(*)")
      .eq("cart_id", cart.id)
      .order("created_at");

    let locked_by_user: { first_name: string | null; last_name: string | null } | null = null;

    if (updatedCart?.locked_by) {
      const { data: lockUser } = await supabase
        .from("users")
        .select("first_name, last_name")
        .eq("id", updatedCart.locked_by)
        .single();

      locked_by_user = lockUser ?? { first_name: "Unknown", last_name: null };
    }

    return NextResponse.json({
      ...updatedCart,
      locked_by_user,
      cart_items: cartItems || [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
