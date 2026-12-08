import { describe, expect, it } from "@jest/globals";
import { groceryPath } from "./groceryPath";

describe("groceryPath", () => {
  it("links to the list", () => {
    expect(groceryPath("abc-123")).toBe("/groceries/abc-123");
  });

  it("encodes characters that would break the path", () => {
    expect(groceryPath("a/b?c")).toBe("/groceries/a%2Fb%3Fc");
  });
});
