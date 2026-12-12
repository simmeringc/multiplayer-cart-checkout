"use client";

import { useEffect, useRef } from "react";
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
  const confirmation = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (status.active) return;
    toast.info("Checkout ended. You’re back in the team cart.");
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
            These are the items in their order. Changes to the team cart won’t change what they pay.
          </p>
          <div className="flex items-center justify-center gap-2">
            <span className="text-sm text-muted-foreground">Time left</span>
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
              <>
                <Button variant="outline" disabled={cancelCheckout.isPending}
                  onClick={() => confirmation.current?.showModal()}>
                  Cancel their checkout
                </Button>
                <dialog key={order.id} ref={confirmation} aria-labelledby="cancel-title"
                  className="m-auto w-[min(24rem,90vw)] rounded-xl border bg-background p-6 text-left text-foreground shadow-lg backdrop:bg-black/40">
                  <h2 id="cancel-title" className="font-semibold">Cancel {order.created_by_name}’s checkout?</h2>
                  <p className="my-4 text-sm text-muted-foreground">
                    They’ll have to start again. Everyone’s cart edits will stay in place.
                  </p>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button variant="outline" onClick={() => confirmation.current?.close()}>Keep checkout</Button>
                    <Button variant="destructive" onClick={() => {
                      confirmation.current?.close();
                      cancelCheckout.mutate(order.id, { onError: (err) => toast.error(err.message) });
                    }}>Cancel checkout</Button>
                  </div>
                </dialog>
              </>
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
