"use client";

import Image from "next/image";
import { toast } from "sonner";
import { Minus, Plus, Trash2, Loader2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUpdateCartItem, useRemoveCartItem } from "@/hooks/useCart";
import { formatPrice } from "@/lib/utils/format";

interface CartItemRowProps {
  id: string;
  productName: string;
  productPrice: number;
  productImageUrl: string | null;
  quantity: number;
  orgId: string;
  locked?: boolean;
}

export function CartItemRow({ id, productName, productPrice, productImageUrl, quantity, orgId, locked }: CartItemRowProps) {
  const updateItem = useUpdateCartItem(orgId);
  const removeItem = useRemoveCartItem(orgId);

  const onError = (error: Error) => toast.error(error.message);

  const handleDecrement = () => {
    if (quantity <= 1) {
      removeItem.mutate(id, { onError });
    } else {
      updateItem.mutate({ itemId: id, quantity: quantity - 1 }, { onError });
    }
  };

  const handleIncrement = () => {
    updateItem.mutate({ itemId: id, quantity: quantity + 1 }, { onError });
  };

  const handleRemove = () => {
    removeItem.mutate(id, { onError });
  };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4 border-b last:border-b-0">
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
        {productImageUrl ? (
          <Image src={productImageUrl} alt={productName} fill sizes="64px" className="object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Package className="h-6 w-6 text-muted-foreground" />
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1 basis-32">
        <p className="font-medium truncate">{productName}</p>
        <p className="text-sm text-muted-foreground">{formatPrice(productPrice)} each</p>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <Button
          aria-label={`Decrease quantity of ${productName}`}
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={handleDecrement}
          disabled={locked}
        >
          <Minus className="h-3 w-3" />
        </Button>
        <span className="w-8 text-center tabular-nums">{quantity}</span>
        <Button
          aria-label={`Increase quantity of ${productName}`}
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={handleIncrement}
          disabled={locked || quantity >= 999}
        >
          <Plus className="h-3 w-3" />
        </Button>
      </div>

      <div className="ml-auto flex items-center gap-3">
        <p className="w-20 text-right font-medium tabular-nums">
          {formatPrice(productPrice * quantity)}
        </p>
        <Button
          aria-label={`Remove from cart of ${productName}`}
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-destructive"
          onClick={handleRemove}
          disabled={locked}
        >
          {removeItem.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )}
        </Button>
      </div>
    </div>
  );
}
