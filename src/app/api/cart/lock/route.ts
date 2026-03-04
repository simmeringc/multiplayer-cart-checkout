import { callRpc, parseBody, rpcResponse, withTeam } from "@/lib/api/respond";
import { toggleCartLockSchema } from "@/lib/schemas/cart";

export async function POST(req: Request) {
  return withTeam(async ({ supabase }) => {
    const body = await parseBody(req, toggleCartLockSchema);
    if (body.error) return body.error;

    const result = await callRpc(supabase, "set_cart_lock", { p_locked: body.data.locked });
    return rpcResponse(result);
  });
}
