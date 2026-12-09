import { describe, expect, it } from "vitest";
import { pickSnapshot, type SnapshotItem } from "@/lib/checkout-snapshot";

const cola: SnapshotItem = {
  product_id: "p1",
  product_name: "Classic Cola",
  product_price: 150,
  quantity: 4,
};

const rendered = { orderId: "order-a", items: [cola], totalAmount: 600 };

describe("pickSnapshot", () => {
  it("shows the page's own snapshot until the fetch lands", () => {
    expect(pickSnapshot("order-a", undefined, rendered)).toEqual(rendered);
  });

  it("prefers the fetched order for the same checkout", () => {
    const fetched = { id: "order-a", total_amount: 900, order_items: [{ ...cola, quantity: 6 }] };
    expect(pickSnapshot("order-a", fetched, rendered)).toEqual({
      orderId: "order-a",
      items: [{ ...cola, quantity: 6 }],
      totalAmount: 900,
    });
  });

  it("shows nothing once the checkout has ended", () => {
    const ended = { id: "order-a", status: "cancelled", total_amount: 600, order_items: [cola] };
    expect(pickSnapshot("order-a", ended, rendered)).toBeNull();
  });

  it("never shows another checkout's snapshot", () => {
    const stale = { id: "order-a", total_amount: 600, order_items: [cola] };
    expect(pickSnapshot("order-b", stale, rendered)).toBeNull();
    expect(pickSnapshot("order-b", undefined, null)).toBeNull();
  });
});
