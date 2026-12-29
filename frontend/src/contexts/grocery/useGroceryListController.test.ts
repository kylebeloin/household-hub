import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import type { IGroceryItem, IGroceryListDetail } from "../../models";
import { StaleContextError } from "../../services/errors";
import { GroceryService } from "../../services/grocery";
import type { IHouseholdData } from "../../services/household";
import type { HouseholdStore } from "../household";
import { CurrentHouseholdContext } from "../household/CurrentHouseholdContext";
import { HouseholdContext } from "../household/HouseholdContext";
import { useGroceryListController } from "./useGroceryListController";

function detail(id: string): IGroceryListDetail {
  return {
    id,
    name: "Weekly shop",
    tag: "weekly",
    createdBy: "u1",
    completedAt: null,
    completedBy: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    itemCount: 0,
    checkedCount: 0,
    items: [],
  };
}

const item: IGroceryItem = {
  id: "item-9",
  listId: "list-1",
  name: "Milk",
  quantity: null,
  category: null,
  addedBy: "u1",
  checkedAt: null,
  checkedBy: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};

describe("useGroceryListController", () => {
  let household: IHouseholdData;
  let invalidate: jest.Mock<() => void>;
  let get: jest.SpiedFunction<typeof GroceryService.get>;
  let wrapper: (props: { children: ReactNode }) => ReactNode;

  beforeEach(() => {
    household = {
      id: "h1",
      name: "Home",
      timezone: "America/New_York",
      ownerUserId: null,
      members: [],
    };
    invalidate = jest.fn();
    get = jest
      .spyOn(GroceryService, "get")
      .mockImplementation(async (_household, listId) => detail(listId));
    const store = { invalidate } as unknown as HouseholdStore;
    wrapper = ({ children }) =>
      createElement(
        HouseholdContext,
        { value: store },
        createElement(CurrentHouseholdContext, { value: household }, children),
      );
  });

  function render(listId = "list-1") {
    return renderHook(() => useGroceryListController(listId), { wrapper });
  }

  it("loads the list for the current household", async () => {
    const { result } = render();

    await expect(result.current.promise).resolves.toEqual(detail("list-1"));
    expect(get).toHaveBeenCalledWith("h1", "list-1", expect.any(AbortSignal));
  });

  it("loads each list separately", () => {
    renderHook(
      () => {
        useGroceryListController("list-1");
        useGroceryListController("list-2");
      },
      { wrapper },
    );

    expect(get).toHaveBeenCalledTimes(2);
  });

  it.each([
    {
      command: "update",
      spy: () =>
        jest
          .spyOn(GroceryService, "updateList")
          .mockResolvedValue(detail("list-1")),
      run: (store: ReturnType<typeof useGroceryListController>) =>
        store.update({ completed: true }),
      args: ["h1", "list-1", { completed: true }],
    },
    {
      command: "updateItem",
      spy: () =>
        jest.spyOn(GroceryService, "updateItem").mockResolvedValue(item),
      run: (store: ReturnType<typeof useGroceryListController>) =>
        store.updateItem("item-1", { checked: true }),
      args: ["h1", "list-1", "item-1", { checked: true }],
    },
    {
      command: "removeItem",
      spy: () => jest.spyOn(GroceryService, "removeItem").mockResolvedValue(),
      run: (store: ReturnType<typeof useGroceryListController>) =>
        store.removeItem("item-1"),
      args: ["h1", "list-1", "item-1"],
    },
  ])("$command writes and reloads the list", async ({ spy, run, args }) => {
    const service = spy();
    const { result } = render();

    await act(() => run(result.current));

    expect(service.mock.calls).toEqual([args]);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("addItem writes, reloads the list and resolves to the new item's id", async () => {
    const createItem = jest
      .spyOn(GroceryService, "createItem")
      .mockResolvedValue(item);
    const { result } = render();

    let id = "";
    await act(async () => {
      id = await result.current.addItem({ name: "Milk" });
    });

    expect(createItem.mock.calls).toEqual([["h1", "list-1", { name: "Milk" }]]);
    expect(get).toHaveBeenCalledTimes(2);
    expect(id).toBe("item-9");
  });

  it("does not reload a removed list", async () => {
    const removeList = jest
      .spyOn(GroceryService, "removeList")
      .mockResolvedValue();
    const { result } = render();

    await act(() => result.current.remove());

    expect(removeList).toHaveBeenCalledWith("h1", "list-1");
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("copies the list into a new one and resolves to its id", async () => {
    const createList = jest
      .spyOn(GroceryService, "createList")
      .mockResolvedValue(detail("list-2"));
    const { result } = render();

    let id = "";
    await act(async () => {
      id = await result.current.copy("Next shop", "weekly");
    });

    expect(id).toBe("list-2");
    expect(createList).toHaveBeenCalledWith("h1", {
      name: "Next shop",
      tag: "weekly",
      copyFromId: "list-1",
    });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("invalidates the household and rethrows when a copy is stale", async () => {
    const error = new StaleContextError("household changed");
    jest.spyOn(GroceryService, "createList").mockRejectedValue(error);
    const { result } = render();

    await act(async () => {
      await expect(result.current.copy("Next", null)).rejects.toBe(error);
    });

    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it("invalidates the household and rethrows a stale write", async () => {
    const error = new StaleContextError("household changed");
    jest.spyOn(GroceryService, "updateList").mockRejectedValue(error);
    const { result } = render();

    await act(async () => {
      await expect(result.current.update({ name: "x" })).rejects.toBe(error);
    });

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("rethrows another failure without reloading", async () => {
    const error = new Error("not found");
    jest.spyOn(GroceryService, "createItem").mockRejectedValue(error);
    const { result } = render();

    await act(async () => {
      await expect(result.current.addItem({ name: "Eggs" })).rejects.toBe(
        error,
      );
    });

    expect(invalidate).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(1);
  });
});
