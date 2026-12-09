export interface SnapshotItem {
  product_id: string;
  product_name: string;
  product_price: number;
  quantity: number;
  products?: { image_url: string | null } | null;
}

export interface Snapshot {
  orderId: string;
  items: SnapshotItem[];
  totalAmount: number;
}

interface OrderDetailLike {
  id: string;
  status?: string;
  total_amount: number;
  order_items: SnapshotItem[];
}

/**
 * The snapshot to show for a pending checkout: the freshly fetched order when
 * it is the same checkout, otherwise the one the server rendered with the
 * page. A snapshot that belongs to a different checkout is never shown.
 */
export function pickSnapshot(
  orderId: string,
  fetched: OrderDetailLike | undefined,
  rendered: Snapshot | null
): Snapshot | null {
  if (fetched && fetched.id === orderId) {
    // A checkout that has ended has no snapshot to show.
    if (fetched.status && fetched.status !== "pending") return null;
    return { orderId, items: fetched.order_items, totalAmount: fetched.total_amount };
  }
  if (rendered && rendered.orderId === orderId) return rendered;
  return null;
}
