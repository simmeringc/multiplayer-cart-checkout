import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";

export async function GET() {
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

    const { data: orders, error } = await supabase
      .from("orders")
      .select("id, status, total_amount, created_at, created_by, users(first_name, last_name), order_items(id)")
      .eq("org_id", orgId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(orders || []);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
