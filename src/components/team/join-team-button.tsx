"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useJoinTeam } from "@/hooks/useTeam";

export function JoinTeamButton({ code }: { code: string }) {
  const router = useRouter();
  const joinTeam = useJoinTeam();

  async function handleJoin() {
    try {
      await joinTeam.mutateAsync(code);
      toast.success("You joined the team.");
      router.push("/cart");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not join the team.");
    }
  }

  return (
    <Button onClick={handleJoin} disabled={joinTeam.isPending || joinTeam.isSuccess} className="w-full">
      {joinTeam.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
      Join team
    </Button>
  );
}
