"use client";

import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { ShoppingCart, Loader2 } from "lucide-react";
import { useCart, type CartItem, type CartProduct } from "@/hooks/useCart";
import { useTeam } from "@/hooks/useTeam";
import { useCheckoutStatus } from "@/hooks/useCheckout";
import { useCartDiff } from "@/hooks/useCartDiff";
import { useOrder } from "@/hooks/useOrders";
import { CartItemRow } from "./cart-item-row";
import { CartSummary } from "./cart-summary";
import { CartLockToggle } from "./cart-lock-toggle";
import { CartSnapshotPanel } from "./cart-snapshot-panel";
import { CartDiffPanel } from "./cart-diff-panel";

interface CartContentProps {
  orgId: string;
  cancelledOrderId?: string;
}

export function CartContent({ orgId, cancelledOrderId }: CartContentProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: cart, isLoading, error } = useCart(orgId);
  const { data: team } = useTeam();

  const { data: checkoutStatus } = useCheckoutStatus(orgId);
  const pending = checkoutStatus?.active ? checkoutStatus.order : null;

  // While a checkout is pending, show its frozen snapshot beside the live cart.
  const pendingOrderId = pending && !cancelledOrderId ? pending.id : null;
  const { data: pendingOrderDetail } = useOrder(pendingOrderId);

  // After a cancel, show what teammates changed since the snapshot.
  const effectiveCancelledOrderId = pending ? null : cancelledOrderId ?? null;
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

  if (error || !cart) {
    return <p className="text-destructive">Failed to load the cart.</p>;
  }

  const isLocked = cart.locked_by != null;
  const lockedByName = cart.locked_by_user
    ? [cart.locked_by_user.first_name, cart.locked_by_user.last_name].filter(Boolean).join(" ") || null
    : null;
  const editingBlocked = isLocked && !cart.locked_by_me;

  const items = cart.cart_items
    .filter((item): item is CartItem & { products: CartProduct } => item.products != null)
    .sort((a, b) => a.products.name.localeCompare(b.products.name));

  // Determine visual state
  const showSnapshot = !!pendingOrderId && !!pendingOrderDetail;
  const showDiffPanel = !!effectiveCancelledOrderId && !!diff;

  // Empty cart state (only if not in snapshot mode)
  if (items.length === 0 && !showSnapshot) {
    return (
      <div className="space-y-6">
        <div className="text-center py-12">
          <ShoppingCart className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground mb-4">The team cart is empty.</p>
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
      <div className="mb-4">
        <CartLockToggle
          orgId={orgId}
          isLocked={isLocked}
          lockedByMe={cart.locked_by_me}
          lockedByName={lockedByName}
          lockedAt={cart.locked_at}
          isAdmin={team?.me.role === "admin"}
        />
      </div>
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
            locked={editingBlocked}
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
          <CartSummary items={items} orgId={orgId} isLocked={editingBlocked} lockedByName={lockedByName} />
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
          <CartSummary items={items} orgId={orgId} isLocked={editingBlocked} lockedByName={lockedByName} />
        </div>
      </div>
      {showDiffPanel && (
        <CartDiffPanel diff={diff} onDismiss={handleDismissDiff} />
      )}
    </div>
  );
}
