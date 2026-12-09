/** How long the shopper's latest ended checkout keeps showing its changes list. */
export const LATEST_WINDOW_MS = 60 * 60 * 1000;

export type DiffCheck =
  | { ok: true }
  | { ok: false; status: 404 | 409; error: string; code?: "pending" | "paid" };

interface DiffCheckInput {
  /** True when the caller asked for "latest" instead of one order id. */
  latest: boolean;
  status: string;
  endedAt: string;
  /** Another checkout for the team started after this one. */
  hasNewerOrder: boolean;
  now: number;
}

/**
 * Whether an order has a changes list to show. Only cancelled and expired
 * checkouts do, and only while no newer checkout exists for the team. "Latest"
 * is stricter than a link to one order: it also needs the checkout to be
 * recent, so a list that is long out of date does not turn up on its own.
 */
export function checkDiffEligible(input: DiffCheckInput): DiffCheck {
  if (input.status === "pending" || input.status === "paid") {
    return {
      ok: false,
      // A missing "latest" is normal. An explicit id that points at a live or paid order is a 409.
      status: input.latest ? 404 : 409,
      error: input.status === "paid" ? "This checkout was paid." : "This checkout is still open.",
      code: input.status,
    };
  }
  if (input.hasNewerOrder) {
    return { ok: false, status: 404, error: "Checkout not found." };
  }
  if (input.latest && input.now - new Date(input.endedAt).getTime() > LATEST_WINDOW_MS) {
    return { ok: false, status: 404, error: "Checkout not found." };
  }
  return { ok: true };
}
