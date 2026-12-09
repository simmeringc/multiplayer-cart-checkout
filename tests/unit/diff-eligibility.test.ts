import { describe, expect, it } from "vitest";
import { LATEST_WINDOW_MS, checkDiffEligible } from "@/lib/diff-eligibility";

const now = Date.parse("2026-12-09T12:00:00Z");
const ended = (msAgo: number) => new Date(now - msAgo).toISOString();
const base = { latest: false, status: "cancelled", endedAt: ended(1000), hasNewerOrder: false, now };

describe("checkDiffEligible", () => {
  it("shows a cancelled or expired checkout", () => {
    expect(checkDiffEligible(base)).toEqual({ ok: true });
    expect(checkDiffEligible({ ...base, status: "expired" })).toEqual({ ok: true });
  });

  it("answers 409 for a live or paid order named by id, and 404 for latest", () => {
    expect(checkDiffEligible({ ...base, status: "pending" })).toMatchObject({ ok: false, status: 409, code: "pending" });
    expect(checkDiffEligible({ ...base, status: "paid" })).toMatchObject({ ok: false, status: 409, code: "paid" });
    expect(checkDiffEligible({ ...base, latest: true, status: "paid" })).toMatchObject({ ok: false, status: 404 });
    expect(checkDiffEligible({ ...base, latest: true, status: "pending" })).toMatchObject({ ok: false, status: 404 });
  });

  it("lets a link to one order show it however old it is", () => {
    expect(checkDiffEligible({ ...base, endedAt: ended(3 * LATEST_WINDOW_MS) })).toEqual({ ok: true });
  });

  it("hides a list once a newer checkout exists, for a link as well as latest", () => {
    expect(checkDiffEligible({ ...base, hasNewerOrder: true })).toMatchObject({ ok: false, status: 404 });
    expect(checkDiffEligible({ ...base, status: "expired", hasNewerOrder: true })).toMatchObject({ ok: false, status: 404 });
  });

  it("keeps latest to a recent checkout that nobody has followed", () => {
    expect(checkDiffEligible({ ...base, latest: true })).toEqual({ ok: true });
    expect(checkDiffEligible({ ...base, latest: true, hasNewerOrder: true })).toMatchObject({ ok: false, status: 404 });
    expect(
      checkDiffEligible({ ...base, latest: true, endedAt: ended(LATEST_WINDOW_MS + 1000) })
    ).toMatchObject({ ok: false, status: 404 });
  });
});
