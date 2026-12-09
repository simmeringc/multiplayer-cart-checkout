"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { checkoutStatusKey, useCancelCheckout, useCheckoutStatus } from "@/hooks/useCheckout";
import { useTeam } from "@/hooks/useTeam";
import { useOrder } from "@/hooks/useOrders";
import { CartSnapshotPanel } from "@/components/cart/cart-snapshot-panel";
import { pickSnapshot, type Snapshot } from "@/lib/checkout-snapshot";
import type { CheckoutStatusResponse } from "@/lib/schemas/checkout";
import { CountdownTimer } from "./countdown-timer";

interface CheckoutBlockerProps {
  orgId: string;
  initialStatus: CheckoutStatusResponse & { active: true };
  initialSnapshot: Snapshot | null;
}

/**
 * Shown to everyone except the shopper who is checking out: who is paying, a
 * countdown, and the frozen snapshot they are paying for. Realtime keeps the
 * status fresh, so this page opens up as soon as the checkout ends.
 */
export function CheckoutBlocker({ orgId, initialStatus, initialSnapshot }: CheckoutBlockerProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: status = initialStatus } = useCheckoutStatus(orgId);
  const order = status.active ? status.order : null;
  const { data: orderDetail } = useOrder(order?.id);
  const { data: team } = useTeam();
  const cancelCheckout = useCancelCheckout();

  useEffect(() => {
    if (status.active) return;
    toast.info("The checkout finished. The cart is open again.");
    router.replace("/cart");
  }, [status.active, router]);

  if (!order) return null;

  const snapshot = pickSnapshot(order.id, orderDetail, initialSnapshot);

  const expiresAt = new Date(order.expires_at).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div className="grid items-start gap-6 py-8 md:grid-cols-2">
      <Card>
        <CardContent className="space-y-4 pt-6 text-center">
          <Clock className="mx-auto h-12 w-12 text-amber-500" />
          <h1 className="text-lg font-semibold">{order.created_by_name} is checking out</h1>
          <p className="text-muted-foreground">
            Only one teammate can check out at a time. Their checkout expires at {expiresAt}, or
            sooner if they pay or cancel.
          </p>
          <p className="text-sm text-muted-foreground">
            The snapshot shows what they are paying for. Anything you add to the cart now waits for
            the next order.
          </p>
          <div className="flex items-center justify-center gap-2">
            <span className="text-sm text-muted-foreground">Opens in</span>
            <CountdownTimer
              expiresAt={order.expires_at}
              onExpired={() => queryClient.invalidateQueries({ queryKey: checkoutStatusKey(orgId) })}
            />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" onClick={() => router.push("/cart")}>
              Back to cart
            </Button>
            {team?.me.role === "admin" && (
              <Button
                variant="outline"
                disabled={cancelCheckout.isPending}
                onClick={() =>
                  cancelCheckout.mutate(order.id, {
                    onSuccess: () => toast.success("Checkout cancelled."),
                    onError: (err) => toast.error(err.message),
                  })
                }
              >
                Cancel their checkout
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
      {snapshot && (
        <CartSnapshotPanel items={snapshot.items} totalAmount={snapshot.totalAmount} />
      )}
    </div>
  );
}
