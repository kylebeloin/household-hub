import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { useHouseholdStore } from "./useHouseholdStore";

describe("useHouseholdStore", () => {
  it("throws outside HouseholdProvider", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => useHouseholdStore())).toThrow(
      "useHouseholdStore called outside HouseholdProvider",
    );
  });
});
