import { callRpc, parseBody, rpcResponse, withTeam } from "@/lib/api/respond";
import { orderIdSchema } from "@/lib/schemas/cart";

export async function POST(req: Request) {
  return withTeam(async ({ supabase }) => {
    const body = await parseBody(req, orderIdSchema);
    if (body.error) return body.error;

    const result = await callRpc(supabase, "cancel_checkout", { p_order_id: body.data.orderId });
    return rpcResponse(result, (data) => ({ order_id: data.order_id }));
  });
}
