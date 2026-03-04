"use client";

import { useMemo } from "react";
import { useAuth } from "@clerk/nextjs";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { supabaseTokenOptions } from "./token";

/**
 * A browser Supabase client that authenticates as the signed-in Clerk user,
 * so Realtime only delivers changes that row level security lets them read.
 * One client (and one Realtime socket) per Clerk session.
 */
export function useSupabaseBrowser() {
  const { sessionId, getToken } = useAuth();

  return useMemo(() => {
    if (!sessionId) return null;
    return createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        accessToken: async () => (await getToken(supabaseTokenOptions)) ?? null,
        auth: { persistSession: false },
      }
    );
  }, [sessionId, getToken]);
}
