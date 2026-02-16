"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Badge } from "@/components/ui/badge";

interface CountdownTimerProps {
  expiresAt: string;
  onExpired: () => void;
}

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getRemainingSeconds(expiresAt: string): number {
  return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
}

export function CountdownTimer({ expiresAt, onExpired }: CountdownTimerProps) {
  const [remaining, setRemaining] = useState(() => getRemainingSeconds(expiresAt));
  const expiredRef = useRef(false);
  const onExpiredRef = useRef(onExpired);
  onExpiredRef.current = onExpired;

  const handleExpiry = useCallback(() => {
    if (!expiredRef.current) {
      expiredRef.current = true;
      onExpiredRef.current();
    }
  }, []);

  useEffect(() => {
    const initial = getRemainingSeconds(expiresAt);
    setRemaining(initial);
    expiredRef.current = false;

    if (initial <= 0) {
      handleExpiry();
      return;
    }

    const interval = setInterval(() => {
      const secs = getRemainingSeconds(expiresAt);
      setRemaining(secs);

      if (secs <= 0) {
        clearInterval(interval);
        handleExpiry();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt, handleExpiry]);

  const isUrgent = remaining <= 60;

  return (
    <Badge variant={isUrgent ? "destructive" : "outline"} className={isUrgent ? "font-bold" : ""}>
      {formatTime(remaining)}
    </Badge>
  );
}
