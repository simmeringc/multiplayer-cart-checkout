import { z } from "zod";

export const reorderResponseSchema = z.object({
  added: z.array(
    z.object({
      product_id: z.string().uuid(),
      product_name: z.string(),
      quantity: z.number(),
    })
  ),
  skipped: z.array(
    z.object({
      product_id: z.string().uuid(),
      product_name: z.string(),
      reason: z.string(),
    })
  ),
});

export type ReorderResponse = z.infer<typeof reorderResponseSchema>;
