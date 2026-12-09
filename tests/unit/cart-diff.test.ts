import { describe, expect, it } from "vitest";
import { computeCartDiff, type DiffLine } from "@/lib/cart-diff";

const line = (id: string, name: string, price: number, quantity: number): DiffLine => ({
  product_id: id,
  product_name: name,
  product_price: price,
  quantity,
});

describe("computeCartDiff", () => {
  it("classifies every product by what changed since the snapshot", () => {
    const snapshot = [
      line("a", "Cola", 150, 2),
      line("b", "Chips", 125, 3),
      line("c", "Gummies", 150, 1),
      line("d", "Water", 200, 1),
    ];
    const current = [
      line("a", "Cola", 150, 4),
      line("b", "Chips", 125, 1),
      line("d", "Water", 200, 1),
      line("e", "Trail Mix", 275, 2),
    ];

    const diff = computeCartDiff("order-1", snapshot, current);

    expect(diff.order_id).toBe("order-1");
    expect(diff.summary).toEqual({
      added: 1,
      removed: 1,
      increased: 1,
      decreased: 1,
      unchanged: 1,
      price_changed: 0,
    });
    expect(Object.fromEntries(diff.items.map((i) => [i.product_name, i.status]))).toEqual({
      Chips: "decreased",
      Cola: "increased",
      Gummies: "removed",
      "Trail Mix": "added",
      Water: "unchanged",
    });
  });

  it("flags price changes only for products in both carts", () => {
    const diff = computeCartDiff(
      "order-1",
      [line("a", "Cola", 150, 1), line("b", "Chips", 125, 1)],
      [line("a", "Cola", 175, 1), line("c", "Water", 200, 1)]
    );
    const cola = diff.items.find((i) => i.product_id === "a")!;
    expect(cola).toMatchObject({ status: "unchanged", price_changed: true, snapshot_price: 150, current_price: 175 });
    expect(diff.summary.price_changed).toBe(1);
    expect(diff.items.find((i) => i.product_id === "c")!.price_changed).toBe(false);
  });

  it("shows the net change, not the history of edits", () => {
    // Removed and added back, or raised and lowered again: nothing to report.
    const snapshot = [line("a", "Cola", 150, 2), line("b", "Chips", 125, 3)];
    const current = [line("a", "Cola", 150, 2), line("b", "Chips", 125, 3)];
    const diff = computeCartDiff("order-1", snapshot, current);
    expect(diff.summary).toMatchObject({ added: 0, removed: 0, increased: 0, decreased: 0, unchanged: 2 });

    // Removed and added back with a different quantity: a quantity change.
    const changed = computeCartDiff("order-1", snapshot, [line("a", "Cola", 150, 5), line("b", "Chips", 125, 3)]);
    expect(changed.items.find((i) => i.product_id === "a")).toMatchObject({ status: "increased" });
  });

  it("reports an emptied cart as every product removed", () => {
    const diff = computeCartDiff("order-1", [line("a", "Cola", 150, 2)], []);
    expect(diff.summary).toMatchObject({ removed: 1, added: 0 });
  });

  it("returns items sorted by name", () => {
    const diff = computeCartDiff("o", [], [line("z", "Zebra Cakes", 1, 1), line("a", "Apples", 1, 1)]);
    expect(diff.items.map((i) => i.product_name)).toEqual(["Apples", "Zebra Cakes"]);
  });
});
