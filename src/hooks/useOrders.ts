"use client";

import { useQuery, useMutation } from "@tanstack/react-query";
import type { ReorderResponse } from "@/lib/schemas/order";

export interface OrderSummary {
  id: string;
  status: string;
  total_amount: number;
  created_at: string;
  created_by: string;
  users: { first_name: string | null; last_name: string | null };
  order_items: { id: string }[];
}

export interface OrderDetailItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  product_price: number;
  quantity: number;
  created_at: string;
  products?: { image_url: string | null } | null;
}

export interface OrderDetail {
  id: string;
  org_id: string;
  status: string;
  total_amount: number;
  created_at: string;
  updated_at: string;
  created_by: string;
  users: { first_name: string | null; last_name: string | null };
  order_items: OrderDetailItem[];
}

export function useOrders(orgId: string | null | undefined) {
  return useQuery({
    queryKey: ["orders", orgId],
    queryFn: async (): Promise<OrderSummary[]> => {
      const res = await fetch("/api/orders");
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to fetch orders");
      }
      return res.json();
    },
    enabled: !!orgId,
  });
}

export function useOrder(orderId: string | null | undefined) {
  return useQuery({
    queryKey: ["orders", "detail", orderId],
    queryFn: async (): Promise<OrderDetail> => {
      const res = await fetch(`/api/orders/${orderId}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to fetch order");
      }
      return res.json();
    },
    enabled: !!orderId,
  });
}

export function useReorder() {
  return useMutation({
    mutationFn: async (orderId: string): Promise<ReorderResponse> => {
      const res = await fetch(`/api/orders/${orderId}/reorder`, {
        method: "POST",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to re-order");
      }

      return res.json();
    },
  });
}
