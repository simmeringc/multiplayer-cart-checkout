import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getTeamContext } from "@/lib/team/context";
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
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { ReorderButton } from "@/components/orders/reorder-button";
import { formatPrice } from "@/lib/utils/format";
import { ProductThumb } from "@/components/products/product-thumb";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const team = await getTeamContext();

  if (!team) {
    redirect("/sign-in");
  }

  const { id: orderId } = await params;
  const supabase = createSupabaseServer();

  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, status, total_amount, created_at, paid_at, creator:users!orders_created_by_fkey(first_name, last_name), canceller:users!orders_cancelled_by_fkey(first_name, last_name), order_items(id, product_name, product_price, quantity, products(image_url))"
    )
    .eq("id", orderId)
    .eq("org_id", team.orgId)
    .maybeSingle();

  if (!order) {
    redirect("/orders");
  }

  const fullName = (person: { first_name: string | null; last_name: string | null } | null) =>
    [person?.first_name, person?.last_name].filter(Boolean).join(" ") || "Teammate";
  const items = [...order.order_items].sort((a, b) => a.product_name.localeCompare(b.product_name));
  const creatorName = fullName(order.creator);

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Order details</h1>
        <div className="flex items-center gap-3">
          <Button variant="outline" asChild>
            <Link href="/orders">Back to orders</Link>
          </Button>
          {order.status === "paid" && (
            <ReorderButton orderId={order.id} />
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Status</span>
            <div className="mt-1">
              <OrderStatusBadge status={order.status} />
            </div>
          </div>
          <div>
            <span className="text-muted-foreground">Date</span>
            <p className="font-medium mt-1">
              {new Date(order.created_at).toLocaleDateString("en-US", {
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
          {order.status === "cancelled" && order.canceller && (
            <div>
              <span className="text-muted-foreground">Cancelled by</span>
              <p className="font-medium mt-1">{fullName(order.canceller)}</p>
            </div>
          )}
          <div>
            <span className="text-muted-foreground">Total</span>
            <p className="font-medium mt-1">{formatPrice(order.total_amount)}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Checkout snapshot</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Unit price</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Line total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => {
                const imageUrl = item.products?.image_url ?? null;
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="hidden sm:block">
                          <ProductThumb src={imageUrl} alt={item.product_name} size={40} />
                        </div>
                        <div className="whitespace-normal">
                          <span className="font-medium">{item.product_name}</span>
                          <p className="text-muted-foreground sm:hidden">{formatPrice(item.product_price)} each</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-right sm:table-cell">{formatPrice(item.product_price)}</TableCell>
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
                <TableCell colSpan={2} className="font-semibold">
                  Total
                </TableCell>
                <TableCell className="hidden sm:table-cell" />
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
