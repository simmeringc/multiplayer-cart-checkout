import { z } from "zod";

export const cartDiffItemSchema = z.object({
  product_id: z.string().uuid(),
  product_name: z.string(),
  product_price: z.number(),
  snapshot_price: z.number(),
  current_price: z.number(),
  snapshot_quantity: z.number(),
  current_quantity: z.number(),
  status: z.enum(["added", "removed", "increased", "decreased", "unchanged"]),
  price_changed: z.boolean(),
});

export type CartDiffItem = z.infer<typeof cartDiffItemSchema>;

export const cartDiffResponseSchema = z.object({
  order_id: z.string().uuid(),
  summary: z.object({
    added: z.number(),
    removed: z.number(),
    increased: z.number(),
    decreased: z.number(),
    unchanged: z.number(),
    price_changed: z.number(),
  }),
  items: z.array(cartDiffItemSchema),
});

export type CartDiffResponse = z.infer<typeof cartDiffResponseSchema>;
