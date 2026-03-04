"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { checkoutStatusKey, useCheckoutStatus } from "@/hooks/useCheckout";
import type { CheckoutStatusResponse } from "@/lib/schemas/checkout";
import { CountdownTimer } from "./countdown-timer";

interface CheckoutBlockerProps {
  orgId: string;
  initialStatus: CheckoutStatusResponse & { active: true };
}

/**
 * Shown to everyone except the shopper who is checking out. Realtime keeps
 * the status fresh, so this page opens up as soon as the checkout ends.
 */
export function CheckoutBlocker({ orgId, initialStatus }: CheckoutBlockerProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: status = initialStatus } = useCheckoutStatus(orgId);
  const order = status.active ? status.order : null;

  useEffect(() => {
    if (status.active) return;
    toast.info("The checkout finished. The cart is open again.");
    router.replace("/cart");
  }, [status.active, router]);

  if (!order) return null;

  const expiresAt = new Date(order.expires_at).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div className="flex justify-center py-12">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 pt-6 text-center">
          <Clock className="mx-auto h-12 w-12 text-amber-500" />
          <h2 className="text-lg font-semibold">{order.created_by_name} is checking out</h2>
          <p className="text-muted-foreground">
            Only one teammate can check out at a time. Their checkout expires at {expiresAt}, or
            sooner if they pay or cancel.
          </p>
          <div className="flex items-center justify-center gap-2">
            <span className="text-sm text-muted-foreground">Opens in</span>
            <CountdownTimer
              expiresAt={order.expires_at}
              onExpired={() => queryClient.invalidateQueries({ queryKey: checkoutStatusKey(orgId) })}
            />
          </div>
          <Button variant="outline" onClick={() => router.push("/cart")}>
            Back to cart
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
