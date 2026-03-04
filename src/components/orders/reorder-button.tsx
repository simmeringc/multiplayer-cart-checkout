"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RefreshCw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReorder } from "@/hooks/useOrders";

interface ReorderButtonProps {
  orderId: string;
}

export function ReorderButton({ orderId }: ReorderButtonProps) {
  const router = useRouter();
  const reorder = useReorder();

  async function handleReorder() {
    try {
      const result = await reorder.mutateAsync(orderId);

      if (result.added.length > 0) {
        toast.success("Items added to cart");
        if (result.skipped.length > 0) {
          const skippedNames = result.skipped.map((s) => s.product_name).join(", ");
          toast.warning(`Skipped: ${skippedNames} (no longer available)`);
        }
        router.push("/cart");
      } else {
        toast.error("No items could be added", {
          description: "All products from this order are no longer available.",
        });
        reorder.reset();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not add these items to the cart.";
      toast.error(message);
      reorder.reset();
    }
  }

  const isLoading = reorder.isPending || reorder.isSuccess;

  return (
    <Button onClick={handleReorder} disabled={isLoading}>
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Adding to cart...
        </>
      ) : (
        <>
          <RefreshCw className="h-4 w-4" />
          Order again
        </>
      )}
    </Button>
  );
}
