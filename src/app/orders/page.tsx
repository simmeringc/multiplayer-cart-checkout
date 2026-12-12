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
      <div className="mx-auto max-w-4xl p-4 sm:p-8">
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
    <div className="mx-auto max-w-4xl p-4 sm:p-8">
      <h1 className="text-2xl font-bold mb-8">Orders</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              <span className="sm:hidden">Placed by</span>
              <span className="hidden sm:inline">Date</span>
            </TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Items</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="hidden sm:table-cell">Placed by</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => {
            const creatorName =
              [order.users?.first_name, order.users?.last_name].filter(Boolean).join(" ") || "Teammate";
            const itemCount = order.order_items.reduce((sum, item) => sum + item.quantity, 0);

            return (
              <TableRow key={order.id} className="relative cursor-pointer hover:bg-muted/50">
                <TableCell className="max-sm:whitespace-normal max-sm:py-3">
                  <Link
                    href={`/orders/${order.id}`}
                    className="absolute inset-0"
                    aria-label={`View the ${order.status} ${new Date(order.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} order of ${formatPrice(order.total_amount)} placed by ${creatorName}`}
                  />
                  <span className="block font-medium [overflow-wrap:anywhere] sm:hidden">{creatorName}</span>
                  <time dateTime={order.created_at} className="max-sm:text-xs max-sm:text-muted-foreground">
                    {new Date(order.created_at).toLocaleDateString("en-US", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </time>
                </TableCell>
                <TableCell>
                  <OrderStatusBadge status={order.status} />
                </TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">{itemCount}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPrice(order.total_amount)}
                  <span className="block text-xs text-muted-foreground sm:hidden">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                  </span>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{creatorName}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
