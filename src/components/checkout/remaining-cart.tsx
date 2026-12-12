"use client";

import Link from "next/link";
import { useCart } from "@/hooks/useCart";
import { formatPrice } from "@/lib/utils/format";

export function RemainingCart({ orgId }: { orgId: string }) {
  const { data, isLoading, isError } = useCart(orgId);
  return (
    <section className="space-y-2 text-left text-sm" aria-live="polite">
      <div className="flex justify-between gap-2">
        <h2 className="font-semibold">In the team cart now</h2>
        <Link className="underline" href="/cart">
          View cart
        </Link>
      </div>
      {isLoading ? (
        <p>Checking the cart…</p>
      ) : isError || !data ? (
        <p>Couldn’t load the current cart.</p>
      ) : data.cart_items.length === 0 ? (
        <p className="text-muted-foreground">The team cart is empty.</p>
      ) : (
        <ul className="space-y-2">
          {data.cart_items.map(({ id, products, quantity }) => (
            <li key={id} className="flex justify-between gap-3">
              <span>
                {quantity} × {products?.name ?? "Unavailable product"}
              </span>
              {products && <span className="tabular-nums">{formatPrice(products.price * quantity)}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
