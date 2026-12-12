"use client";

import { localDemo } from "./demo";
import { createBrowserClient } from "@supabase/ssr";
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
function useClerkBrowser() {
  const { sessionId, getToken } = useAuth();

  return useMemo(() => {
    if (!sessionId) return null;
    return createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        // getToken throws while offline; Realtime retries once it is back.
        accessToken: async () => {
          try {
            return (await getToken(supabaseTokenOptions)) ?? null;
          } catch {
            return null;
          }
        },
        auth: { persistSession: false },
      }
    );
  }, [sessionId, getToken]);
}

function useLocalBrowser() {
  return useMemo(
    () =>
      createBrowserClient<Database>(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
      ),
    []
  );
}

export const useSupabaseBrowser = localDemo ? useLocalBrowser : useClerkBrowser;
