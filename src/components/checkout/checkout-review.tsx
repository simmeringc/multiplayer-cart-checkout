"use client";

import { useEffect, useState } from "react";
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
import { useCancelCheckout, useCheckoutStatus, useConfirmPayment } from "@/hooks/useCheckout";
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

  // A team admin can cancel this checkout from another window.
  const endedElsewhere = !!status && !busy && (!status.active || status.order.id !== order.id);
  useEffect(() => {
    if (!endedElsewhere) return;
    toast.info("This checkout was ended by a teammate.");
    router.replace("/cart");
  }, [endedElsewhere, router]);

  function handleExpired() {
    toast.error("Checkout expired. The cart is open to the team again.");
    queryClient.invalidateQueries({ queryKey: ["checkout"] });
    router.push("/cart");
  }

  async function handleCancel() {
    try {
      await cancelCheckout.mutateAsync(order.id);
      toast.success("Checkout cancelled.");
      router.push(`/cart?cancelled_order=${order.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not cancel the checkout.");
      cancelCheckout.reset();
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
      toast.error(err instanceof Error ? err.message : "Payment failed.");
      setPaying(false);
      router.push("/cart");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Review your order</h1>
          <p className="text-sm text-muted-foreground">
            This is a snapshot of the cart. Teammates can keep shopping; you pay for exactly these items.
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
          <Table>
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
                        <ProductThumb src={imageUrl} alt={item.product_name} size={40} />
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
