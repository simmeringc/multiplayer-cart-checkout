import { callRpc, rpcResponse, withTeam } from "@/lib/api/respond";

export async function POST() {
  return withTeam(async ({ supabase }) => {
    const result = await callRpc(supabase, "start_checkout");
    return rpcResponse(result, (data) => ({ order_id: data.order_id }));
  });
}
