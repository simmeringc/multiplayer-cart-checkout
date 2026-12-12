import type { Client } from "pg";
import { expect, it, vi } from "vitest";
import { resetData } from "../db/db";

it("refuses to change an unmarked database", async () => {
  const query = vi.fn().mockResolvedValue({ rows: [{ disposable: false }] });
  await expect(resetData({ query } as unknown as Client)).rejects.toThrow("unmarked database");
  expect(query).toHaveBeenCalledTimes(1);
  expect(query.mock.calls[0][0]).toMatch(/^select to_regnamespace/);
});
