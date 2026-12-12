import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { localDemo } from "./demo";
import { auth } from "@clerk/nextjs/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import { supabaseTokenOptions } from "./token";

// JWT template tokens are minted by a Clerk API call, which is rate limited,
// so reuse each session's token until shortly before it expires. (Session
// tokens for the native integration are already local and need no cache.)
const templateTokens = new Map<string, { token: string; expiresAt: number }>();

function expiryOf(token: string): number {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    return typeof payload.exp === "number" ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

async function getSupabaseToken(): Promise<string | null> {
  const { getToken, sessionId } = await auth();
  if (!supabaseTokenOptions || !sessionId) return getToken(supabaseTokenOptions);

  const key = `${sessionId}:${supabaseTokenOptions.template}`;
  const cached = templateTokens.get(key);
  if (cached && cached.expiresAt - 60_000 > Date.now()) return cached.token;

  const token = await getToken(supabaseTokenOptions);
  if (token) {
    if (templateTokens.size > 1000) templateTokens.clear();
    templateTokens.set(key, { token, expiresAt: expiryOf(token) });
  }
  return token;
}

/**
 * A Supabase client that acts as the signed-in shopper. Row level
 * security and the database functions see the user's auth id as `sub`.
 */
export function createSupabaseServer() {
  if (localDemo) {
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
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      accessToken: getSupabaseToken,
      auth: { persistSession: false },
    }
  );
}

export type SupabaseServer = ReturnType<typeof createSupabaseServer>;
