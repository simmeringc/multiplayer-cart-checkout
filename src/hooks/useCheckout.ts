"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import type { CheckoutStatusResponse } from "@/lib/schemas/checkout";

export const checkoutStatusKey = (orgId: string | null | undefined) =>
  ["checkout", "status", orgId] as const;

// Realtime keeps this fresh while a checkout is paid or cancelled. Expiry
// happens on read, so nothing is pushed when the hold runs out: ask again just
// after it ends, and every few seconds while the server still says pending.
export function expiryRefetchDelay(status: CheckoutStatusResponse | undefined, now: number) {
  if (!status?.active) return false;
  return Math.max(2000, Date.parse(status.order.expires_at) - now + 1000);
}

export function useCheckoutStatus(orgId: string | null | undefined) {
  return useQuery({
    queryKey: checkoutStatusKey(orgId),
    queryFn: () => apiFetch<CheckoutStatusResponse>("/api/checkout/status"),
    enabled: !!orgId,
    refetchInterval: (query) => expiryRefetchDelay(query.state.data, Date.now()),
  });
}

function useCheckoutAction(path: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId?: string) =>
      apiFetch<{ order_id: string }>(path, {
        method: "POST",
        body: orderId ? JSON.stringify({ orderId }) : undefined,
      }),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["checkout"] });
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useStartCheckout() {
  return useCheckoutAction("/api/checkout/start");
}

export function useCancelCheckout() {
  return useCheckoutAction("/api/checkout/cancel");
}

export function useConfirmPayment() {
  return useCheckoutAction("/api/checkout/confirm");
}
