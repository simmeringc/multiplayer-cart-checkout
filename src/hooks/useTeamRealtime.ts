"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useSupabaseBrowser } from "@/lib/supabase/client";
import { usePresenceStore } from "@/stores/usePresenceStore";
import type { Team } from "./useTeam";

/**
 * One Realtime channel per team:
 * - carts row changes (every cart edit and lock change bumps it) refetch the cart,
 * - orders changes (checkout started, paid, cancelled, expired) refetch the
 *   checkout status and order history,
 * - presence shows which teammates are online.
 * Row level security decides which database changes each user receives.
 */
export function useTeamRealtime(team: Team | undefined) {
  const supabase = useSupabaseBrowser();
  const queryClient = useQueryClient();
  const setOnlineUserIds = usePresenceStore((s) => s.setOnlineUserIds);

  const orgId = team?.id;
  const meId = team?.me.id;
  const meName = team?.members.find((m) => m.id === team.me.id)?.name;

  // Read through refs so team changes (a teammate joining) do not tear down
  // and recreate the channel.
  const memberIdsRef = useRef<Set<string>>(new Set());
  const meNameRef = useRef(meName);
  useEffect(() => {
    memberIdsRef.current = new Set(team?.members.map((m) => m.id));
    meNameRef.current = meName;
  }, [team, meName]);

  useEffect(() => {
    if (!supabase || !orgId || !meId) return;
    let channel: RealtimeChannel | null = null;
    let cancelled = false;

    const subscribe = () => {
      const ch: RealtimeChannel = supabase
        .channel(`team:${orgId}`, { config: { private: true, presence: { key: meId } } })
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "carts", filter: `org_id=eq.${orgId}` },
          () => {
            queryClient.invalidateQueries({ queryKey: ["cart"] });
          }
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "orders", filter: `org_id=eq.${orgId}` },
          () => {
            queryClient.invalidateQueries({ queryKey: ["checkout"] });
            queryClient.invalidateQueries({ queryKey: ["orders"] });
            queryClient.invalidateQueries({ queryKey: ["cart", "diff"] });
          }
        )
        // Realtime re-subscribes to database changes whenever the access token
        // is refreshed. Refetch after each (re)subscription so a change made
        // during that gap is not missed.
        .on("system", {}, (payload: { extension?: string; status?: string }) => {
          if (payload?.extension === "postgres_changes" && payload.status === "ok") {
            queryClient.invalidateQueries({ queryKey: ["cart"] });
            queryClient.invalidateQueries({ queryKey: ["checkout"] });
          }
        })
        .on("presence", { event: "sync" }, () => {
          const online = Object.keys(ch.presenceState());
          setOnlineUserIds(online);
          // Someone we have not seen yet just joined the team.
          if (online.some((id) => !memberIdsRef.current.has(id))) {
            queryClient.invalidateQueries({ queryKey: ["team"] });
          }
        })
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            ch.track({ name: meNameRef.current ?? "Teammate", online_at: new Date().toISOString() });
          }
        });
      return ch;
    };

    // Load the user's token before joining. A channel that joins first is
    // subscribed as anon, and row level security then hides every change.
    supabase.realtime
      .setAuth()
      .catch(() => {})
      .then(() => {
        if (!cancelled) channel = subscribe();
      });

    return () => {
      cancelled = true;
      setOnlineUserIds([]);
      if (channel) supabase.removeChannel(channel);
    };
  }, [supabase, orgId, meId, queryClient, setOnlineUserIds]);
}
