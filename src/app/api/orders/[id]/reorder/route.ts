import { z } from "zod";
import { callRpc, jsonError, rpcResponse, withTeam } from "@/lib/api/respond";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withTeam(async ({ supabase }) => {
    if (!z.uuid().safeParse(id).success) return jsonError("Order not found.", 404);
    const result = await callRpc(supabase, "reorder", { p_order_id: id });
    return rpcResponse(result, (data) => ({ added: data.added, skipped: data.skipped }));
  });
}
