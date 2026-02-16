import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { updateCartItemSchema } from "@/lib/schemas/cart";

async function getCartItemWithCart(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createSupabaseServer>>,
  itemId: string
) {
  // RLS handles org-membership authorization; no explicit user_id check needed
  const { data: cartItem } = await supabase
    .from("cart_items")
    .select("*, carts(*)")
    .eq("id", itemId)
    .single();

  if (!cartItem || !cartItem.carts) {
    return { cartItem: null, cart: null, error: "Cart item not found." };
  }

  const cart = cartItem.carts as { id: string; org_id: string; locked_by: string | null };

  return { cartItem, cart, error: null };
}

async function returnUpdatedCart(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createSupabaseServer>>,
  cartId: string,
  cart: Record<string, unknown>
) {
  const { data: cartItems } = await supabase
    .from("cart_items")
    .select("*, products(*)")
    .eq("cart_id", cartId)
    .order("created_at");

  return NextResponse.json({ ...cart, cart_items: cartItems || [] });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const parsed = updateCartItemSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const supabase = await createSupabaseServer();
    const { cartItem, cart, error } = await getCartItemWithCart(supabase, id);

    if (error || !cartItem || !cart) {
      return NextResponse.json({ error: error || "Cart item not found." }, { status: 404 });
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

    const { quantity } = parsed.data;

    if (quantity === 0) {
      await supabase.from("cart_items").delete().eq("id", id);
    } else {
      await supabase
        .from("cart_items")
        .update({ quantity, updated_at: new Date().toISOString() })
        .eq("id", id);
    }

    return returnUpdatedCart(supabase, cart.id, cart);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { id } = await params;
    const supabase = await createSupabaseServer();
    const { cartItem, cart, error } = await getCartItemWithCart(supabase, id);

    if (error || !cartItem || !cart) {
      return NextResponse.json({ error: error || "Cart item not found." }, { status: 404 });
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

    await supabase.from("cart_items").delete().eq("id", id);

    return returnUpdatedCart(supabase, cart.id, cart);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
