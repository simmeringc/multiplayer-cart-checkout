import { describe, expect, it } from "vitest";
import { formatTime, getRemainingSeconds } from "@/components/checkout/countdown-timer";

describe("countdown", () => {
  it("formats seconds as mm:ss", () => {
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(65)).toBe("01:05");
    expect(formatTime(300)).toBe("05:00");
  });

  it("counts down to zero and never below", () => {
    const expiresAt = "2026-01-01T00:05:00.000Z";
    const start = Date.parse("2026-01-01T00:00:00.000Z");
    expect(getRemainingSeconds(expiresAt, start)).toBe(300);
    expect(getRemainingSeconds(expiresAt, start + 299_500)).toBe(0);
    expect(getRemainingSeconds(expiresAt, start + 10 * 60_000)).toBe(0);
  });
});
