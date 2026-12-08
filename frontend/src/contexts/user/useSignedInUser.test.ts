import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { useSignedInUser } from "./useSignedInUser";

describe("useSignedInUser", () => {
  it("throws outside RequireUser", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => useSignedInUser())).toThrow(
      "useSignedInUser called outside RequireUser",
    );
  });
});
