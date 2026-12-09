"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import type { CartDiffResponse } from "@/lib/schemas/cart-diff";

/**
 * What changed since a checkout ended without payment. Pass an order id, or
 * "latest" for the caller's own most recent one. A 404 or 409 just means there
 * is no diff to show, so nothing retries.
 */
export function useCartDiff(orderId: string | null | undefined) {
  return useQuery({
    queryKey: ["cart", "diff", orderId],
    queryFn: () => apiFetch<CartDiffResponse>(`/api/cart/diff?order_id=${orderId}`),
    enabled: !!orderId,
    retry: false,
  });
}
