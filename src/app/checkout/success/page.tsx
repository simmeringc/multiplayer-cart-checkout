import { redirect } from "next/navigation";
import { RemainingCart } from "@/components/checkout/remaining-cart";
import Link from "next/link";
import { CheckCircle } from "lucide-react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getTeamContext } from "@/lib/team/context";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/utils/format";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order_id?: string }>;
}) {
  const params = await searchParams;
  const orderId = params.order_id;

  if (!orderId) {
    redirect("/products");
  }

  const team = await getTeamContext();

  if (!team) {
    redirect("/sign-in");
  }

  const supabase = createSupabaseServer();

  // Fetch the order (RLS ensures it belongs to the user's org)
  const { data: order } = await supabase
    .from("orders")
    .select("id, status, total_amount, created_at, paid_at, order_items(quantity)")
    .eq("id", orderId)
    .eq("org_id", team.orgId)
    .maybeSingle();

  if (!order || order.status !== "paid") {
    redirect("/products");
  }

  const itemCount = order.order_items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="max-w-lg mx-auto p-4 sm:p-8 text-center">
      <Card>
        <CardHeader className="flex flex-col items-center gap-4 pb-2">
          <CheckCircle className="h-12 w-12 text-green-500" />
          <h1 className="text-2xl font-bold">Order confirmed</h1>
          <p className="text-muted-foreground">
            Simulated payment complete. We subtracted the quantities you bought from the team cart.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <Separator />
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Order total</span>
            <span className="font-semibold">{formatPrice(order.total_amount)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Items</span>
            <span className="font-semibold">{itemCount}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Order date</span>
            <span className="font-semibold">
              {new Date(order.paid_at ?? order.created_at).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </span>
          </div>
          <Separator />
          <RemainingCart orgId={team.orgId} />
        </CardContent>
        <CardFooter className="flex flex-wrap gap-3 justify-center">
          <Button asChild>
            <Link href="/products">Continue shopping</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/orders/${order.id}`}>View order</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
