"use client";

import { useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { ShoppingCart, Check, Package, Minus, Plus, Loader2, Lock } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAddToCart, useCart } from "@/hooks/useCart";
import { useTeam } from "@/hooks/useTeam";
import { formatPrice } from "@/lib/utils/format";

interface ProductCardProps {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
}

export function ProductCard({ id, name, description, price, imageUrl }: ProductCardProps) {
  const { data: org } = useTeam();
  const addToCart = useAddToCart(org?.id);
  const { data: cart } = useCart(org?.id);
  const isCartLocked = cart?.locked_by != null && !cart.locked_by_me;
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
        onError: (error) => toast.error(error.message),
      }
    );
  };

  return (
    <Card className="flex flex-col overflow-hidden pt-0">
      {imageUrl ? (
        <div className="relative aspect-[4/3] w-full bg-muted">
          <Image
            src={imageUrl}
            alt={name}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
      ) : (
        <div className="flex aspect-[4/3] w-full items-center justify-center bg-muted">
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
            aria-label={`Decrease quantity of ${name}`}
            variant="outline"
            size="icon"
            className="size-11 md:size-8"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            disabled={quantity <= 1 || addToCart.isPending || isCartLocked}
          >
            <Minus className="h-3 w-3" />
          </Button>
          <span className="w-8 text-center tabular-nums font-medium" aria-live="polite">{quantity}</span>
          <Button
            aria-label={`Increase quantity of ${name}`}
            variant="outline"
            size="icon"
            className="size-11 md:size-8"
            onClick={() => setQuantity((q) => Math.min(99, q + 1))}
            disabled={quantity >= 99 || addToCart.isPending || isCartLocked}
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
              Added
            </>
          ) : addToCart.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Adding...
            </>
          ) : (
            <>
              <ShoppingCart className="mr-2 h-4 w-4" />
              Add to cart ({quantity})
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  );
}
