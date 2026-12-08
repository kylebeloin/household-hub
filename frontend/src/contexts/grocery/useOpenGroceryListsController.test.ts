import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { StaleContextError } from "../../services/errors";
import { GroceryService } from "../../services/grocery";
import type { IHouseholdData } from "../../services/household";
import type { HouseholdStore } from "../household";
import { CurrentHouseholdContext } from "../household/CurrentHouseholdContext";
import { HouseholdContext } from "../household/HouseholdContext";
import { useOpenGroceryListsController } from "./useOpenGroceryListsController";

function scope(invalidate: () => void) {
  const household: IHouseholdData = {
    id: "h1",
    name: "Home",
    timezone: "America/New_York",
    ownerUserId: null,
    members: [],
  };
  const store = { invalidate } as unknown as HouseholdStore;
  return ({ children }: { children: ReactNode }) =>
    createElement(
      HouseholdContext,
      { value: store },
      createElement(CurrentHouseholdContext, { value: household }, children),
    );
}

describe("useOpenGroceryListsController", () => {
  it("loads the household's open lists and refreshes on demand", async () => {
    const search = jest.spyOn(GroceryService, "search").mockResolvedValue([]);
    const { result } = renderHook(() => useOpenGroceryListsController(), {
      wrapper: scope(jest.fn()),
    });

    await expect(result.current.promise).resolves.toEqual([]);
    expect(search).toHaveBeenCalledWith(
      "h1",
      { status: "open" },
      expect.any(AbortSignal),
    );

    act(() => result.current.refresh());

    expect(search).toHaveBeenCalledTimes(2);
  });

  it("invalidates the household when the load is stale", async () => {
    jest
      .spyOn(GroceryService, "search")
      .mockRejectedValue(new StaleContextError("household changed"));
    const invalidate = jest.fn();
    renderHook(() => useOpenGroceryListsController(), {
      wrapper: scope(invalidate),
    });

    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(1));
  });
});
