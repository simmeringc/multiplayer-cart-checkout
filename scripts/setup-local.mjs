// Provision two test shoppers on this project's local Docker stack only.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";

const file = ".env.local";
const url = "http://127.0.0.1:54321";
const output = execFileSync("npx", ["supabase", "status", "-o", "json"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
});
const stack = JSON.parse(output.slice(output.indexOf("{")));
if (stack.API_URL !== url || !stack.PUBLISHABLE_KEY || !stack.SECRET_KEY) {
  throw new Error("Start the local Supabase stack on port 54321 first.");
}

const settings = {
  NEXT_PUBLIC_LOCAL_DEMO: "true",
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: stack.PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: stack.SECRET_KEY,
};
if (!existsSync(file)) {
  const values = {
    ...settings,
    DEMO_ID: randomBytes(8).toString("hex"),
    DEMO_PASSWORD: randomBytes(24).toString("hex"),
  };
  writeFileSync(
    file,
    Object.entries(values)
      .map(([k, v]) => k + "=" + v + "\n")
      .join(""),
    { mode: 0o600, flag: "wx" }
  );
}
const env = parseEnv(readFileSync(file, "utf8"));
if (!env.DEMO_ID || !env.DEMO_PASSWORD || Object.entries(settings).some(([k, v]) => env[k] !== v)) {
  throw new Error("Existing .env.local does not match the local demo. Use a separate clone.");
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, stack.SECRET_KEY, options);
async function shopper(name) {
  const email = name.toLowerCase() + "-" + env.DEMO_ID + "@example.invalid";
  const credentials = { email, password: env.DEMO_PASSWORD };
  const client = createClient(url, stack.PUBLISHABLE_KEY, options);
  let result = await client.auth.signInWithPassword(credentials);
  const fresh = result.error?.code === "invalid_credentials";
  if (fresh) {
    const created = await admin.auth.admin.createUser({ ...credentials, email_confirm: true });
    if (created.error) throw created.error;
    result = await client.auth.signInWithPassword(credentials);
  }
  if (result.error) throw result.error;
  const { data, error } = await admin.rpc("provision_user", {
    p_clerk_id: result.data.user.id,
    p_email: email,
    p_first_name: name,
    p_last_name: "Demo",
  });
  if (error) throw error;
  return { client, fresh, org: data.org_id };
}

const alex = await shopper("Alex");
const sam = await shopper("Sam");
// Never move a returning shopper out of a team they chose.
if (sam.fresh) {
  const { data, error } = await alex.client
    .from("organizations")
    .select("invite_code")
    .eq("id", alex.org)
    .single();
  if (error) throw error;
  const joined = await sam.client.rpc("join_team", { p_invite_code: data.invite_code });
  if (joined.error || !joined.data.ok)
    throw new Error("Join Alex from Sam’s Team page using the invite link.");
}
console.log("Local shoppers ready. Run npm run dev and open http://127.0.0.1:3000");
