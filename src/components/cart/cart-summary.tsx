"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Clock, Lock, Loader2 } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/utils/format";
import { checkoutStatusKey, useCheckoutStatus, useStartCheckout } from "@/hooks/useCheckout";
import { CountdownTimer } from "@/components/checkout/countdown-timer";
import type { CartItem } from "@/hooks/useCart";

interface CartSummaryProps {
  items: CartItem[];
  orgId: string;
  isLocked?: boolean;
  lockedByName?: string | null;
}

export function CartSummary({ items, orgId, isLocked, lockedByName }: CartSummaryProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const startCheckout = useStartCheckout();
  const { data: checkoutStatus } = useCheckoutStatus(orgId);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce(
    (sum, item) => sum + (item.products?.price ?? 0) * item.quantity,
    0
  );

  const pending = checkoutStatus?.active && !startCheckout.isSuccess ? checkoutStatus.order : null;
  const startingCheckout = startCheckout.isPending || startCheckout.isSuccess;

  async function handleCheckout() {
    try {
      await startCheckout.mutateAsync(undefined);
      router.push("/checkout");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start checkout.");
      startCheckout.reset();
    }
  }

  function handleCheckoutExpired() {
    queryClient.invalidateQueries({ queryKey: checkoutStatusKey(orgId) });
    queryClient.invalidateQueries({ queryKey: ["cart", "diff"] });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Items</span>
          <span>{totalItems}</span>
        </div>
        <Separator />
        <div className="flex justify-between font-semibold text-lg">
          <span>Total</span>
          <span>{formatPrice(totalAmount)}</span>
        </div>
      </CardContent>
      {isLocked && (
        <CardContent className="pt-0">
          <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm dark:border-blue-800 dark:bg-blue-950">
            <div className="flex items-center gap-2 mb-1">
              <Lock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span className="font-medium text-blue-800 dark:text-blue-200">
                Cart is locked
              </span>
            </div>
            <p className="text-blue-700 dark:text-blue-300">
              {lockedByName || "A teammate"} locked the cart. Only they can edit it or check out.
            </p>
          </div>
        </CardContent>
      )}
      {pending && (
        <CardContent className="pt-0">
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span className="font-medium text-amber-800 dark:text-amber-200">
                Checkout in progress
              </span>
            </div>
            <p className="text-amber-700 dark:text-amber-300">
              {pending.is_mine ? "Your checkout is open." : `${pending.created_by_name} is checking out.`}{" "}
              Expires in{" "}
              <CountdownTimer expiresAt={pending.expires_at} onExpired={handleCheckoutExpired} />
            </p>
            <p className="mt-1 text-amber-700 dark:text-amber-300">
              {pending.is_mine ? (
                <Link href="/checkout" className="font-medium underline">
                  Return to your checkout
                </Link>
              ) : (
                "You can keep editing the cart. Changes are not part of their order."
              )}
            </p>
          </div>
        </CardContent>
      )}
      <CardFooter>
        <Button
          className="w-full"
          disabled={startingCheckout || items.length === 0 || !!pending || isLocked}
          onClick={handleCheckout}
        >
          {startingCheckout ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Starting checkout...
            </>
          ) : (
            "Check out"
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}
