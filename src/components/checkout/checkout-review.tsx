"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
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
import { checkoutStatusKey, useCancelCheckout, useCheckoutStatus, useConfirmPayment } from "@/hooks/useCheckout";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { CheckoutStatusResponse } from "@/lib/schemas/checkout";
import type { OrderDetail } from "@/hooks/useOrders";
import { formatPrice } from "@/lib/utils/format";
import { ProductThumb } from "@/components/products/product-thumb";

interface ReviewOrder {
  id: string;
  expires_at: string;
  total_amount: number;
  order_items: {
    id: string;
    product_name: string;
    product_price: number;
    quantity: number;
    products: { image_url: string | null } | null;
  }[];
}

interface CheckoutReviewProps {
  order: ReviewOrder;
  orgId: string;
}

/** The shopper's own checkout: the frozen snapshot, a countdown, pay or cancel. */
export function CheckoutReview({ order, orgId }: CheckoutReviewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const cancelCheckout = useCancelCheckout();
  const confirmPayment = useConfirmPayment();
  const { data: status } = useCheckoutStatus(orgId);
  const [paying, setPaying] = useState(false);
  const sortedItems = [...order.order_items].sort((a, b) => a.product_name.localeCompare(b.product_name));
  const busy =
    paying || cancelCheckout.isPending || cancelCheckout.isSuccess;

  // However the checkout ends, find out how (paid, cancelled or expired) and
  // send the shopper to the right place: the success page, or the cart with
  // what teammates changed. One path for every way it can end.
  const leavingRef = useRef(false);
  async function goToOutcome() {
    if (leavingRef.current) return;
    leavingRef.current = true;
    try {
      // Expiry is applied when the status is read, so read it first.
      await queryClient.fetchQuery({
        queryKey: checkoutStatusKey(orgId),
        queryFn: () => apiFetch<CheckoutStatusResponse>("/api/checkout/status"),
        staleTime: 0,
      });
      const ended = await queryClient.fetchQuery({
        queryKey: ["orders", "detail", order.id],
        queryFn: () => apiFetch<OrderDetail>(`/api/orders/${order.id}`),
        staleTime: 0,
      });
      if (ended.status === "pending") {
        // This browser's clock is ahead of the server's. The status check
        // below sends the shopper on once the server expires the order.
        leavingRef.current = false;
        return;
      }
      if (ended.status === "paid") {
        router.replace(`/checkout/success?order_id=${order.id}`);
        return;
      }
      if (ended.status === "expired") {
        toast.error("Checkout expired. Your team’s edits are still in the cart.");
      } else {
        toast.info("This checkout was cancelled. Your team’s edits are still in the cart.");
      }
    } catch {
      // Fall through to the cart, which shows whatever it can.
    }
    router.replace(`/cart?cancelled_order=${order.id}`);
  }

  // A team admin can cancel this checkout from another window.
  const endedElsewhere = !!status && !busy && (!status.active || status.order.id !== order.id);
  useEffect(() => {
    if (endedElsewhere) void goToOutcome();
    // goToOutcome only reads stable values and refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endedElsewhere]);

  function handleExpired() {
    if (busy) return;
    queryClient.invalidateQueries({ queryKey: ["checkout"] });
    void goToOutcome();
  }

  async function handleCancel() {
    try {
      await cancelCheckout.mutateAsync(order.id);
      leavingRef.current = true;
      toast.success("Checkout cancelled.");
      router.replace(`/cart?cancelled_order=${order.id}`);
    } catch (err) {
      cancelCheckout.reset();
      if (err instanceof ApiError && (err.status === 409 || err.status === 410)) {
        void goToOutcome();
        return;
      }
      toast.error(err instanceof Error ? err.message : "Could not cancel the checkout.");
    }
  }

  async function handleConfirmPayment() {
    setPaying(true);
    try {
      // Simulated payment processing time.
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await confirmPayment.mutateAsync(order.id);
      router.push(`/checkout/success?order_id=${order.id}`);
    } catch (err) {
      setPaying(false);
      if (err instanceof ApiError && (err.status === 409 || err.status === 410)) {
        void goToOutcome();
        return;
      }
      toast.error(err instanceof Error ? err.message : "Payment failed.");
      router.push("/cart");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Review your order</h1>
          <p className="text-sm text-muted-foreground">
            You’re buying only the items below. Your team can keep shopping. Payment is simulated.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Expires in</span>
          <CountdownTimer expiresAt={order.expires_at} onExpired={handleExpired} />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Items</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-4 sm:hidden">
            {sortedItems.map(item => (
              <li key={item.id} className="flex items-center gap-3 text-sm">
                <ProductThumb src={item.products?.image_url ?? null} alt="" size={40} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.product_name}</p>
                  <p className="text-muted-foreground">{item.quantity} × {formatPrice(item.product_price)}</p>
                </div>
                <span className="tabular-nums">{formatPrice(item.quantity * item.product_price)}</span>
              </li>
            ))}
            <li className="flex justify-between border-t pt-3 font-semibold">
              <span>Total</span>{formatPrice(order.total_amount)}
            </li>
          </ul>
          <Table className="max-sm:hidden">
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Unit price</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead className="text-right">Line total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedItems.map((item) => {
                const imageUrl = item.products?.image_url ?? null;
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <ProductThumb src={imageUrl} alt="" size={40} />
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

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end max-sm:[&_button]:h-11">
        <Button
          variant="outline"
          onClick={handleCancel}
          disabled={busy}
        >
          {(cancelCheckout.isPending || cancelCheckout.isSuccess) ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Cancelling...
            </>
          ) : (
            "Cancel checkout"
          )}
        </Button>
        <Button
          onClick={handleConfirmPayment}
          disabled={busy}
        >
          {paying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Processing payment...
            </>
          ) : (
            "Confirm and pay"
          )}
        </Button>
      </div>
    </div>
  );
}
