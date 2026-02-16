"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ShoppingCart, Loader2 } from "lucide-react";
import { useCart, useToggleCartLock } from "@/hooks/useCart";
import { useCheckoutStatus } from "@/hooks/useCheckout";
import { useCartDiff } from "@/hooks/useCartDiff";
import { useOrder } from "@/hooks/useOrders";
import { useRealtimeCart } from "@/hooks/useRealtimeCart";
import { CartItemRow } from "./cart-item-row";
import { CartSummary } from "./cart-summary";
import { CartLockToggle } from "./cart-lock-toggle";
import { CartSnapshotPanel } from "./cart-snapshot-panel";
import { CartDiffPanel } from "./cart-diff-panel";
import { useFeatureFlags } from "@/lib/stores/feature-flags";

interface CartContentProps {
  orgId: string;
  cancelledOrderId?: string;
}

export function CartContent({ orgId, cancelledOrderId }: CartContentProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const showCartLock = useFeatureFlags((s) => s.cartLock);
  const sortByPrice = useFeatureFlags((s) => s.sortByPrice);
  const { data: cart, isLoading, error } = useCart(orgId);
  useRealtimeCart(orgId, cart?.id);
  const toggleLock = useToggleCartLock(orgId);
  const prevShowCartLock = useRef(showCartLock);

  useEffect(() => {
    if (prevShowCartLock.current && !showCartLock && cart?.locked_by != null) {
      toggleLock.mutate(false);
    }
    prevShowCartLock.current = showCartLock;
  }, [showCartLock, cart?.locked_by, toggleLock]);

  const { data: checkoutStatus } = useCheckoutStatus(orgId);
  const isCheckoutActive = checkoutStatus?.active === true;

  // For pending checkout: fetch order details for the snapshot panel
  const pendingOrderId = isCheckoutActive && !cancelledOrderId
    ? checkoutStatus.order?.id ?? null
    : null;
  const { data: pendingOrderDetail } = useOrder(pendingOrderId);

  // For post-cancel: fetch the diff
  const effectiveCancelledOrderId = isCheckoutActive ? null : cancelledOrderId ?? null;
  const { data: diff } = useCartDiff(effectiveCancelledOrderId);

  function handleDismissDiff() {
    queryClient.removeQueries({ queryKey: ["cart", "diff", cancelledOrderId] });
    router.replace("/cart");
  }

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

  const isLocked = showCartLock && cart?.locked_by != null;
  const lockedByName = cart?.locked_by_user
    ? [cart.locked_by_user.first_name, cart.locked_by_user.last_name].filter(Boolean).join(" ") || null
    : null;

  const items = (cart?.cart_items ?? [])
    .filter((item) => item.products && Object.keys(item.products).length > 0)
    .sort((a, b) => sortByPrice
      ? (b.products.price * b.quantity) - (a.products.price * a.quantity)
      : a.products.name.localeCompare(b.products.name)
    );

  // Determine visual state
  const showSnapshot = isCheckoutActive && !cancelledOrderId && !!pendingOrderDetail;
  const showDiffPanel = !!effectiveCancelledOrderId && !!diff;

  // Empty cart state (only if not in snapshot mode)
  if (items.length === 0 && !showSnapshot) {
    return (
      <div className="space-y-6">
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
        {showDiffPanel && (
          <CartDiffPanel diff={diff} onDismiss={handleDismissDiff} />
        )}
      </div>
    );
  }

  // Cart items list (shared across layouts)
  const cartItemsList = (
    <div>
      {showCartLock && (
        <div className="mb-4">
          <CartLockToggle
            orgId={orgId}
            isLocked={isLocked}
            lockedByName={lockedByName}
            lockedAt={cart?.locked_at ?? null}
          />
        </div>
      )}
      <div>
        {items.map((item) => (
          <CartItemRow
            key={item.id}
            id={item.id}
            productName={item.products.name}
            productPrice={item.products.price}
            productImageUrl={item.products.image_url}
            quantity={item.quantity}
            orgId={orgId}
            locked={isLocked}
          />
        ))}
      </div>
    </div>
  );

  // PENDING CHECKOUT: side-by-side layout
  if (showSnapshot) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <div className="space-y-6">
          {cartItemsList}
          <CartSummary items={items} orgId={orgId} isLocked={isLocked} lockedByName={lockedByName} />
        </div>
        <div>
          <CartSnapshotPanel
            items={pendingOrderDetail.order_items}
            totalAmount={pendingOrderDetail.total_amount}
          />
        </div>
      </div>
    );
  }

  // POST-CANCEL or NORMAL: standard layout with optional diff panel below
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          {cartItemsList}
        </div>
        <div>
          <CartSummary items={items} orgId={orgId} isLocked={isLocked} lockedByName={lockedByName} />
        </div>
      </div>
      {showDiffPanel && (
        <CartDiffPanel diff={diff} onDismiss={handleDismissDiff} />
      )}
    </div>
  );
}
