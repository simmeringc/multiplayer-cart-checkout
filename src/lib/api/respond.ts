import "server-only";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { createSupabaseServer, type SupabaseServer } from "@/lib/supabase/server";
import { getTeamContext, type TeamContext } from "@/lib/team/context";
import { errorMessage, errorStatus, type RpcResult } from "./errors";

export function jsonError(message: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/** Turns a database function result into a response, mapping error codes. */
export function rpcResponse(result: RpcResult, ok: (data: RpcResult) => unknown = (data) => data) {
  if (result.error) {
    return jsonError(errorMessage(result), errorStatus(result.error), { code: result.error });
  }
  return NextResponse.json(ok(result));
}

interface HandlerContext {
  team: TeamContext;
  supabase: SupabaseServer;
}

/** Runs an API handler for a signed-in team member, with uniform errors. */
export async function withTeam(handler: (ctx: HandlerContext) => Promise<Response>) {
  try {
    const team = await getTeamContext();
    if (!team) return jsonError("Sign in to continue.", 401);
    return await handler({ team, supabase: createSupabaseServer() });
  } catch (error) {
    console.error(error);
    return jsonError("Something went wrong. Please try again.", 500);
  }
}

export async function parseBody<T>(req: Request, schema: ZodType<T>) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  return parsed.success ? { data: parsed.data } : { error: jsonError("Invalid request.", 400) };
}

/** Calls a database function as the signed-in user. */
export async function callRpc(
  supabase: SupabaseServer,
  fn: string,
  args: Record<string, unknown> = {}
): Promise<RpcResult> {
  // The generated types know every function; the name is checked by tests.
  const { data, error } = await supabase.rpc(fn as never, args as never);
  if (error) throw new Error(`${fn} failed: ${error.message}`);
  return data as RpcResult;
}
