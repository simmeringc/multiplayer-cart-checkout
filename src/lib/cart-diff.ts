import type { CartDiffItem, CartDiffResponse } from "@/lib/schemas/cart-diff";

export interface DiffLine {
  product_id: string;
  product_name: string;
  product_price: number;
  quantity: number;
}

/**
 * Compares a cancelled checkout's snapshot with the cart as it is now, so
 * the shopper can see what teammates changed while they were checking out.
 */
export function computeCartDiff(
  orderId: string,
  snapshot: DiffLine[],
  current: DiffLine[]
): CartDiffResponse {
  const snapshotMap = new Map(snapshot.map((line) => [line.product_id, line]));
  const currentMap = new Map(current.map((line) => [line.product_id, line]));
  const productIds = new Set([...snapshotMap.keys(), ...currentMap.keys()]);

  const summary = { added: 0, removed: 0, increased: 0, decreased: 0, unchanged: 0, price_changed: 0 };
  const items: CartDiffItem[] = [];

  for (const productId of productIds) {
    const before = snapshotMap.get(productId);
    const after = currentMap.get(productId);

    let status: CartDiffItem["status"];
    if (!before) status = "added";
    else if (!after) status = "removed";
    else if (after.quantity > before.quantity) status = "increased";
    else if (after.quantity < before.quantity) status = "decreased";
    else status = "unchanged";

    const snapshotPrice = before?.product_price ?? 0;
    const currentPrice = after?.product_price ?? 0;
    const priceChanged = !!before && !!after && snapshotPrice !== currentPrice;

    summary[status]++;
    if (priceChanged) summary.price_changed++;

    items.push({
      product_id: productId,
      product_name: (after ?? before)!.product_name,
      product_price: (after ?? before)!.product_price,
      snapshot_price: snapshotPrice,
      current_price: currentPrice,
      snapshot_quantity: before?.quantity ?? 0,
      current_quantity: after?.quantity ?? 0,
      status,
      price_changed: priceChanged,
    });
  }

  items.sort((a, b) => a.product_name.localeCompare(b.product_name));
  return { order_id: orderId, summary, items };
}
