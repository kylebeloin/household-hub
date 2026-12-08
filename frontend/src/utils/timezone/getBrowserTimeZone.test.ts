import { describe, expect, it, jest } from "@jest/globals";
import { getBrowserTimeZone } from "./getBrowserTimeZone";

function stubResolvedZone(timeZone: string) {
  jest.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
    ...new Intl.DateTimeFormat().resolvedOptions(),
    timeZone,
  });
}

describe("getBrowserTimeZone", () => {
  it("returns the zone the browser reports", () => {
    stubResolvedZone("Asia/Tokyo");

    expect(getBrowserTimeZone()).toBe("Asia/Tokyo");
  });

  it("falls back to UTC when the browser reports none", () => {
    stubResolvedZone("");

    expect(getBrowserTimeZone()).toBe("UTC");
  });
});
