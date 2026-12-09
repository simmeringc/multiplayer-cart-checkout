import { describe, expect, it } from "vitest";
import { formatTime, getRemainingSeconds } from "@/components/checkout/countdown-timer";
import { expiryRefetchDelay } from "@/hooks/useCheckout";

describe("countdown", () => {
  it("formats seconds as mm:ss", () => {
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(65)).toBe("01:05");
    expect(formatTime(300)).toBe("05:00");
  });

  it("reaches zero only when the hold has run out, and never goes below", () => {
    const expiresAt = "2026-01-01T00:05:00.000Z";
    const start = Date.parse("2026-01-01T00:00:00.000Z");
    expect(getRemainingSeconds(expiresAt, start)).toBe(300);
    expect(getRemainingSeconds(expiresAt, start + 299_500)).toBe(1);
    expect(getRemainingSeconds(expiresAt, start + 300_000)).toBe(0);
    expect(getRemainingSeconds(expiresAt, start + 10 * 60_000)).toBe(0);
  });
});

describe("checkout status refetch", () => {
  const order = {
    id: "o",
    created_by: "u",
    created_by_name: "Alex Demo",
    is_mine: false,
    expires_at: "2026-01-01T00:05:00.000Z",
    total_amount: 100,
  };
  const start = Date.parse("2026-01-01T00:00:00.000Z");

  it("asks again just after the hold runs out, then every few seconds", () => {
    expect(expiryRefetchDelay({ active: false }, start)).toBe(false);
    expect(expiryRefetchDelay({ active: true, order }, start)).toBe(301_000);
    expect(expiryRefetchDelay({ active: true, order }, start + 300_000)).toBe(2000);
  });
});
