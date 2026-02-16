import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";
import { addToCartSchema } from "@/lib/schemas/cart";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = addToCartSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { productId, quantity } = parsed.data;
    const supabase = await createSupabaseServer();

    const orgId = await getUserOrgId(userId);

    if (!orgId) {
      return NextResponse.json({ error: "No organization found." }, { status: 404 });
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
      const { data: lockUser } = await supabase
        .from("users")
        .select("first_name, last_name")
        .eq("id", cart.locked_by)
        .single();

      const name = lockUser
        ? `${lockUser.first_name || ""} ${lockUser.last_name || ""}`.trim()
        : "another user";

      return NextResponse.json(
        { error: `Cart is locked by ${name}.` },
        { status: 423 }
      );
    }

    // Check product exists and is active
    const { data: product } = await supabase
      .from("products")
      .select("id")
      .eq("id", productId)
      .eq("active", true)
      .single();

    if (!product) {
      return NextResponse.json({ error: "Product not found or inactive." }, { status: 404 });
    }

    // Check if product already in cart
    const { data: existingItem } = await supabase
      .from("cart_items")
      .select("id, quantity")
      .eq("cart_id", cart.id)
      .eq("product_id", productId)
      .single();

    if (existingItem) {
      await supabase
        .from("cart_items")
        .update({ quantity: existingItem.quantity + quantity, updated_at: new Date().toISOString() })
        .eq("id", existingItem.id);
    } else {
      const { error: insertError } = await supabase
        .from("cart_items")
        .insert({ cart_id: cart.id, product_id: productId, quantity });

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }
    }

    // Return updated cart with items
    const { data: cartItems } = await supabase
      .from("cart_items")
      .select("*, products(*)")
      .eq("cart_id", cart.id)
      .order("created_at");

    return NextResponse.json({ ...cart, cart_items: cartItems || [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
