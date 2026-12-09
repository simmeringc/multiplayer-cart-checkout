// Writes .env.local for the local Supabase stack and a Clerk development
// instance, and points Clerk at Supabase with a JWT template.
//
// Run after `npx supabase start`. Clerk keys already in .env.local are kept;
// without them, a temporary keyless Clerk development instance is created.
// Secret values are never printed.

import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const ENV_FILE = ".env.local";
const CLERK_API = "https://api.clerk.com/v1";
const TEMPLATE = "supabase";

function fail(message) {
  console.error(`setup: ${message}`);
  process.exit(1);
}

function readEnvFile() {
  if (!existsSync(ENV_FILE)) return {};
  const env = {};
  for (const line of readFileSync(ENV_FILE, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return env;
}

function supabaseStatus() {
  try {
    const out = execFileSync("npx", ["supabase", "status", "-o", "json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return JSON.parse(out.slice(out.indexOf("{")));
  } catch {
    fail("the local Supabase stack is not running. Start it with `npx supabase start`.");
  }
}

async function clerk(path, secretKey, init = {}) {
  const res = await fetch(CLERK_API + path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(secretKey ? { Authorization: `Bearer ${secretKey}` } : {}),
    },
  });
  const body = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

async function clerkKeys(env) {
  const pk = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const sk = env.CLERK_SECRET_KEY;
  if (pk && sk) {
    const check = await clerk("/jwt_templates", sk);
    if (check.ok) return { pk, sk, created: false };
    if (check.status !== 401) fail(`Clerk returned ${check.status} when checking your keys.`);
    console.log("The Clerk keys in .env.local are no longer valid. Creating a new instance.");
  }
  const app = await clerk("/accountless_applications", null, { method: "POST" });
  if (!app.ok) fail(`could not create a Clerk development instance (${app.status}).`);
  return {
    pk: app.body.publishable_key,
    sk: app.body.secret_key,
    claimUrl: app.body.claim_url,
    created: true,
  };
}

async function upsertTemplate(sk, jwtSecret) {
  const template = {
    name: TEMPLATE,
    claims: { role: "authenticated", aud: "authenticated" },
    lifetime: 3600,
    allowed_clock_skew: 5,
    custom_signing_key: true,
    signing_algorithm: "HS256",
    signing_key: jwtSecret,
  };
  const list = await clerk("/jwt_templates", sk);
  if (!list.ok) fail(`could not list Clerk JWT templates (${list.status}).`);
  const items = Array.isArray(list.body) ? list.body : (list.body?.data ?? []);
  const existing = items.find((t) => t.name === TEMPLATE);
  const res = existing
    ? await clerk(`/jwt_templates/${existing.id}`, sk, { method: "PATCH", body: JSON.stringify(template) })
    : await clerk("/jwt_templates", sk, { method: "POST", body: JSON.stringify(template) });
  if (!res.ok) fail(`could not save the "${TEMPLATE}" JWT template (${res.status}).`);
}

const status = supabaseStatus();
for (const key of ["API_URL", "PUBLISHABLE_KEY", "SECRET_KEY", "JWT_SECRET"]) {
  if (!status[key]) fail(`\`supabase status\` did not report ${key}.`);
}

const env = readEnvFile();
const keys = await clerkKeys(env);
await upsertTemplate(keys.sk, status.JWT_SECRET);

const values = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: keys.pk,
  CLERK_SECRET_KEY: keys.sk,
  NEXT_PUBLIC_CLERK_SIGN_IN_URL: "/sign-in",
  NEXT_PUBLIC_CLERK_SIGN_UP_URL: "/sign-up",
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY,
  NEXT_PUBLIC_CLERK_SUPABASE_JWT_TEMPLATE: TEMPLATE,
};
const merged = { ...env, ...values };
writeFileSync(
  ENV_FILE,
  Object.entries(merged).map(([k, v]) => `${k}=${v}`).join("\n") + "\n",
  { mode: 0o600 }
);
chmodSync(ENV_FILE, 0o600);

console.log(`Wrote ${ENV_FILE} and the "${TEMPLATE}" Clerk JWT template.`);
if (keys.created) {
  console.log("Created a temporary Clerk development instance. To keep it, claim it at:");
  console.log(`  ${keys.claimUrl}`);
}
console.log("Next: npm run dev, then open http://localhost:3000");
