"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useTeam } from "@/hooks/useTeam";
import { usePresenceStore } from "@/stores/usePresenceStore";

export function TeamPanel() {
  const { data: team, isLoading, error } = useTeam();
  const onlineIds = usePresenceStore((s) => s.onlineUserIds);
  const [copied, setCopied] = useState(false);

  if (isLoading) {
    return <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />;
  }
  if (error || !team) {
    return <p className="text-destructive">Failed to load your team.</p>;
  }

  const inviteUrl =
    typeof window === "undefined" ? "" : `${window.location.origin}/join/${team.invite_code}`;

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy. Select the link and copy it instead.");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Invite teammates</CardTitle>
          <CardDescription>
            Anyone who opens this link and signs in joins {team.name} and shares its cart.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Input readOnly value={inviteUrl} aria-label="Invite link" onFocus={(e) => e.target.select()} />
          <Button variant="outline" onClick={copyInvite} className="shrink-0">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{team.name}</CardTitle>
          <CardDescription>
            {team.members.length} {team.members.length === 1 ? "member" : "members"}. Admins can
            unlock the cart and cancel anyone&apos;s checkout.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {team.members.map((member) => {
              const online = member.id === team.me.id || onlineIds.includes(member.id);
              return (
                <li key={member.id} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${online ? "bg-emerald-500" : "bg-muted-foreground/30"}`}
                      aria-hidden="true"
                    />
                    <span className="sr-only">{online ? "Online:" : "Offline:"}</span>
                    <span className="font-medium">
                      {member.name}
                      {member.id === team.me.id && (
                        <span className="text-muted-foreground"> (you)</span>
                      )}
                    </span>
                  </div>
                  <Badge variant={member.role === "admin" ? "default" : "secondary"}>
                    {member.role === "admin" ? "Admin" : "Member"}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
