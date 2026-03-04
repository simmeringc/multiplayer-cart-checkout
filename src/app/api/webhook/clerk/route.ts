import { NextRequest } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

// Optional: keeps names and emails in sync when users change them in Clerk.
// Users are also created on their first visit, so the app works without it.
export async function POST(req: NextRequest) {
  let evt;

  try {
    evt = await verifyWebhook(req);
  } catch {
    return new Response("Verification failed", { status: 400 });
  }

  if (evt.type === "user.created" || evt.type === "user.updated") {
    const { id, email_addresses, primary_email_address_id, first_name, last_name } = evt.data;
    const email =
      email_addresses.find((e) => e.id === primary_email_address_id)?.email_address ??
      email_addresses[0]?.email_address ??
      "";

    const { error } = await getSupabaseAdmin().rpc("provision_user", {
      p_clerk_id: id,
      p_email: email,
      p_first_name: first_name ?? "",
      p_last_name: last_name ?? "",
    });

    if (error) {
      return new Response("Database sync failed", { status: 500 });
    }
  }

  return new Response("OK", { status: 200 });
}
