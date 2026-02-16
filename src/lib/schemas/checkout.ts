import { z } from "zod";

export const checkoutStatusResponseSchema = z.object({
  active: z.boolean(),
  order: z
    .object({
      id: z.string().uuid(),
      created_by: z.string().uuid(),
      expires_at: z.string(),
      total_amount: z.number(),
    })
    .optional(),
  user: z
    .object({
      first_name: z.string().nullable(),
      last_name: z.string().nullable(),
    })
    .optional(),
});

export type CheckoutStatusResponse = z.infer<typeof checkoutStatusResponseSchema>;

export const createCheckoutResponseSchema = z.object({
  id: z.string().uuid(),
  org_id: z.string().uuid(),
  created_by: z.string().uuid(),
  status: z.literal("pending"),
  total_amount: z.number(),
  expires_at: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
  order_items: z.array(
    z.object({
      id: z.string().uuid(),
      order_id: z.string().uuid(),
      product_id: z.string().uuid(),
      product_name: z.string(),
      product_price: z.number(),
      quantity: z.number(),
      created_at: z.string(),
    })
  ),
});

export type CreateCheckoutResponse = z.infer<typeof createCheckoutResponseSchema>;

export const cancelCheckoutResponseSchema = z.object({
  success: z.literal(true),
  order_id: z.string().uuid(),
});

export type CancelCheckoutResponse = z.infer<typeof cancelCheckoutResponseSchema>;

export const confirmPaymentResponseSchema = z.object({
  success: z.literal(true),
  order: z.object({
    id: z.string().uuid(),
    status: z.literal("paid"),
    total_amount: z.number(),
  }),
});

export type ConfirmPaymentResponse = z.infer<typeof confirmPaymentResponseSchema>;
