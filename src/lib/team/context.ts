import "server-only";
import { localDemo } from "@/lib/supabase/demo";
import { createSupabaseServer } from "@/lib/supabase/server";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export interface TeamContext {
  clerkId: string;
  userId: string;
  orgId: string;
  role: "admin" | "member";
}

async function lookup(clerkId: string): Promise<TeamContext | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("users")
    .select("id, organization_members(organization_id, role)")
    .eq("clerk_id", clerkId)
    .maybeSingle();

  if (error) throw new Error(`Failed to load team: ${error.message}`);
  const membership = data?.organization_members;
  if (!data || !membership) return null;

  return {
    clerkId,
    userId: data.id,
    orgId: membership.organization_id,
    role: membership.role as TeamContext["role"],
  };
}

/**
 * The signed-in user's team. Users are created on first visit (and by the
 * Clerk webhook when it is configured), each with a personal team.
 */
export const getTeamContext = cache(async (): Promise<TeamContext | null> => {
  if (localDemo) {
    const { data: { user } } = await createSupabaseServer().auth.getUser();
    return user ? lookup(user.id) : null;
  }
  const { userId: clerkId } = await auth();
  if (!clerkId) return null;

  const existing = await lookup(clerkId);
  if (existing) return existing;

  const user = await currentUser();
  if (!user) return null;

  const { error } = await getSupabaseAdmin().rpc("provision_user", {
    p_clerk_id: user.id,
    p_email: user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? "",
    p_first_name: user.firstName ?? "",
    p_last_name: user.lastName ?? "",
  });
  if (error) throw new Error(`Failed to set up your team: ${error.message}`);

  return lookup(clerkId);
});
