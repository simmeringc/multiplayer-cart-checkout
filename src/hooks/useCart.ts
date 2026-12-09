"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";

export interface CartProduct {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  active: boolean;
}

export interface CartItem {
  id: string;
  product_id: string;
  quantity: number;
  created_at: string;
  products: CartProduct | null;
}

export interface Cart {
  id: string;
  org_id: string;
  locked_by: string | null;
  locked_at: string | null;
  updated_at: string;
  locked_by_user: { first_name: string | null; last_name: string | null } | null;
  locked_by_me: boolean;
  cart_items: CartItem[];
}

export const cartKey = (orgId: string | null | undefined) => ["cart", orgId] as const;

export function useCart(orgId: string | null | undefined) {
  return useQuery({
    queryKey: cartKey(orgId),
    queryFn: () => apiFetch<Cart>("/api/cart"),
    enabled: !!orgId,
  });
}

/** Shared optimistic-update plumbing: edit the cached cart, roll back on error. */
function useCartMutation<TVars>(
  orgId: string | null | undefined,
  mutationFn: (vars: TVars) => Promise<unknown>,
  optimistic?: (cart: Cart, vars: TVars) => Cart
) {
  const queryClient = useQueryClient();
  const key = cartKey(orgId);

  return useMutation({
    mutationFn,
    onMutate: async (vars: TVars) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Cart>(key);
      if (previous && optimistic) queryClient.setQueryData(key, optimistic(previous, vars));
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}

export function useAddToCart(orgId: string | null | undefined) {
  return useCartMutation(
    orgId,
    ({ productId, quantity }: { productId: string; quantity: number }) =>
      apiFetch("/api/cart/items", { method: "POST", body: JSON.stringify({ productId, quantity }) }),
    (cart, { productId, quantity }) => ({
      ...cart,
      cart_items: cart.cart_items.map((item) =>
        item.product_id === productId ? { ...item, quantity: item.quantity + quantity } : item
      ),
    })
  );
}

export function useAdjustCartItem(orgId: string | null | undefined) {
  return useCartMutation(
    orgId,
    ({ itemId, delta }: { itemId: string; delta: number }) =>
      apiFetch(`/api/cart/items/${itemId}`, { method: "PATCH", body: JSON.stringify({ delta }) }),
    (cart, { itemId, delta }) => ({
      ...cart,
      cart_items: cart.cart_items
        .map((item) =>
          item.id === itemId ? { ...item, quantity: Math.min(999, item.quantity + delta) } : item
        )
        .filter((item) => item.quantity > 0),
    })
  );
}

export function useRemoveCartItem(orgId: string | null | undefined) {
  return useCartMutation(
    orgId,
    (itemId: string) => apiFetch(`/api/cart/items/${itemId}`, { method: "DELETE" }),
    (cart, itemId) => ({
      ...cart,
      cart_items: cart.cart_items.filter((item) => item.id !== itemId),
    })
  );
}

export function useToggleCartLock(orgId: string | null | undefined) {
  return useCartMutation(orgId, (locked: boolean) =>
    apiFetch("/api/cart/lock", { method: "POST", body: JSON.stringify({ locked }) })
  );
}
