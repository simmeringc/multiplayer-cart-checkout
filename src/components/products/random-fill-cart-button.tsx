"use client";

import { useState } from "react";
import { Shuffle, Loader2, Check } from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { Button } from "@/components/ui/button";
import { useAddToCart } from "@/hooks/useCart";
import { useOrg } from "@/hooks/useOrg";

interface Product {
  id: string;
  name: string;
}

interface RandomFillCartButtonProps {
  products: Product[];
}

export function RandomFillCartButton({ products }: RandomFillCartButtonProps) {
  const { userId } = useAuth();
  const { data: org } = useOrg(userId);
  const addToCart = useAddToCart(org?.id);
  const [filling, setFilling] = useState(false);
  const [done, setDone] = useState(false);

  async function handleFill() {
    if (!org?.id || products.length === 0) return;

    setFilling(true);

    // Pick at least 3 products (or all if fewer than 3)
    const min = Math.min(3, products.length);
    const count = min + Math.floor(Math.random() * (products.length - min + 1));

    // Shuffle and pick
    const shuffled = [...products].sort(() => Math.random() - 0.5);
    const picked = shuffled.slice(0, count);

    // Add sequentially to avoid race conditions
    for (const product of picked) {
      const quantity = 1 + Math.floor(Math.random() * 5);
      await addToCart.mutateAsync({ productId: product.id, quantity });
    }

    setFilling(false);
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  }

  return (
    <Button
      variant="outline"
      onClick={handleFill}
      disabled={filling || done || !org?.id}
    >
      {done ? (
        <>
          <Check className="mr-2 h-4 w-4" />
          Cart filled!
        </>
      ) : filling ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Filling cart...
        </>
      ) : (
        <>
          <Shuffle className="mr-2 h-4 w-4" />
          Random Fill Cart
        </>
      )}
    </Button>
  );
}
