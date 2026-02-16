import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { CheckCircle } from "lucide-react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/utils/format";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ order_id?: string }>;
}) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const params = await searchParams;
  const orderId = params.order_id;

  if (!orderId) {
    redirect("/products");
  }

  const orgId = await getUserOrgId(userId);

  if (!orgId) {
    redirect("/products");
  }

  const supabase = await createSupabaseServer();

  // Fetch the order (RLS ensures it belongs to the user's org)
  const { data: order } = await supabase
    .from("orders")
    .select("id, status, total_amount, created_at")
    .eq("id", orderId)
    .single();

  if (!order || order.status !== "paid") {
    redirect("/products");
  }

  // Fetch order items count
  const { data: orderItems } = await supabase
    .from("order_items")
    .select("id")
    .eq("order_id", order.id);

  const itemCount = orderItems?.length ?? 0;

  return (
    <div className="max-w-lg mx-auto p-8 text-center">
      <Card>
        <CardHeader className="flex flex-col items-center gap-4 pb-2">
          <CheckCircle className="h-12 w-12 text-green-500" />
          <h1 className="text-2xl font-bold">Order Confirmed!</h1>
          <p className="text-muted-foreground">
            Your order has been placed successfully.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <Separator />
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Order Total</span>
            <span className="font-semibold">{formatPrice(order.total_amount)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Items</span>
            <span className="font-semibold">{itemCount}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Order Date</span>
            <span className="font-semibold">
              {new Date(order.created_at!).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </span>
          </div>
          <Separator />
        </CardContent>
        <CardFooter className="flex gap-3 justify-center">
          <Button asChild>
            <Link href="/products">Continue Shopping</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/orders/${order.id}`}>View Order Details</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
