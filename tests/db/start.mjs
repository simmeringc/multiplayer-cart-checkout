// Only the disposable stack gets the marker required by resetData.
import { execFileSync } from "node:child_process";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cwd = mkdtempSync(join(tmpdir(), "cart-tests-"));
const dir = join(cwd, "supabase");
cpSync("supabase/migrations", join(dir, "migrations"), { recursive: true });
cpSync("supabase/seed.sql", join(dir, "seed.sql"));
appendFileSync(join(dir, "seed.sql"), "\ncreate schema cart_checkout_disposable_test;\n");

const config = readFileSync("supabase/config.jsonc", "utf8")
  .replace('"multiplayer-cart-checkout"', '"cart-checkout-disposable"')
  .replace(/\b5432(\d)\b/g, "5632$1");
if (!config.includes('"project_id": "cart-checkout-disposable"') || !config.includes('"port": 56322')) {
  throw new Error("Check the disposable stack configuration before starting it.");
}
writeFileSync(join(dir, "config.jsonc"), config);

// Postgres and Realtime are sufficient for the policies and RPC tests.
const exclude = "gotrue,storage-api,imgproxy,kong,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor";
const options = { cwd, stdio: ["ignore", "ignore", "inherit"] };
execFileSync("supabase", ["start", "-x", exclude], options);
execFileSync("supabase", ["migration", "up", "--local"], options);
console.log("Disposable cart test stack ready on port 56322.");
