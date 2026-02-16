import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";

async function getOrCreateCart(supabase: Awaited<ReturnType<typeof createSupabaseServer>>, orgId: string) {
  const { data: cart } = await supabase
    .from("carts")
    .select("*")
    .eq("org_id", orgId)
    .single();

  if (cart) return cart;

  const { data: newCart, error } = await supabase
    .from("carts")
    .insert({ org_id: orgId })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create cart: ${error.message}`);
  }

  return newCart;
}

export async function GET() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const supabase = await createSupabaseServer();
    const orgId = await getUserOrgId(userId);

    if (!orgId) {
      return NextResponse.json({ error: "No organization found." }, { status: 404 });
    }

    const cart = await getOrCreateCart(supabase, orgId);

    const { data: cartItems, error } = await supabase
      .from("cart_items")
      .select("*, products(*)")
      .eq("cart_id", cart.id)
      .order("created_at");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let locked_by_user: { first_name: string | null; last_name: string | null } | null = null;

    if (cart.locked_by) {
      const { data: lockUser } = await supabase
        .from("users")
        .select("first_name, last_name")
        .eq("id", cart.locked_by)
        .single();

      locked_by_user = lockUser ?? { first_name: "Unknown", last_name: null };
    }

    return NextResponse.json({ ...cart, locked_by_user, cart_items: cartItems || [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
