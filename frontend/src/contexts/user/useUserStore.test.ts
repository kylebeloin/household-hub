import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { useUserStore } from "./useUserStore";

describe("useUserStore", () => {
  it("throws outside UserProvider", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => useUserStore())).toThrow(
      "useUserStore called outside UserProvider",
    );
  });
});
