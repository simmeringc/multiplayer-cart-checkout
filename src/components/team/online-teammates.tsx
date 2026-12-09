"use client";

import { usePresenceStore } from "@/stores/usePresenceStore";
import type { Team } from "@/hooks/useTeam";
import { cn } from "@/lib/utils";

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/** Avatars of teammates with the app open right now. */
export function OnlineTeammates({ team, className }: { team: Team; className?: string }) {
  const onlineIds = usePresenceStore((s) => s.onlineUserIds);
  const online = team.members.filter((m) => onlineIds.includes(m.id));

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span className="hidden text-xs text-muted-foreground md:inline">{team.name}</span>
      <div className="flex -space-x-2" role="group" aria-label={`${online.length} online`}>
        {online.map((member) => (
          <span
            key={member.id}
            title={`${member.name}${member.id === team.me.id ? " (you)" : ""} is online`}
            className="relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-primary text-[10px] font-semibold text-primary-foreground"
          >
            <span aria-hidden="true">{initials(member.name)}</span>
            <span className="sr-only">{member.name}</span>
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-emerald-500" />
          </span>
        ))}
      </div>
    </div>
  );
}
