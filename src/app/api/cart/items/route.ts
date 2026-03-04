import { callRpc, parseBody, rpcResponse, withTeam } from "@/lib/api/respond";
import { addToCartSchema } from "@/lib/schemas/cart";

export async function POST(req: Request) {
  return withTeam(async ({ supabase }) => {
    const body = await parseBody(req, addToCartSchema);
    if (body.error) return body.error;

    const result = await callRpc(supabase, "add_to_cart", {
      p_product_id: body.data.productId,
      p_quantity: body.data.quantity,
    });
    return rpcResponse(result);
  });
}
