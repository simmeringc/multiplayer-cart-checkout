"use client";

import { Camera, Package } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/utils/format";
import { useFeatureFlags } from "@/lib/stores/feature-flags";

interface SnapshotItem {
  product_id: string;
  product_name: string;
  product_price: number;
  quantity: number;
  products?: { image_url: string | null } | null;
}

interface CartSnapshotPanelProps {
  items: SnapshotItem[];
  totalAmount: number;
}

export function CartSnapshotPanel({ items, totalAmount }: CartSnapshotPanelProps) {
  const sortByPrice = useFeatureFlags((s) => s.sortByPrice);
  const sortedItems = [...items].sort((a, b) => sortByPrice
    ? (b.product_price * b.quantity) - (a.product_price * a.quantity)
    : a.product_name.localeCompare(b.product_name)
  );

  return (
    <Card className="bg-muted/30">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-muted-foreground" />
            <CardTitle>Checkout Snapshot</CardTitle>
          </div>
          <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
            Read-only
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div>
          {sortedItems.map((item) => {
            const imageUrl = item.products?.image_url ?? null;
            return (
              <div
                key={item.product_id}
                className="flex items-center gap-4 py-3 border-b last:border-b-0"
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-muted">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={item.product_name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Package className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{item.product_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatPrice(item.product_price)} x {item.quantity}
                  </p>
                </div>
                <p className="text-sm font-medium tabular-nums">
                  {formatPrice(item.product_price * item.quantity)}
                </p>
              </div>
            );
          })}
        </div>
      </CardContent>
      <CardFooter className="flex-col gap-2">
        <Separator />
        <div className="flex justify-between w-full pt-1">
          <span className="font-semibold">Snapshot Total</span>
          <span className="font-semibold tabular-nums">{formatPrice(totalAmount)}</span>
        </div>
      </CardFooter>
    </Card>
  );
}
