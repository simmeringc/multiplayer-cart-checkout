import { callRpc, rpcResponse, withTeam } from "@/lib/api/respond";

export async function GET() {
  return withTeam(async ({ supabase }) => {
    return rpcResponse(await callRpc(supabase, "get_checkout_status"));
  });
}
