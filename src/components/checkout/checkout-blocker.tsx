"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CountdownTimer } from "./countdown-timer";

interface CheckoutBlockerProps {
  checkoutUser: { first_name: string | null; last_name: string | null };
  expiresAt: string;
  orgId: string;
}

export function CheckoutBlocker({ checkoutUser, expiresAt, orgId }: CheckoutBlockerProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const name =
    [checkoutUser.first_name, checkoutUser.last_name].filter(Boolean).join(" ") ||
    "Another user";

  const formattedTime = new Date(expiresAt).toLocaleTimeString();

  function handleExpired() {
    queryClient.invalidateQueries({ queryKey: ["checkout", "status", orgId] });
    router.refresh();
  }

  return (
    <div className="flex justify-center py-12">
      <Card className="max-w-md w-full">
        <CardContent className="pt-6 space-y-4 text-center">
          <Clock className="mx-auto h-12 w-12 text-muted-foreground" />
          <h2 className="text-lg font-semibold">Checkout in Progress</h2>
          <p className="text-muted-foreground">
            {name} is currently checking out. Their checkout expires at {formattedTime}.
          </p>
          <div className="flex items-center justify-center gap-2">
            <span className="text-sm text-muted-foreground">Opens in</span>
            <CountdownTimer expiresAt={expiresAt} onExpired={handleExpired} />
          </div>
          <Button variant="outline" onClick={() => router.push("/cart")}>
            Go Back to Cart
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
