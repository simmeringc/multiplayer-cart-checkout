"use client";

import { useQuery } from "@tanstack/react-query";
import type { CartDiffResponse } from "@/lib/schemas/cart-diff";

async function fetchCartDiff(orderId: string): Promise<CartDiffResponse> {
  const res = await fetch(`/api/cart/diff?order_id=${orderId}`);
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "Failed to fetch cart diff");
  }
  return res.json();
}

export function useCartDiff(cancelledOrderId: string | null | undefined) {
  return useQuery({
    queryKey: ["cart", "diff", cancelledOrderId],
    queryFn: () => fetchCartDiff(cancelledOrderId!),
    enabled: !!cancelledOrderId,
    staleTime: Infinity,
  });
}
