import { NextResponse } from "next/server";
import { jsonError, withTeam } from "@/lib/api/respond";

export async function GET() {
  return withTeam(async ({ team, supabase }) => {
    const { data: cart, error } = await supabase
      .from("carts")
      .select(
        "id, org_id, locked_by, locked_at, updated_at, locked_by_user:users!carts_locked_by_fkey(first_name, last_name), cart_items(id, product_id, quantity, created_at, products(id, name, description, price, image_url, active))"
      )
      .eq("org_id", team.orgId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!cart) return jsonError("Cart not found.", 404);

    return NextResponse.json({ ...cart, locked_by_me: cart.locked_by === team.userId });
  });
}
