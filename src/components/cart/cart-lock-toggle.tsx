"use client";

import { toast } from "sonner";
import { Lock, Unlock } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToggleCartLock } from "@/hooks/useCart";

interface CartLockToggleProps {
  orgId: string;
  isLocked: boolean;
  lockedByMe: boolean;
  lockedByName: string | null;
  lockedAt: string | null;
  isAdmin: boolean;
}

function formatLockTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * Locking freezes the cart for everyone except the person holding the lock.
 * Only the holder or a team admin can unlock it.
 */
export function CartLockToggle({
  orgId,
  isLocked,
  lockedByMe,
  lockedByName,
  lockedAt,
  isAdmin,
}: CartLockToggleProps) {
  const toggleLock = useToggleCartLock(orgId);
  const canToggle = !isLocked || lockedByMe || isAdmin;

  const handleToggle = (checked: boolean) => {
    toggleLock.mutate(checked, { onError: (error) => toast.error(error.message) });
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
      <div className="flex items-center gap-2 text-sm" role="status">
        {isLocked ? (
          <>
            <Lock className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <span className="text-blue-800 dark:text-blue-200">
              {lockedByMe ? "You locked the cart" : `Locked by ${lockedByName || "a teammate"}`}
              {lockedAt && <> at {formatLockTime(lockedAt)}</>}
              {lockedByMe && ". Only you can edit it."}
              {!lockedByMe && isAdmin && ". As an admin, you can unlock it."}
            </span>
          </>
        ) : (
          <>
            <Unlock className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="text-muted-foreground">Lock the cart so only you can edit it</span>
          </>
        )}
      </div>
      <Switch
        aria-label={isLocked ? "Unlock the cart" : "Lock the cart"}
        checked={isLocked}
        onCheckedChange={handleToggle}
        disabled={toggleLock.isPending || !canToggle}
      />
    </div>
  );
}
