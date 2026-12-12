import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";

let client: ReturnType<typeof createClient<Database>> | undefined;

/**
 * Service role client. Used to look up and provision team members. Created on
 * first use so `next build` does not need the Supabase environment variables.
 */
export function getSupabaseAdmin() {
  client ??= createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } }
  );
  return client;
}
