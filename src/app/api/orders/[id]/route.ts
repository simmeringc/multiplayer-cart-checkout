import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, withTeam } from "@/lib/api/respond";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withTeam(async ({ team, supabase }) => {
    if (!z.uuid().safeParse(id).success) return jsonError("Order not found.", 404);

    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, org_id, status, total_amount, created_at, updated_at, paid_at, expires_at, created_by, users:users!orders_created_by_fkey(first_name, last_name), order_items(id, product_id, product_name, product_price, quantity, products(image_url))"
      )
      .eq("id", id)
      .eq("org_id", team.orgId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) return jsonError("Order not found.", 404);
    return NextResponse.json(data);
  });
}
