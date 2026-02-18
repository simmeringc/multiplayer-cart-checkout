import { NextRequest } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function POST(req: NextRequest) {
  let evt;

  try {
    evt = await verifyWebhook(req);
  } catch {
    return new Response("Verification failed", { status: 400 });
  }

  if (evt.type === "user.created" || evt.type === "user.updated") {
    const { id, email_addresses, first_name, last_name } = evt.data;

    const { data: user, error } = await supabaseAdmin
      .from("users")
      .upsert(
        {
          clerk_id: id,
          email: email_addresses[0]?.email_address,
          first_name,
          last_name,
        },
        { onConflict: "clerk_id" }
      )
      .select("id")
      .single();

    if (error || !user) {
      return new Response("Database sync failed", { status: 500 });
    }

    // Create a personal org for new users so testers don't share carts
    if (evt.type === "user.created") {
      const orgName = [first_name, last_name].filter(Boolean).join(" ") || email_addresses[0]?.email_address || "My Org";

      const { data: org } = await supabaseAdmin
        .from("organizations")
        .insert({ name: `${orgName}'s Org` })
        .select("id")
        .single();

      if (org) {
        await supabaseAdmin.from("organization_members").insert({
          organization_id: org.id,
          user_id: user.id,
          role: "admin",
        });
      }
    }
  }

  return new Response("OK", { status: 200 });
}
