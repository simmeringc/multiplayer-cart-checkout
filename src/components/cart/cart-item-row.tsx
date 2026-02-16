"use client";

import { Minus, Plus, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUpdateCartItem, useRemoveCartItem } from "@/hooks/useCart";
import { formatPrice } from "@/lib/utils/format";

interface CartItemRowProps {
  id: string;
  productName: string;
  productPrice: number;
  quantity: number;
  orgId: string;
}

export function CartItemRow({ id, productName, productPrice, quantity, orgId }: CartItemRowProps) {
  const updateItem = useUpdateCartItem(orgId);
  const removeItem = useRemoveCartItem(orgId);

  const handleDecrement = () => {
    if (quantity <= 1) {
      removeItem.mutate(id);
    } else {
      updateItem.mutate({ itemId: id, quantity: quantity - 1 });
    }
  };

  const handleIncrement = () => {
    updateItem.mutate({ itemId: id, quantity: quantity + 1 });
  };

  const handleRemove = () => {
    removeItem.mutate(id);
  };

  return (
    <div className="flex items-center justify-between py-4 border-b last:border-b-0">
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{productName}</p>
        <p className="text-sm text-muted-foreground">{formatPrice(productPrice)} each</p>
      </div>

      <div className="flex items-center gap-2 mx-4">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={handleDecrement}
        >
          <Minus className="h-3 w-3" />
        </Button>
        <span className="w-8 text-center tabular-nums">{quantity}</span>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={handleIncrement}
        >
          <Plus className="h-3 w-3" />
        </Button>
      </div>

      <div className="flex items-center gap-3">
        <p className="w-20 text-right font-medium tabular-nums">
          {formatPrice(productPrice * quantity)}
        </p>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-destructive"
          onClick={handleRemove}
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
