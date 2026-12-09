"use client";

import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";

interface CountdownTimerProps {
  expiresAt: string;
  onExpired: () => void;
}

export function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// Rounds up, so the timer reads 00:00 only once the hold has actually run out.
export function getRemainingSeconds(expiresAt: string, now: number): number {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 1000));
}

export function CountdownTimer({ expiresAt, onExpired }: CountdownTimerProps) {
  const [now, setNow] = useState(() => Date.now());
  const onExpiredRef = useRef(onExpired);
  const firedForRef = useRef<string | null>(null);

  useEffect(() => {
    onExpiredRef.current = onExpired;
  }, [onExpired]);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const remaining = getRemainingSeconds(expiresAt, now);

  useEffect(() => {
    if (remaining <= 0 && firedForRef.current !== expiresAt) {
      firedForRef.current = expiresAt;
      onExpiredRef.current();
    }
  }, [remaining, expiresAt]);

  const isUrgent = remaining <= 60;

  return (
    <Badge
      role="timer"
      aria-live="off"
      variant={isUrgent ? "destructive" : "outline"}
      className={isUrgent ? "font-bold" : ""}
    >
      {formatTime(remaining)}
    </Badge>
  );
}
