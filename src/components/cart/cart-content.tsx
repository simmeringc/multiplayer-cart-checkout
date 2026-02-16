"use client";

import Link from "next/link";
import { ShoppingCart, Loader2 } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { CartItemRow } from "./cart-item-row";
import { CartSummary } from "./cart-summary";

interface CartContentProps {
  orgId: string;
}

export function CartContent({ orgId }: CartContentProps) {
  const { data: cart, isLoading, error } = useCart(orgId);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return <p className="text-destructive">Failed to load cart.</p>;
  }

  const items = (cart?.cart_items ?? []).filter(
    (item) => item.products && Object.keys(item.products).length > 0
  );

  if (items.length === 0) {
    return (
      <div className="text-center py-12">
        <ShoppingCart className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
        <p className="text-muted-foreground mb-4">Your cart is empty.</p>
        <Link
          href="/products"
          className="text-primary underline hover:no-underline"
        >
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2">
        {items.map((item) => (
          <CartItemRow
            key={item.id}
            id={item.id}
            productName={item.products.name}
            productPrice={item.products.price}
            quantity={item.quantity}
            orgId={orgId}
          />
        ))}
      </div>
      <div>
        <CartSummary items={items} />
      </div>
    </div>
  );
}
