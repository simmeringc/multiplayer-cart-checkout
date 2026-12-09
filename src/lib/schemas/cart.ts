import { z } from "zod";

export const addToCartSchema = z.object({
  productId: z.uuid(),
  quantity: z.number().int().min(1).max(99),
});

// Either a new total or a change. The cart's +/- buttons send a change, so
// two teammates pressing "+" at the same time add two.
export const updateCartItemSchema = z.union([
  z.object({ quantity: z.number().int().min(0).max(999) }).strict(),
  z.object({ delta: z.number().int().min(-99).max(99).refine((d) => d !== 0) }).strict(),
]);

export const toggleCartLockSchema = z.object({
  locked: z.boolean(),
});

export const orderIdSchema = z.object({
  orderId: z.uuid(),
});

export const joinTeamSchema = z.object({
  code: z.string().min(1).max(64),
});
