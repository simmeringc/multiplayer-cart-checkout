import { NextResponse } from "next/server";
import { withTeam } from "@/lib/api/respond";

export async function GET() {
  return withTeam(async ({ team, supabase }) => {
    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, status, total_amount, created_at, created_by, users:users!orders_created_by_fkey(first_name, last_name), order_items(quantity)"
      )
      .eq("org_id", team.orgId)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);
    return NextResponse.json(data);
  });
}
