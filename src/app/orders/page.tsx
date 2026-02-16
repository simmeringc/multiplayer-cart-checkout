import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { ClipboardList } from "lucide-react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { getUserOrgId } from "@/lib/supabase/helpers";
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
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const orgId = await getUserOrgId(userId);

  if (!orgId) {
    redirect("/products");
  }

  const supabase = await createSupabaseServer();

  const { data: orders } = await supabase
    .from("orders")
    .select("id, status, total_amount, created_at, created_by, users(first_name, last_name), order_items(id)")
    .eq("org_id", orgId)
    .order("created_at", { ascending: false });

  if (!orders || orders.length === 0) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <h1 className="text-2xl font-bold mb-8">Orders</h1>
        <div className="text-center py-12">
          <ClipboardList className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground mb-4">No orders yet. Start shopping!</p>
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
            const user = order.users as unknown as { first_name: string | null; last_name: string | null };
            const creatorName = [user?.first_name, user?.last_name].filter(Boolean).join(" ") || "Unknown";
            const itemCount = (order.order_items as { id: string }[])?.length ?? 0;

            return (
              <TableRow key={order.id} className="relative cursor-pointer hover:bg-muted/50">
                <TableCell>
                  <Link href={`/orders/${order.id}`} className="absolute inset-0" />
                  {new Date(order.created_at!).toLocaleDateString("en-US", {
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
