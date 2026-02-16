import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";

// GET: Check the current checkout state for the org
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

    // Query for a pending order with creator info
    const { data: pendingOrder } = await supabase
      .from("orders")
      .select("id, created_by, expires_at, total_amount, users(first_name, last_name)")
      .eq("org_id", orgId)
      .eq("status", "pending")
      .limit(1)
      .single();

    if (!pendingOrder) {
      return NextResponse.json({ active: false });
    }

    const expiresAt = new Date(pendingOrder.expires_at!);

    // Check if expired
    if (expiresAt <= new Date()) {
      // Transition to expired
      await supabase
        .from("orders")
        .update({ status: "expired", updated_at: new Date().toISOString() })
        .eq("id", pendingOrder.id);

      return NextResponse.json({ active: false });
    }

    const user = pendingOrder.users as unknown as { first_name: string | null; last_name: string | null };

    return NextResponse.json({
      active: true,
      order: {
        id: pendingOrder.id,
        created_by: pendingOrder.created_by,
        expires_at: pendingOrder.expires_at,
        total_amount: pendingOrder.total_amount,
      },
      user: {
        first_name: user?.first_name ?? null,
        last_name: user?.last_name ?? null,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
