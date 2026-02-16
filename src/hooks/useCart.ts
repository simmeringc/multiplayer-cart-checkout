"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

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
  cart_id: string;
  product_id: string;
  quantity: number;
  created_at: string;
  updated_at: string;
  products: CartProduct;
}

export interface Cart {
  id: string;
  org_id: string;
  locked_by: string | null;
  locked_at: string | null;
  locked_by_user: { first_name: string | null; last_name: string | null } | null;
  created_at: string;
  updated_at: string;
  cart_items: CartItem[];
}

async function fetchCart(): Promise<Cart> {
  const res = await fetch("/api/cart");
  if (!res.ok) {
    const data = await res.json();
    throw new Error(data.error || "Failed to fetch cart");
  }
  return res.json();
}

export function useCart(orgId: string | null | undefined) {
  return useQuery({
    queryKey: ["cart", orgId],
    queryFn: fetchCart,
    enabled: !!orgId,
  });
}

export function useAddToCart(orgId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ productId, quantity }: { productId: string; quantity: number }) => {
      const res = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to add to cart");
      }

      return res.json() as Promise<Cart>;
    },
    onMutate: async ({ productId, quantity }) => {
      await queryClient.cancelQueries({ queryKey: ["cart", orgId] });

      const previousCart = queryClient.getQueryData<Cart>(["cart", orgId]);

      if (previousCart) {
        const existingIndex = previousCart.cart_items.findIndex(
          (item) => item.product_id === productId
        );

        const updatedItems = [...previousCart.cart_items];

        if (existingIndex >= 0) {
          updatedItems[existingIndex] = {
            ...updatedItems[existingIndex],
            quantity: updatedItems[existingIndex].quantity + quantity,
          };
        } else {
          updatedItems.push({
            id: `optimistic-${Date.now()}`,
            cart_id: previousCart.id,
            product_id: productId,
            quantity,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            products: {} as CartProduct,
          });
        }

        queryClient.setQueryData<Cart>(["cart", orgId], {
          ...previousCart,
          cart_items: updatedItems,
        });
      }

      return { previousCart };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(["cart", orgId], context.previousCart);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["cart", orgId] });
    },
  });
}

export function useUpdateCartItem(orgId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ itemId, quantity }: { itemId: string; quantity: number }) => {
      const res = await fetch(`/api/cart/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update item");
      }

      return res.json() as Promise<Cart>;
    },
    onMutate: async ({ itemId, quantity }) => {
      await queryClient.cancelQueries({ queryKey: ["cart", orgId] });
      const previousCart = queryClient.getQueryData<Cart>(["cart", orgId]);

      if (previousCart) {
        const updatedItems = previousCart.cart_items
          .map((item) =>
            item.id === itemId ? { ...item, quantity } : item
          )
          .filter((item) => item.quantity > 0);

        queryClient.setQueryData<Cart>(["cart", orgId], {
          ...previousCart,
          cart_items: updatedItems,
        });
      }

      return { previousCart };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(["cart", orgId], context.previousCart);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["cart", orgId] });
    },
  });
}

export function useRemoveCartItem(orgId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (itemId: string) => {
      const res = await fetch(`/api/cart/items/${itemId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to remove item");
      }

      return res.json() as Promise<Cart>;
    },
    onMutate: async (itemId) => {
      await queryClient.cancelQueries({ queryKey: ["cart", orgId] });
      const previousCart = queryClient.getQueryData<Cart>(["cart", orgId]);

      if (previousCart) {
        queryClient.setQueryData<Cart>(["cart", orgId], {
          ...previousCart,
          cart_items: previousCart.cart_items.filter((item) => item.id !== itemId),
        });
      }

      return { previousCart };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(["cart", orgId], context.previousCart);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["cart", orgId] });
    },
  });
}

export function useToggleCartLock(orgId: string | null | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (locked: boolean) => {
      const res = await fetch("/api/cart/lock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locked }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to toggle cart lock");
      }

      return res.json() as Promise<Cart>;
    },
    onMutate: async (locked) => {
      await queryClient.cancelQueries({ queryKey: ["cart", orgId] });
      const previousCart = queryClient.getQueryData<Cart>(["cart", orgId]);

      if (previousCart) {
        queryClient.setQueryData<Cart>(["cart", orgId], {
          ...previousCart,
          locked_by: locked ? "optimistic" : null,
          locked_at: locked ? new Date().toISOString() : null,
          locked_by_user: locked ? previousCart.locked_by_user : null,
        });
      }

      return { previousCart };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousCart) {
        queryClient.setQueryData(["cart", orgId], context.previousCart);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["cart", orgId] });
    },
  });
}
