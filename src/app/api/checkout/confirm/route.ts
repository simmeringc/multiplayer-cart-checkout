import { callRpc, parseBody, rpcResponse, withTeam } from "@/lib/api/respond";
import { orderIdSchema } from "@/lib/schemas/cart";

// Simulated payment: marks the order paid and removes the purchased
// quantities from the shared cart in one transaction.
export async function POST(req: Request) {
  return withTeam(async ({ supabase }) => {
    const body = await parseBody(req, orderIdSchema);
    if (body.error) return body.error;

    const result = await callRpc(supabase, "confirm_checkout", { p_order_id: body.data.orderId });
    return rpcResponse(result, (data) => ({ order_id: data.order_id }));
  });
}
