import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserAndOrgId } from "@/lib/supabase/helpers";
import { CheckoutReview } from "@/components/checkout/checkout-review";
import { CheckoutBlocker } from "@/components/checkout/checkout-blocker";

export default async function CheckoutPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const identity = await getUserAndOrgId(userId);

  if (!identity) {
    redirect("/cart");
  }

  const { orgId } = identity;
  const supabase = await createSupabaseServer();

  // Query for a pending order with creator info
  const { data: pendingOrder } = await supabase
    .from("orders")
    .select("*, users(first_name, last_name, clerk_id)")
    .eq("org_id", orgId)
    .eq("status", "pending")
    .limit(1)
    .single();

  if (!pendingOrder) {
    redirect("/cart");
  }

  const expiresAt = new Date(pendingOrder.expires_at!);

  // If expired, transition and redirect
  if (expiresAt <= new Date()) {
    await supabase
      .from("orders")
      .update({ status: "expired", updated_at: new Date().toISOString() })
      .eq("id", pendingOrder.id);

    redirect("/cart");
  }

  // Fetch order items with product images
  const { data: orderItems } = await supabase
    .from("order_items")
    .select("*, products(image_url)")
    .eq("order_id", pendingOrder.id)
    .order("created_at");

  const orderWithItems = {
    id: pendingOrder.id,
    org_id: pendingOrder.org_id,
    created_by: pendingOrder.created_by,
    status: pendingOrder.status,
    total_amount: pendingOrder.total_amount,
    expires_at: pendingOrder.expires_at!,
    created_at: pendingOrder.created_at!,
    updated_at: pendingOrder.updated_at!,
    order_items: orderItems || [],
  };

  const creator = pendingOrder.users as unknown as {
    first_name: string | null;
    last_name: string | null;
    clerk_id: string;
  };

  const isCurrentUser = creator?.clerk_id === userId;

  return (
    <div className="mx-auto max-w-4xl p-8">
      {isCurrentUser ? (
        <CheckoutReview order={orderWithItems} orgId={orgId} />
      ) : (
        <CheckoutBlocker
          checkoutUser={{
            first_name: creator?.first_name ?? null,
            last_name: creator?.last_name ?? null,
          }}
          expiresAt={pendingOrder.expires_at!}
          orgId={orgId}
        />
      )}
    </div>
  );
}
