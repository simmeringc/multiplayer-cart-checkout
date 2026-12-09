// Writes .env.local for the local Supabase stack and a Clerk development
// instance, and lets Supabase verify Clerk users with a JWT template.
//
// Run after `npx supabase start`. Clerk keys already in .env.local are kept;
// without them, a temporary keyless Clerk development instance is created.
// Key values are never printed. A new instance prints its claim link, which
// lets you keep it in your own Clerk account.

import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const ENV_FILE = ".env.local";
const CLERK_API = "https://api.clerk.com/v1";
// Its own name, so a "supabase" template used by a hosted project is left alone.
const TEMPLATE = "supabase-local";

function fail(message) {
  console.error(`setup: ${message}`);
  process.exit(1);
}

function readEnvFile() {
  const lines = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8").split("\n") : [];
  const env = {};
  for (const line of lines) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return { lines, env };
}

// Updates every line that sets one of these keys (keeping any `export`),
// appends the rest, and keeps every other line, comments included.
function writeEnvFile(lines, values) {
  const out = lines.map((line) => {
    const match = line.match(/^(\s*(?:export\s+)?)([A-Z0-9_]+)\s*=/);
    if (!match || !(match[2] in values)) return line;
    return `${match[1]}${match[2]}=${values[match[2]]}`;
  });
  const present = new Set(out.map((line) => line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=/)?.[1]));
  while (out.length && out.at(-1) === "") out.pop();
  for (const [key, value] of Object.entries(values)) if (!present.has(key)) out.push(`${key}=${value}`);
  writeFileSync(ENV_FILE, out.join("\n") + "\n", { mode: 0o600 });
  chmodSync(ENV_FILE, 0o600);
  return out;
}

function supabaseStatus() {
  try {
    const out = execFileSync("npx", ["supabase", "status", "-o", "json"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return JSON.parse(out.slice(out.indexOf("{")));
  } catch (error) {
    const detail = String(error.stderr ?? error.message ?? "").trim().split("\n")[0];
    fail(
      "could not read the local Supabase stack. Is Docker running, and did `npx supabase start` finish?" +
        (detail ? `\n  ${detail}` : "")
    );
  }
}

async function clerk(path, secretKey, init = {}) {
  let res;
  try {
    res = await fetch(CLERK_API + path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(secretKey ? { Authorization: `Bearer ${secretKey}` } : {}),
      },
    });
  } catch {
    fail("could not reach Clerk (api.clerk.com). Check your internet connection and try again.");
  }
  const body = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

async function clerkKeys(env) {
  const pk = env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const sk = env.CLERK_SECRET_KEY;
  if (!!pk !== !!sk) {
    fail("set both NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY in .env.local, or neither.");
  }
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
  if (!res.ok) fail(`could not save the "${TEMPLATE}" JWT template (${res.status}). Run setup again.`);
}

const status = supabaseStatus();
for (const key of ["API_URL", "PUBLISHABLE_KEY", "SECRET_KEY", "JWT_SECRET"]) {
  if (!status[key]) fail(`\`supabase status\` did not report ${key}.`);
}

const { lines, env } = readEnvFile();
const keys = await clerkKeys(env);

// Save the keys before the template step, so a failure there does not lose a
// new instance and the next run reuses it.
const written = writeEnvFile(lines, {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: keys.pk,
  CLERK_SECRET_KEY: keys.sk,
  NEXT_PUBLIC_CLERK_SIGN_IN_URL: env.NEXT_PUBLIC_CLERK_SIGN_IN_URL || "/sign-in",
  NEXT_PUBLIC_CLERK_SIGN_UP_URL: env.NEXT_PUBLIC_CLERK_SIGN_UP_URL || "/sign-up",
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY,
});
if (keys.created) {
  console.log("Created a temporary Clerk development instance. To keep it, claim it at:");
  console.log(`  ${keys.claimUrl}`);
}

await upsertTemplate(keys.sk, status.JWT_SECRET);
writeEnvFile(written, { NEXT_PUBLIC_CLERK_SUPABASE_JWT_TEMPLATE: TEMPLATE });

console.log(`Wrote ${ENV_FILE} and the "${TEMPLATE}" Clerk JWT template.`);
console.log("Next: npm run dev, then open http://localhost:3000");
