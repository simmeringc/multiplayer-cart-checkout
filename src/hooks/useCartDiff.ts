"use client";

import { useQuery } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api/client";
import type { CartDiffResponse } from "@/lib/schemas/cart-diff";

/**
 * What changed since a checkout ended without payment. Pass an order id, or
 * "latest" for the caller's own most recent one. The server answers 404 or 409
 * when there is nothing to show, which is a result (null), not an error: a
 * failed refetch would otherwise leave the last diff on screen.
 */
export function useCartDiff(orderId: string | null | undefined) {
  return useQuery({
    queryKey: ["cart", "diff", orderId],
    queryFn: async () => {
      try {
        return await apiFetch<CartDiffResponse>(`/api/cart/diff?order_id=${orderId}`);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 409)) return null;
        throw err;
      }
    },
    enabled: !!orderId,
    retry: false,
  });
}
