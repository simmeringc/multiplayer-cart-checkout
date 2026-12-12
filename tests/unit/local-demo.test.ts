import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("local shopper picker", () => {
  const local = "http://127.0.0.1:54321";

  it.each([
    ["development", "true", local, true],
    ["production", "true", local, false],
    ["development", undefined, local, false],
    ["development", "true", "https://example.invalid", false],
    ["development", "true", undefined, false],
  ] as const)("checks mode %s, opt-in %s and URL %s", async (mode, enabled, url, expected) => {
    vi.stubEnv("NODE_ENV", mode);
    vi.stubEnv("NEXT_PUBLIC_LOCAL_DEMO", enabled);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
    const { localDemo } = await import("@/lib/supabase/demo");
    expect(localDemo).toBe(expected);
  });
});
