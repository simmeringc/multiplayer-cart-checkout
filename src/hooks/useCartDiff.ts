"use client";

import { useQuery } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { CartDiffResponse, PaymentDiff } from "@/lib/schemas/cart-diff";

async function fetchDiff(id: string) {
  try {
    return await apiFetch<CartDiffResponse | PaymentDiff | null>(`/api/cart/diff?order_id=${encodeURIComponent(id)}`);
  } catch (err) {
    // A missing diff clears the old notice on refetch.
    if (err instanceof ApiError && (err.status === 404 || err.status === 409)) return null;
    throw err;
  }
}

export function useCartDiff(orderId: string) {
  return useQuery({
    queryKey: ["cart", "diff", orderId],
    queryFn: async () => {
      const diff = await fetchDiff(orderId);
      // A stale cancellation link must still let a later payment reach the cart.
      if (!diff && orderId !== "latest") return fetchDiff("latest");
      return diff;
    },
    enabled: !!orderId,
    retry: false,
  });
}
