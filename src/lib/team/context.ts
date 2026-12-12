import "server-only";
import { cache } from "react";
import { localDemo } from "@/lib/supabase/demo";
import { createSupabaseServer } from "@/lib/supabase/server";

export interface TeamContext {
  userId: string;
  orgId: string;
  role: "admin" | "member";
}

// The proxy refreshes the session. Postgres resolves the shopper from its
// verified subject, so the browser never supplies a user or team ID here.
export const getTeamContext = cache(async (): Promise<TeamContext | null> => {
  if (!localDemo) return null;
  const client = createSupabaseServer();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return null;

  const { data, error } = await client.rpc("current_team").maybeSingle();
  if (error) throw new Error(`Failed to load team: ${error.message}`);
  if (!data) return null;

  return { userId: data.user_id, orgId: data.organization_id, role: data.role };
});
