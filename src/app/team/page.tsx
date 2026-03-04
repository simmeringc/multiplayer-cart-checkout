import { redirect } from "next/navigation";
import { getTeamContext } from "@/lib/team/context";
import { TeamPanel } from "@/components/team/team-panel";

export default async function TeamPage() {
  const team = await getTeamContext();
  if (!team) redirect("/sign-in");

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-8">
      <h1 className="mb-6 text-2xl font-bold">Team</h1>
      <TeamPanel />
    </div>
  );
}
