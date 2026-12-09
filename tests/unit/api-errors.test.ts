import { describe, expect, it } from "vitest";
import { errorMessage, errorStatus } from "@/lib/api/errors";
import { formatPrice } from "@/lib/utils/format";

describe("database error codes", () => {
  it("map to HTTP statuses", () => {
    expect(errorStatus("cart_locked")).toBe(423);
    expect(errorStatus("checkout_in_progress")).toBe(409);
    expect(errorStatus("not_checkout_owner")).toBe(403);
    expect(errorStatus("checkout_expired")).toBe(410);
    expect(errorStatus("cart_has_retired_products")).toBe(409);
    expect(errorStatus("something_new")).toBe(400);
  });

  it("names the products that block a checkout", () => {
    expect(
      errorMessage({ error: "cart_has_retired_products", product_names: ["Gummy Bears", "Water"] })
    ).toBe("Remove Gummy Bears, Water before checking out. They are no longer sold.");
    expect(errorMessage({ error: "cart_has_retired_products", product_names: ["Water"] })).toBe(
      "Remove Water before checking out. It is no longer sold."
    );
  });

  it("name the teammate involved", () => {
    expect(errorMessage({ error: "cart_locked", locked_by_name: "Sam Demo" })).toBe(
      "The cart is locked by Sam Demo."
    );
    expect(errorMessage({ error: "checkout_in_progress", created_by_name: "Alex Demo" })).toBe(
      "Alex Demo is already checking out."
    );
  });
});

describe("formatPrice", () => {
  it("formats cents as US dollars", () => {
    expect(formatPrice(150)).toBe("$1.50");
    expect(formatPrice(0)).toBe("$0.00");
    expect(formatPrice(123456)).toBe("$1,234.56");
  });
});
