// Error codes returned by the database functions, with HTTP statuses and
// the message shown to shoppers.

export type RpcResult = Record<string, unknown> & { ok?: boolean; error?: string };

const STATUS: Record<string, number> = {
  not_a_member: 403,
  invalid_quantity: 400,
  product_unavailable: 404,
  item_not_found: 404,
  cart_locked: 423,
  not_lock_holder: 403,
  cart_empty: 400,
  cart_has_retired_products: 409,
  checkout_in_progress: 409,
  order_not_found: 404,
  checkout_not_pending: 409,
  not_checkout_owner: 403,
  checkout_expired: 410,
  order_not_paid: 409,
  invite_not_found: 404,
};

export function errorStatus(code: string): number {
  return STATUS[code] ?? 400;
}

export function errorMessage(result: RpcResult): string {
  const lockedBy = (result.locked_by_name as string | undefined) ?? "a teammate";
  const shopper = (result.created_by_name as string | undefined) ?? "A teammate";

  switch (result.error) {
    case "not_a_member":
      return "You are not on a team yet. Refresh the page to set one up.";
    case "invalid_quantity":
      return "That quantity is not allowed.";
    case "product_unavailable":
      return "That product is no longer available.";
    case "item_not_found":
      return "That item is no longer in the cart.";
    case "cart_locked":
      return `The cart is locked by ${lockedBy}.`;
    case "not_lock_holder":
      return `Only ${lockedBy} or a team admin can unlock the cart.`;
    case "cart_empty":
      return "The cart is empty.";
    case "cart_has_retired_products": {
      const names = Array.isArray(result.product_names) ? (result.product_names as string[]) : [];
      if (names.length === 0) return "Remove products that are no longer sold before checking out.";
      return `Remove ${names.join(", ")} before checking out. ${names.length === 1 ? "It is" : "They are"} no longer sold.`;
    }
    case "checkout_in_progress":
      return `${shopper} is already checking out.`;
    case "order_not_found":
      return "Order not found.";
    case "checkout_not_pending":
      return "This checkout has already finished.";
    case "not_checkout_owner":
      return "Only the teammate who started this checkout can do that.";
    case "checkout_expired":
      return "This checkout expired.";
    case "order_not_paid":
      return "Only paid orders can be ordered again.";
    case "invite_not_found":
      return "This invite link is not valid.";
    default:
      return "Something went wrong. Please try again.";
  }
}
