"use client";

import { Lock, Unlock } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToggleCartLock } from "@/hooks/useCart";

interface CartLockToggleProps {
  orgId: string;
  isLocked: boolean;
  lockedByName: string | null;
  lockedAt: string | null;
}

function formatLockTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function CartLockToggle({ orgId, isLocked, lockedByName, lockedAt }: CartLockToggleProps) {
  const toggleLock = useToggleCartLock(orgId);

  const handleToggle = (checked: boolean) => {
    toggleLock.mutate(checked);
  };

  return (
    <div className="flex items-center justify-between rounded-lg border p-3">
      <div className="flex items-center gap-2 text-sm">
        {isLocked ? (
          <>
            <Lock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span className="text-blue-800 dark:text-blue-200">
              Locked by {lockedByName || "Unknown"}
              {lockedAt && <> at {formatLockTime(lockedAt)}</>}
            </span>
          </>
        ) : (
          <>
            <Unlock className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Lock Cart</span>
          </>
        )}
      </div>
      <Switch
        checked={isLocked}
        onCheckedChange={handleToggle}
        disabled={toggleLock.isPending}
      />
    </div>
  );
}
