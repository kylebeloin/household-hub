import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import type { IGroceryList, IGroceryListDetail } from "../../models";
import { StaleContextError } from "../../services/errors";
import { GroceryService, type IGroceryOverview } from "../../services/grocery";
import type { IHouseholdData } from "../../services/household";
import type { HouseholdStore } from "../household";
import { CurrentHouseholdContext } from "../household/CurrentHouseholdContext";
import { HouseholdContext } from "../household/HouseholdContext";
import { useGroceryOverviewController } from "./useGroceryOverviewController";

function list(id: string, name = "Weekly shop"): IGroceryList {
  return {
    id,
    name,
    tag: "weekly",
    createdBy: "u1",
    completedAt: null,
    completedBy: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    itemCount: 0,
    checkedCount: 0,
  };
}

function detail(id: string): IGroceryListDetail {
  return { ...list(id), items: [] };
}

const overview: IGroceryOverview = { open: [], completed: [], tags: [] };

describe("useGroceryOverviewController", () => {
  let invalidate: jest.Mock<() => void>;
  let load: jest.SpiedFunction<typeof GroceryService.overview>;
  let createList: jest.SpiedFunction<typeof GroceryService.createList>;
  let wrapper: (props: { children: ReactNode }) => ReactNode;

  beforeEach(() => {
    const household: IHouseholdData = {
      id: "h1",
      name: "Home",
      timezone: "America/New_York",
      ownerUserId: null,
      members: [],
    };
    invalidate = jest.fn();
    load = jest.spyOn(GroceryService, "overview").mockResolvedValue(overview);
    createList = jest
      .spyOn(GroceryService, "createList")
      .mockResolvedValue(detail("new-list"));
    const store = { invalidate } as unknown as HouseholdStore;
    wrapper = ({ children }) =>
      createElement(
        HouseholdContext,
        { value: store },
        createElement(CurrentHouseholdContext, { value: household }, children),
      );
  });

  function render(query = "") {
    return renderHook(() => useGroceryOverviewController(query), { wrapper });
  }

  it("loads the overview for the search query", async () => {
    const { result } = render("milk");

    await expect(result.current.promise).resolves.toBe(overview);
    expect(load).toHaveBeenCalledWith("h1", "milk", expect.any(AbortSignal));
  });

  it("loads again in place when the query changes", () => {
    let query = "milk";
    const { rerender } = renderHook(() => useGroceryOverviewController(query), {
      wrapper,
    });

    query = "eggs";
    rerender();

    expect(load).toHaveBeenCalledTimes(2);
    expect(load.mock.calls[1][1]).toBe("eggs");
  });

  it("creates a list, reloads and resolves to its id", async () => {
    const { result } = render();

    let id = "";
    await act(async () => {
      id = await result.current.create({ name: "Party", tag: null });
    });

    expect(id).toBe("new-list");
    expect(createList).toHaveBeenCalledWith("h1", { name: "Party", tag: null });
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("copies a list's name and tag from it", async () => {
    const { result } = render();

    await act(async () => {
      await result.current.copy(list("old-list", "Saturday"));
    });

    expect(createList).toHaveBeenCalledWith("h1", {
      name: "Saturday",
      tag: "weekly",
      copyFromId: "old-list",
    });
  });

  describe("startFromTag", () => {
    it("copies the latest completed list with the tag", async () => {
      const search = jest
        .spyOn(GroceryService, "search")
        .mockResolvedValue([list("latest", "Big shop"), list("older")]);
      const { result } = render();

      let id = "";
      await act(async () => {
        id = await result.current.startFromTag("weekly");
      });

      expect(id).toBe("new-list");
      expect(search).toHaveBeenCalledWith("h1", {
        status: "completed",
        tag: "weekly",
      });
      expect(createList).toHaveBeenCalledWith("h1", {
        name: "Big shop",
        tag: "weekly",
        copyFromId: "latest",
      });
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("starts an empty list named after the tag when none is completed", async () => {
      jest.spyOn(GroceryService, "search").mockResolvedValue([]);
      const { result } = render();

      await act(async () => {
        await result.current.startFromTag("party");
      });

      expect(createList).toHaveBeenCalledWith("h1", {
        name: "party",
        tag: "party",
      });
    });

    it("invalidates and rethrows when the search is stale", async () => {
      const error = new StaleContextError("household changed");
      jest.spyOn(GroceryService, "search").mockRejectedValue(error);
      const { result } = render();

      await act(async () => {
        await expect(result.current.startFromTag("weekly")).rejects.toBe(error);
      });

      expect(invalidate).toHaveBeenCalledTimes(1);
      expect(createList).not.toHaveBeenCalled();
      expect(load).toHaveBeenCalledTimes(1);
    });
  });

  it("rethrows a failed create without reloading", async () => {
    const error = new Error("invalid name");
    createList.mockRejectedValue(error);
    const { result } = render();

    await act(async () => {
      await expect(result.current.create({ name: "" })).rejects.toBe(error);
    });

    expect(invalidate).not.toHaveBeenCalled();
    expect(load).toHaveBeenCalledTimes(1);
  });
});
