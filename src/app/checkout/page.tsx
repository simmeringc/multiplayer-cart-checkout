import { redirect } from "next/navigation";
import { getTeamContext } from "@/lib/team/context";
import { createSupabaseServer } from "@/lib/supabase/server";
import { callRpc } from "@/lib/api/respond";
import type { CheckoutStatusResponse } from "@/lib/schemas/checkout";
import { CheckoutReview } from "@/components/checkout/checkout-review";
import { CheckoutBlocker } from "@/components/checkout/checkout-blocker";

export default async function CheckoutPage() {
  const team = await getTeamContext();
  if (!team) redirect("/sign-in");

  const supabase = createSupabaseServer();
  const status = (await callRpc(supabase, "get_checkout_status")) as unknown as CheckoutStatusResponse;
  if (!status.active) redirect("/cart");

  const pending = status.order;

  // Row level security limits this read to the team's own orders.
  const { data: items, error } = await supabase
    .from("order_items")
    .select("id, product_id, product_name, product_price, quantity, products(image_url)")
    .eq("order_id", pending.id);
  if (error) throw new Error(error.message);

  if (!pending.is_mine) {
    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-8">
        <CheckoutBlocker
          orgId={team.orgId}
          initialStatus={status}
          initialSnapshot={{ orderId: pending.id, items, totalAmount: pending.total_amount }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-8">
      <CheckoutReview orgId={team.orgId} order={{ ...pending, order_items: items }} />
    </div>
  );
}
