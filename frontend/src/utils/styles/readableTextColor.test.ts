import { describe, expect, it } from "@jest/globals";
import { readableTextColor } from "./readableTextColor";

describe("readableTextColor", () => {
  it.each([
    ["#f59e0b", "#000000"],
    ["#facc15", "#000000"],
    ["#1e3a8a", "#ffffff"],
    ["#315d8a", "#ffffff"],
  ])("picks the more readable text for %s", (background, text) => {
    expect(readableTextColor(background)).toBe(text);
  });

  it("leaves anything but #rrggbb to the caller's fallback", () => {
    expect(readableTextColor("currentColor")).toBeUndefined();
    expect(readableTextColor("#fff")).toBeUndefined();
  });
});
