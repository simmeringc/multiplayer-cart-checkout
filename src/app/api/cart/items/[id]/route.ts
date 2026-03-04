import { z } from "zod";
import { callRpc, jsonError, parseBody, rpcResponse, withTeam } from "@/lib/api/respond";
import { updateCartItemSchema } from "@/lib/schemas/cart";

type Params = { params: Promise<{ id: string }> };

async function setQuantity(id: string, quantity: number) {
  return withTeam(async ({ supabase }) => {
    if (!z.uuid().safeParse(id).success) return jsonError("Item not found.", 404);
    const result = await callRpc(supabase, "set_cart_item_quantity", {
      p_item_id: id,
      p_quantity: quantity,
    });
    return rpcResponse(result);
  });
}

export async function PATCH(req: Request, { params }: Params) {
  const body = await parseBody(req, updateCartItemSchema);
  if (body.error) return body.error;
  return setQuantity((await params).id, body.data.quantity);
}

export async function DELETE(_req: Request, { params }: Params) {
  return setQuantity((await params).id, 0);
}
