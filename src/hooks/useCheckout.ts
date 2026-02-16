"use client";

import { useQuery, useMutation } from "@tanstack/react-query";
import type { CheckoutStatusResponse, CreateCheckoutResponse, CancelCheckoutResponse, ConfirmPaymentResponse } from "@/lib/schemas/checkout";

async function fetchCheckoutStatus(): Promise<CheckoutStatusResponse> {
  const res = await fetch("/api/checkout/status");
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "Failed to fetch checkout status");
  }
  return res.json();
}

export function useCheckoutStatus(orgId: string | null | undefined) {
  return useQuery({
    queryKey: ["checkout", "status", orgId],
    queryFn: fetchCheckoutStatus,
    enabled: !!orgId,
    refetchInterval: 10_000,
  });
}

export function useCreateCheckout() {
  return useMutation({
    mutationFn: async (): Promise<CreateCheckoutResponse> => {
      const res = await fetch("/api/checkout", {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create checkout");
      }

      return res.json();
    },
  });
}

export function useCancelCheckout() {
  return useMutation({
    mutationFn: async (): Promise<CancelCheckoutResponse> => {
      const res = await fetch("/api/checkout", {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to cancel checkout");
      }

      return res.json();
    },
  });
}

export function useConfirmPayment() {
  return useMutation({
    mutationFn: async (): Promise<ConfirmPaymentResponse> => {
      // Artificial delay for demo realism
      await new Promise((resolve) => setTimeout(resolve, 1500));

      const res = await fetch("/api/checkout/confirm", {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Payment failed");
      }

      return res.json();
    },
  });
}
