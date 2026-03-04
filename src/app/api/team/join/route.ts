import { callRpc, parseBody, rpcResponse, withTeam } from "@/lib/api/respond";
import { joinTeamSchema } from "@/lib/schemas/cart";

export async function POST(req: Request) {
  return withTeam(async ({ supabase }) => {
    const body = await parseBody(req, joinTeamSchema);
    if (body.error) return body.error;

    const result = await callRpc(supabase, "join_team", { p_invite_code: body.data.code });
    return rpcResponse(result, (data) => ({ org_id: data.org_id }));
  });
}
