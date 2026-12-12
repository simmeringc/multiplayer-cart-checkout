import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cart/diff/route";

const { maybeSingle } = vi.hoisted(() => ({ maybeSingle: vi.fn() }));

vi.mock("@/lib/api/respond", () => {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    limit: () => query,
    gt: () => ({ count: 0 }),
    maybeSingle,
  };
  const context = { team: { userId: "alex" }, supabase: { from: () => query } };
  return {
    withTeam: (handler: (ctx: typeof context) => Promise<Response>) => handler(context),
    callRpc: vi.fn(),
    jsonError: (error: string, status: number) => Response.json({ error }, { status }),
  };
});

function request(orderId = "latest") {
  return GET(new NextRequest(`http://localhost/api/cart/diff?order_id=${orderId}`));
}

describe("cart comparison responses", () => {
  it.each([
    null,
    { status: "pending", created_by: "alex" },
    { status: "paid", created_by: "alex" },
    { status: "cancelled", created_by: "sam" },
    { status: "expired", created_by: "alex", expires_at: "2020-01-01T00:00:00Z" },
    { status: "paid", created_by: "sam", cart_payment: null },
  ])("returns an empty success when there is no current notice: %j", async (data) => {
    maybeSingle.mockResolvedValueOnce({ data });
    const response = await request();
    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
  });

  it("returns a recent payment to the other person", async () => {
    const cart_payment = { shopper: "Sam", items: [{ name: "Coffee", before: 3, removed: 2 }] };
    const paid_at = new Date().toISOString();
    maybeSingle.mockResolvedValueOnce({
      data: { id: "order", status: "paid", created_by: "sam", cart_payment, paid_at },
    });
    expect(await (await request()).json()).toEqual({
      ...cart_payment, outcome: "paid", order_id: "order", ended_at: paid_at,
    });
  });

  it("preserves errors for malformed and missing direct links", async () => {
    expect((await request("invalid")).status).toBe(400);
    maybeSingle.mockResolvedValueOnce({ data: null });
    expect((await request("4927ba5f-d9ec-45d5-97b7-860ade36c820")).status).toBe(404);
  });
});
