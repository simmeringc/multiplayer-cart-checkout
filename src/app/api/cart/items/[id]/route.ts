import { z } from "zod";
import { callRpc, jsonError, parseBody, rpcResponse, withTeam } from "@/lib/api/respond";
import { updateCartItemSchema } from "@/lib/schemas/cart";

type Params = { params: Promise<{ id: string }> };

async function update(id: string, change: { quantity: number } | { delta: number }) {
  return withTeam(async ({ supabase }) => {
    if (!z.uuid().safeParse(id).success) return jsonError("Item not found.", 404);
    const result =
      "delta" in change
        ? await callRpc(supabase, "adjust_cart_item", { p_item_id: id, p_delta: change.delta })
        : await callRpc(supabase, "set_cart_item_quantity", {
            p_item_id: id,
            p_quantity: change.quantity,
          });
    return rpcResponse(result);
  });
}

export async function PATCH(req: Request, { params }: Params) {
  const body = await parseBody(req, updateCartItemSchema);
  if (body.error) return body.error;
  return update((await params).id, body.data);
}

export async function DELETE(_req: Request, { params }: Params) {
  return update((await params).id, { quantity: 0 });
}
