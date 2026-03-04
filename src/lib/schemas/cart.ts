import { z } from "zod";

export const addToCartSchema = z.object({
  productId: z.uuid(),
  quantity: z.number().int().min(1).max(99),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(999),
});

export const toggleCartLockSchema = z.object({
  locked: z.boolean(),
});

export const orderIdSchema = z.object({
  orderId: z.uuid(),
});

export const joinTeamSchema = z.object({
  code: z.string().min(1).max(64),
});
