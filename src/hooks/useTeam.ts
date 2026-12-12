"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api/client";

export interface TeamMember {
  id: string;
  name: string;
  role: "admin" | "member";
}

export interface Team {
  id: string;
  name: string;
  invite_code: string;
  me: { id: string; role: "admin" | "member" };
  members: TeamMember[];
}

// Local sign-in always does a full navigation, resetting the query cache.
export function useTeam() {
  return useQuery({
    queryKey: ["team"],
    queryFn: () => apiFetch<Team>("/api/team"),
  });
}

export function useJoinTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      apiFetch<{ org_id: string }>("/api/team/join", {
        method: "POST",
        body: JSON.stringify({ code }),
      }),
    onSuccess: () => queryClient.invalidateQueries(),
  });
}
