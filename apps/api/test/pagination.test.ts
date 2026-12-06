import { describe, expect, it } from "vitest";

import { decodeCursor, encodeCursor } from "../src/lib/pagination";

describe("pagination cursor", () => {
  it("round-trips storefront product cursor", () => {
    const cursor = encodeCursor({
      sort: "price_asc",
      createdAt: "2026-01-01T00:00:00.000Z",
      id: "11111111-1111-4111-8111-111111111111",
      priceCents: 1299,
    });

    expect(decodeCursor(cursor)).toEqual({
      sort: "price_asc",
      createdAt: "2026-01-01T00:00:00.000Z",
      id: "11111111-1111-4111-8111-111111111111",
      priceCents: 1299,
    });
  });

  it("returns null for invalid cursor", () => {
    expect(decodeCursor("not-base64")).toBeNull();
    expect(decodeCursor(undefined)).toBeNull();
  });
});
