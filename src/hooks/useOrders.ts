"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";
import type { ReorderResponse } from "@/lib/schemas/order";

type Person = { first_name: string | null; last_name: string | null } | null;

export interface OrderSummary {
  id: string;
  status: string;
  total_amount: number;
  created_at: string;
  created_by: string;
  users: Person;
  order_items: { quantity: number }[];
}

export interface OrderDetailItem {
  id: string;
  product_id: string;
  product_name: string;
  product_price: number;
  quantity: number;
  products: { image_url: string | null } | null;
}

export interface OrderDetail {
  id: string;
  org_id: string;
  status: string;
  total_amount: number;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
  expires_at: string;
  created_by: string;
  users: Person;
  order_items: OrderDetailItem[];
}

export function useOrders(orgId: string | null | undefined) {
  return useQuery({
    queryKey: ["orders", orgId],
    queryFn: () => apiFetch<OrderSummary[]>("/api/orders"),
    enabled: !!orgId,
  });
}

export function useOrder(orderId: string | null | undefined) {
  return useQuery({
    queryKey: ["orders", "detail", orderId],
    queryFn: () => apiFetch<OrderDetail>(`/api/orders/${orderId}`),
    enabled: !!orderId,
  });
}

export function useReorder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) =>
      apiFetch<ReorderResponse>(`/api/orders/${orderId}/reorder`, { method: "POST" }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });
}
