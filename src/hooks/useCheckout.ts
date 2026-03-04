"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import type { CheckoutStatusResponse } from "@/lib/schemas/checkout";

export const checkoutStatusKey = (orgId: string | null | undefined) =>
  ["checkout", "status", orgId] as const;

// Kept fresh by Realtime (see useTeamRealtime); no polling.
export function useCheckoutStatus(orgId: string | null | undefined) {
  return useQuery({
    queryKey: checkoutStatusKey(orgId),
    queryFn: () => apiFetch<CheckoutStatusResponse>("/api/checkout/status"),
    enabled: !!orgId,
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
