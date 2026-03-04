import { NextResponse } from "next/server";
import { jsonError, withTeam } from "@/lib/api/respond";

export async function GET() {
  return withTeam(async ({ team, supabase }) => {
    const { data, error } = await supabase
      .from("organizations")
      .select(
        "id, name, invite_code, organization_members(role, created_at, users(id, first_name, last_name))"
      )
      .eq("id", team.orgId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!data) return jsonError("Team not found.", 404);

    const members = data.organization_members
      .filter((m) => m.users)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((m) => ({
        id: m.users!.id,
        name: [m.users!.first_name, m.users!.last_name].filter(Boolean).join(" ") || "Teammate",
        role: m.role,
      }));

    return NextResponse.json({
      id: data.id,
      name: data.name,
      invite_code: data.invite_code,
      me: { id: team.userId, role: team.role },
      members,
    });
  });
}
