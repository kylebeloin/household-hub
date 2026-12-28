import { describe, expect, it } from "@jest/globals";
import { avatarColors, fallbackMember } from "./avatarColors";

describe("avatarColors", () => {
  it("draws a member without a chosen colour in the theme's member tokens", () => {
    const member = fallbackMember("user-1");

    expect(avatarColors("user-1", null)).toEqual({
      backgroundColor: `var(--color-member-${member})`,
      color: `var(--color-on-member-${member})`,
    });
  });

  it("falls back to the member tokens for a colour that isn't a hex value", () => {
    expect(avatarColors("user-1", "red").backgroundColor).toBe(
      `var(--color-member-${fallbackMember("user-1")})`,
    );
  });

  it("keeps a chosen colour with initials that contrast with it", () => {
    expect(avatarColors("user-1", "#f5c451")).toEqual({
      backgroundColor: "#f5c451",
      color: "#000000",
    });
    expect(avatarColors("user-1", "#174d46")).toEqual({
      backgroundColor: "#174d46",
      color: "#ffffff",
    });
  });
});
