"use client";

import { Camera } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/utils/format";
import { ProductThumb } from "@/components/products/product-thumb";
import type { SnapshotItem } from "@/lib/checkout-snapshot";

interface CartSnapshotPanelProps {
  items: SnapshotItem[];
  totalAmount: number;
}

export function CartSnapshotPanel({ items, totalAmount }: CartSnapshotPanelProps) {
  const sortedItems = [...items].sort((a, b) => a.product_name.localeCompare(b.product_name));

  return (
    <Card className="bg-muted/30">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-muted-foreground" />
            <CardTitle>
              <h2>Checkout snapshot</h2>
            </CardTitle>
          </div>
          <span className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
            Read-only
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <ul role="list">
          {sortedItems.map((item) => {
            const imageUrl = item.products?.image_url ?? null;
            return (
              <li
                key={item.product_id}
                className="flex items-center gap-4 py-3 border-b last:border-b-0"
              >
                <ProductThumb src={imageUrl} alt="" size={48} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{item.product_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatPrice(item.product_price)} x {item.quantity}
                  </p>
                </div>
                <p className="text-sm font-medium tabular-nums">
                  {formatPrice(item.product_price * item.quantity)}
                </p>
              </li>
            );
          })}
        </ul>
      </CardContent>
      <CardFooter className="flex-col gap-2">
        <Separator />
        <div className="flex justify-between w-full pt-1">
          <span className="font-semibold">Snapshot total</span>
          <span className="font-semibold tabular-nums">{formatPrice(totalAmount)}</span>
        </div>
      </CardFooter>
    </Card>
  );
}
