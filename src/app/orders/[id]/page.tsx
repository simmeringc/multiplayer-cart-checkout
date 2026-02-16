import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { Package } from "lucide-react";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { ReorderButton } from "@/components/orders/reorder-button";
import { formatPrice } from "@/lib/utils/format";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const orgId = await getUserOrgId(userId);

  if (!orgId) {
    redirect("/orders");
  }

  const { id: orderId } = await params;
  const supabase = await createSupabaseServer();

  const { data: order } = await supabase
    .from("orders")
    .select("*, users(first_name, last_name)")
    .eq("id", orderId)
    .single();

  if (!order) {
    redirect("/orders");
  }

  const { data: orderItems } = await supabase
    .from("order_items")
    .select("*, products(image_url)")
    .eq("order_id", order.id)
    .order("created_at");

  const items = orderItems || [];
  const user = order.users as unknown as { first_name: string | null; last_name: string | null };
  const creatorName = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || "Unknown";

  return (
    <div className="mx-auto max-w-4xl p-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Order Details</h1>
        <div className="flex items-center gap-3">
          <Button variant="outline" asChild>
            <Link href="/orders">Back to Orders</Link>
          </Button>
          {order.status === "paid" && (
            <ReorderButton orderId={order.id} orgId={orgId} />
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Order Info</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Status</span>
            <div className="mt-1">
              <OrderStatusBadge status={order.status} />
            </div>
          </div>
          <div>
            <span className="text-muted-foreground">Order Date</span>
            <p className="font-medium mt-1">
              {new Date(order.created_at!).toLocaleDateString("en-US", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
          <div>
            <span className="text-muted-foreground">Placed by</span>
            <p className="font-medium mt-1">{creatorName}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Total</span>
            <p className="font-medium mt-1">{formatPrice(order.total_amount)}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Order Items</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead className="text-right">Line Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const imageUrl = (item.products as unknown as { image_url: string | null } | null)?.image_url ?? null;
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-muted">
                          {imageUrl ? (
                            <img src={imageUrl} alt={item.product_name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <Package className="h-4 w-4 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        <span className="font-medium">{item.product_name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{formatPrice(item.product_price)}</TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell className="text-right">
                      {formatPrice(item.product_price * item.quantity)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3} className="font-semibold">
                  Total
                </TableCell>
                <TableCell className="text-right font-semibold">
                  {formatPrice(order.total_amount)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
