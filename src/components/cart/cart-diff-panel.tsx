"use client";

import { X, GitCompareArrows, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SnapshotLink } from "./snapshot-link";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils/format";
import type { CartDiffResponse } from "@/lib/schemas/cart-diff";

interface CartDiffPanelProps {
  diff: CartDiffResponse;
  onDismiss: () => void;
}

function endedNote(diff: CartDiffResponse) {
  const time = diff.ended_at
    ? new Date(diff.ended_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : null;
  const what = diff.outcome === "expired" ? "expired" : "was cancelled";
  return `Checkout ${what}${time ? ` at ${time}` : ""}. Everyone’s edits are still here. Check out again to review the current cart.`;
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "added":
      return (
        <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900 dark:text-green-300">
          Added
        </span>
      );
    case "removed":
      return (
        <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-900 dark:text-red-300">
          Removed
        </span>
      );
    case "increased":
      return (
        <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-900 dark:text-blue-300">
          Qty increased
        </span>
      );
    case "decreased":
      return (
        <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-900 dark:text-amber-300">
          Qty decreased
        </span>
      );
    case "price_changed":
      return (
        <span className="inline-flex items-center rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700 dark:bg-purple-900 dark:text-purple-300">
          Price changed
        </span>
      );
    default:
      return null;
  }
}

export function CartDiffPanel({ diff, onDismiss }: CartDiffPanelProps) {
  const changedItems = diff.items.filter((item) => item.status !== "unchanged" || item.price_changed);

  if (changedItems.length === 0) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitCompareArrows className="h-5 w-5 text-muted-foreground" />
              <CardTitle>Changes since checkout began</CardTitle>
            </div>
            <Button variant="ghost" size="icon" className="size-11 shrink-0 md:size-8" onClick={onDismiss} aria-label="Dismiss changes">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">The cart matches the order you reviewed.</p>
          <p className="mt-1 text-sm text-muted-foreground">{endedNote(diff)}</p>
          <SnapshotLink orderId={diff.order_id} />
        </CardContent>
      </Card>
    );
  }

  const parts: string[] = [];
  if (diff.summary.added > 0) parts.push(`${diff.summary.added} added`);
  if (diff.summary.removed > 0) parts.push(`${diff.summary.removed} removed`);
  if (diff.summary.increased > 0 || diff.summary.decreased > 0) {
    const qtyCount = diff.summary.increased + diff.summary.decreased;
    parts.push(`${qtyCount} quantity ${qtyCount !== 1 ? "changes" : "change"}`);
  }
  if (diff.summary.price_changed > 0) {
    parts.push(`${diff.summary.price_changed} price ${diff.summary.price_changed !== 1 ? "changes" : "change"}`);
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-5 w-5 text-muted-foreground" />
            <CardTitle>Changes since checkout began</CardTitle>
          </div>
          <Button variant="ghost" size="icon" className="size-11 shrink-0 md:size-8" onClick={onDismiss} aria-label="Dismiss changes">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">{parts.join(", ")} compared with your original order.</p>
        <p className="text-sm text-muted-foreground">{endedNote(diff)}</p>
        <SnapshotLink orderId={diff.order_id} />
      </CardHeader>
      <CardContent>
        <div>
          {changedItems.map((item) => {
            const snapshotTotal = item.snapshot_quantity * item.snapshot_price;
            const currentTotal = item.current_quantity * item.current_price;

            return (
              <div
                key={item.product_id}
                className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[1fr_auto_9rem] sm:gap-4 py-3 border-b last:border-b-0"
              >
                <div className="min-w-0">
                  <p className={`font-medium text-sm truncate ${item.status === "removed" ? "line-through text-muted-foreground" : ""}`}>
                    {item.product_name}
                  </p>
                  <p className={`text-xs text-muted-foreground ${item.status === "removed" ? "line-through" : ""}`}>
                    {formatPrice(item.status === "removed" ? item.snapshot_price : item.current_price)} each
                  </p>
                  {!!item.editors?.length && (
                    <p className="mt-1 break-words text-xs text-muted-foreground">
                      Edited during checkout by {item.editors.join(", ")}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 max-sm:col-span-2 max-sm:row-start-2">
                  {item.price_changed && <StatusBadge status="price_changed" />}
                  {item.status !== "unchanged" && <StatusBadge status={item.status} />}
                </div>
                <div className="text-sm tabular-nums text-right max-sm:col-start-2 max-sm:row-start-1 space-y-0.5">
                  {item.status === "added" && (
                    <span className="block">qty {item.current_quantity}</span>
                  )}
                  {item.status === "removed" && (
                    <span className="block text-muted-foreground line-through">qty {item.snapshot_quantity}</span>
                  )}
                  {(item.status === "increased" || item.status === "decreased") && (
                    <span className="flex items-center justify-end gap-1">
                      {item.snapshot_quantity}
                      <ArrowRight className="h-3 w-3 text-muted-foreground" />
                      {item.current_quantity}
                    </span>
                  )}
                  {item.status === "unchanged" && item.price_changed && (
                    <span className="block text-muted-foreground">qty {item.current_quantity}</span>
                  )}
                  {item.status === "added" && (
                    <span className="block text-xs text-green-700 dark:text-green-300 font-medium">
                      +{formatPrice(currentTotal)}
                    </span>
                  )}
                  {item.status === "removed" && (
                    <span className="block text-xs text-red-700 dark:text-red-300 line-through">
                      {formatPrice(snapshotTotal)}
                    </span>
                  )}
                  {snapshotTotal !== currentTotal && item.status !== "added" && item.status !== "removed" && (
                    <span className="flex items-center justify-end gap-1 text-xs">
                      <span className="text-muted-foreground">{formatPrice(snapshotTotal)}</span>
                      <ArrowRight className="h-2.5 w-2.5 text-muted-foreground" />
                      <span className="font-medium">{formatPrice(currentTotal)}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
