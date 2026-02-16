"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { ShoppingCart, Check, Package, Minus, Plus, Loader2, Lock } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAddToCart, useCart } from "@/hooks/useCart";
import { useOrg } from "@/hooks/useOrg";
import { formatPrice } from "@/lib/utils/format";

interface ProductCardProps {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
}

export function ProductCard({ id, name, description, price, imageUrl }: ProductCardProps) {
  const { userId } = useAuth();
  const { data: org } = useOrg(userId);
  const addToCart = useAddToCart(org?.id);
  const { data: cart } = useCart(org?.id);
  const isCartLocked = cart?.locked_by != null;
  const [quantity, setQuantity] = useState(1);
  const [showAdded, setShowAdded] = useState(false);

  const handleAddToCart = () => {
    addToCart.mutate(
      { productId: id, quantity },
      {
        onSuccess: () => {
          setShowAdded(true);
          setQuantity(1);
          setTimeout(() => setShowAdded(false), 1500);
        },
      }
    );
  };

  return (
    <Card className="flex flex-col overflow-hidden">
      {imageUrl ? (
        <div className="relative h-48 w-full bg-muted">
          <img
            src={imageUrl}
            alt={name}
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <div className="flex h-48 w-full items-center justify-center bg-muted">
          <Package className="h-12 w-12 text-muted-foreground" />
        </div>
      )}
      <CardHeader>
        <CardTitle className="text-lg">{name}</CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
        <p className="mt-3 text-xl font-semibold">{formatPrice(price)}</p>
      </CardContent>
      <CardFooter className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1 || addToCart.isPending || isCartLocked}
          >
            <Minus className="h-3 w-3" />
          </Button>
          <span className="w-8 text-center tabular-nums font-medium">{quantity}</span>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => setQuantity((q) => q + 1)}
            disabled={addToCart.isPending || isCartLocked}
          >
            <Plus className="h-3 w-3" />
          </Button>
        </div>
        <Button
          onClick={handleAddToCart}
          disabled={showAdded || !org?.id || isCartLocked}
          className="w-full"
        >
          {isCartLocked ? (
            <>
              <Lock className="mr-2 h-4 w-4" />
              Cart is locked
            </>
          ) : showAdded ? (
            <>
              <Check className="mr-2 h-4 w-4" />
              Added!
            </>
          ) : addToCart.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Adding...
            </>
          ) : (
            <>
              <ShoppingCart className="mr-2 h-4 w-4" />
              Add to Cart ({quantity})
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}
