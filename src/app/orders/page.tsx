import { redirect } from "next/navigation";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getTeamContext } from "@/lib/team/context";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { formatPrice } from "@/lib/utils/format";

export default async function OrdersPage() {
  const team = await getTeamContext();

  if (!team) {
    redirect("/sign-in");
  }

  const supabase = createSupabaseServer();

  const { data: orders } = await supabase
    .from("orders")
    .select("id, status, total_amount, created_at, created_by, users:users!orders_created_by_fkey(first_name, last_name), order_items(quantity)")
    .eq("org_id", team.orgId)
    .order("created_at", { ascending: false });

  if (!orders || orders.length === 0) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <h1 className="text-2xl font-bold mb-8">Orders</h1>
        <div className="text-center py-12">
          <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground mb-4">Your team has no orders yet.</p>
          <Link
            href="/products"
            className="text-primary underline hover:no-underline"
          >
            Browse products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl p-8">
      <h1 className="text-2xl font-bold mb-8">Orders</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Items</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Placed by</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => {
            const creatorName =
              [order.users?.first_name, order.users?.last_name].filter(Boolean).join(" ") || "Teammate";
            const itemCount = order.order_items.reduce((sum, item) => sum + item.quantity, 0);

            return (
              <TableRow key={order.id} className="relative cursor-pointer hover:bg-muted/50">
                <TableCell>
                  <Link
                    href={`/orders/${order.id}`}
                    className="absolute inset-0"
                    aria-label={`View the ${new Date(order.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} order of ${formatPrice(order.total_amount)} placed by ${creatorName}`}
                  />
                  {new Date(order.created_at).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </TableCell>
                <TableCell>
                  <OrderStatusBadge status={order.status} />
                </TableCell>
                <TableCell className="text-right">{itemCount}</TableCell>
                <TableCell className="text-right">{formatPrice(order.total_amount)}</TableCell>
                <TableCell>{creatorName}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
