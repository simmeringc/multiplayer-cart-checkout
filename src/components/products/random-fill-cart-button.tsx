"use client";

import { useState } from "react";
import { Shuffle, Loader2, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAddToCart } from "@/hooks/useCart";
import { useTeam } from "@/hooks/useTeam";

interface Product {
  id: string;
  name: string;
}

interface RandomFillCartButtonProps {
  products: Product[];
}

export function RandomFillCartButton({ products }: RandomFillCartButtonProps) {
  const { data: org } = useTeam();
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

    try {
      for (const product of picked) {
        const quantity = 1 + Math.floor(Math.random() * 5);
        await addToCart.mutateAsync({ productId: product.id, quantity });
      }
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not fill the cart.");
    } finally {
      setFilling(false);
    }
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
          Cart filled
        </>
      ) : filling ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Filling cart...
        </>
      ) : (
        <>
          <Shuffle className="mr-2 h-4 w-4" />
          Random fill
        </>
      )}
    </Button>
  );
}
