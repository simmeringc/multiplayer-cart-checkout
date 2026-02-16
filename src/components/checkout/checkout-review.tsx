"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Package } from "lucide-react";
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
import { CountdownTimer } from "./countdown-timer";
import { useCancelCheckout, useConfirmPayment } from "@/hooks/useCheckout";
import { formatPrice } from "@/lib/utils/format";
import { useFeatureFlags } from "@/lib/stores/feature-flags";

interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  product_price: number;
  quantity: number;
  created_at: string;
  products?: { image_url: string | null } | null;
}

interface Order {
  id: string;
  org_id: string;
  created_by: string;
  status: string;
  total_amount: number;
  expires_at: string;
  created_at: string;
  updated_at: string;
  order_items: OrderItem[];
}

interface CheckoutReviewProps {
  order: Order;
  orgId: string;
}

export function CheckoutReview({ order, orgId }: CheckoutReviewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const cancelCheckout = useCancelCheckout();
  const confirmPayment = useConfirmPayment();
  const sortByPrice = useFeatureFlags((s) => s.sortByPrice);
  const sortedItems = [...order.order_items].sort((a, b) => sortByPrice
    ? (b.product_price * b.quantity) - (a.product_price * a.quantity)
    : a.product_name.localeCompare(b.product_name)
  );

  function handleExpired() {
    toast.error("Checkout expired.");
    queryClient.invalidateQueries({ queryKey: ["checkout", "status", orgId] });
    router.push("/cart");
  }

  async function handleCancel() {
    try {
      const result = await cancelCheckout.mutateAsync();
      queryClient.setQueryData(["checkout", "status", orgId], { active: false });
      toast.success("Checkout cancelled.");
      router.push(`/cart?cancelled_order=${result.order_id}`);
    } catch {
      toast.error("Failed to cancel checkout.");
    }
  }

  async function handleConfirmPayment() {
    try {
      const result = await confirmPayment.mutateAsync();
      queryClient.setQueryData(["checkout", "status", orgId], { active: false });
      queryClient.removeQueries({ queryKey: ["cart", orgId] });
      router.push(`/checkout/success?order_id=${result.order.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Payment failed.";
      toast.error(message);
      if (message.includes("expired") || message.includes("No pending order")) {
        router.push("/cart");
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Review Your Order</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Expires in</span>
          <CountdownTimer expiresAt={order.expires_at} onExpired={handleExpired} />
        </div>
      </div>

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
              {sortedItems.map((item) => {
                const imageUrl = item.products?.image_url ?? null;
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

      <div className="flex gap-3 justify-end">
        <Button
          variant="outline"
          onClick={handleCancel}
          disabled={cancelCheckout.isPending || cancelCheckout.isSuccess || confirmPayment.isPending}
        >
          {(cancelCheckout.isPending || cancelCheckout.isSuccess) ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Cancelling...
            </>
          ) : (
            "Cancel Checkout"
          )}
        </Button>
        <Button
          onClick={handleConfirmPayment}
          disabled={confirmPayment.isPending || confirmPayment.isSuccess || cancelCheckout.isPending}
        >
          {(confirmPayment.isPending || confirmPayment.isSuccess) ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Processing payment...
            </>
          ) : (
            "Confirm & Pay"
          )}
        </Button>
      </div>
    </div>
  );
}
