import { describe, expect, it } from "@jest/globals";
import { isValidTimeZone } from "./isValidTimeZone";

describe("isValidTimeZone", () => {
  it.each(["Europe/London", "America/New_York", "UTC"])(
    "accepts the IANA name %s",
    (zone) => {
      expect(isValidTimeZone(zone)).toBe(true);
    },
  );

  it.each(["+05:00", "-08:00"])("rejects the offset %s", (zone) => {
    expect(isValidTimeZone(zone)).toBe(false);
  });

  it.each(["Mars/Olympus", "", "not a zone"])(
    "rejects the unknown zone %p",
    (zone) => {
      expect(isValidTimeZone(zone)).toBe(false);
    },
  );
});
