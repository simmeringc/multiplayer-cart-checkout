import Link from "next/link";
import { redirect } from "next/navigation";
import { getTeamContext } from "@/lib/team/context";
import { createSupabaseServer } from "@/lib/supabase/server";
import { callRpc } from "@/lib/api/respond";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { JoinTeamButton } from "@/components/team/join-team-button";

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const team = await getTeamContext();
  if (!team) redirect("/sign-in");

  const { code } = await params;
  const invite = await callRpc(createSupabaseServer(), "get_invite", { p_invite_code: code });

  return (
    <div className="mx-auto flex max-w-md justify-center p-4 py-12 sm:p-8">
      <Card className="w-full">
        {invite.error ? (
          <>
            <CardHeader>
              <CardTitle>Invite not found</CardTitle>
              <CardDescription>
                This invite link is not valid. Ask a teammate to copy it again from their Team page.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild variant="outline">
                <Link href="/products">Back to shopping</Link>
              </Button>
            </CardFooter>
          </>
        ) : invite.already_member ? (
          <>
            <CardHeader>
              <CardTitle>You are already on {String(invite.team_name)}</CardTitle>
            </CardHeader>
            <CardFooter>
              <Button asChild>
                <Link href="/cart">Open the team cart</Link>
              </Button>
            </CardFooter>
          </>
        ) : (
          <>
            <CardHeader>
              <CardTitle>Join {String(invite.team_name)}</CardTitle>
              <CardDescription>
                {Number(invite.member_count) === 1
                  ? "One person shops on this team so far."
                  : `${Number(invite.member_count)} people shop together on this team.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              You will leave your current team. If you are its only member, its cart and order history
              are deleted.
            </CardContent>
            <CardFooter>
              <JoinTeamButton code={code} />
            </CardFooter>
          </>
        )}
      </Card>
    </div>
  );
}
