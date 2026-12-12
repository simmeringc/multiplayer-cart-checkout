import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/supabase";

// Queries run as the signed-in shopper and respect row level security.
export function createSupabaseServer() {
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: async () => (await cookies()).getAll(),
        // The proxy refreshes cookies before rendering server components.
        setAll: () => {},
      },
    }
  );
}

export type SupabaseServer = ReturnType<typeof createSupabaseServer>;
