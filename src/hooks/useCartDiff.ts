"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import type { CartDiffResponse } from "@/lib/schemas/cart-diff";

export function useCartDiff(cancelledOrderId: string | null | undefined) {
  return useQuery({
    queryKey: ["cart", "diff", cancelledOrderId],
    queryFn: () => apiFetch<CartDiffResponse>(`/api/cart/diff?order_id=${cancelledOrderId}`),
    enabled: !!cancelledOrderId,
  });
}
