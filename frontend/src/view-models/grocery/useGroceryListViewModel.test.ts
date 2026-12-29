import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import type { GroceryListStore } from "../../contexts/grocery";
import {
  GroceryListContext,
  GroceryListStoreContext,
} from "../../contexts/grocery/GroceryListContext";
import type { IGroceryItem, IGroceryListDetail } from "../../models";
import { useGroceryListViewModel } from "./useGroceryListViewModel";

const item = (
  id: string,
  category: string | null,
  checkedAt: string | null = null,
): IGroceryItem => ({
  id,
  listId: "list-1",
  name: id,
  quantity: null,
  category,
  addedBy: "alex",
  checkedAt,
  checkedBy: checkedAt ? "alex" : null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
});

const listOf = (
  items: IGroceryItem[],
  completedAt: string | null = null,
): IGroceryListDetail => ({
  id: "list-1",
  name: "Weekly shop",
  tag: "weekly",
  createdBy: "alex",
  completedAt,
  completedBy: completedAt ? "alex" : null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  itemCount: items.length,
  checkedCount: items.filter((i) => i.checkedAt !== null).length,
  items,
});

function storeOf(fields: Partial<GroceryListStore> = {}) {
  return {
    isRefreshing: false,
    refresh: jest.fn(),
    addItem: jest.fn(async () => "item-1"),
    update: jest.fn(async () => {}),
    remove: jest.fn(async () => {}),
    copy: jest.fn(async () => "list 2"),
    ...fields,
  };
}

function render(
  list: IGroceryListDetail,
  store: Partial<GroceryListStore> = storeOf(),
) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      MemoryRouter,
      { initialEntries: ["/groceries/list-1"] },
      createElement(
        GroceryListStoreContext.Provider,
        { value: store as GroceryListStore },
        createElement(
          GroceryListContext.Provider,
          { value: { value: list } },
          children,
        ),
      ),
    );
  return renderHook(
    () => ({ vm: useGroceryListViewModel(), location: useLocation() }),
    { wrapper },
  );
}

describe("useGroceryListViewModel", () => {
  it("groups what is left by category and lists checked items apart", () => {
    const { result } = render(
      listOf([
        item("milk", "Dairy"),
        item("bread", "Bakery", "2026-12-08T10:00:00Z"),
        item("foil", null),
        item("cheese", "dairy"),
      ]),
    );
    const { vm } = result.current;

    expect(
      vm.groups.map((g) => [g.category, g.items.map((i) => i.id)]),
    ).toEqual([
      ["Dairy", ["milk", "cheese"]],
      [null, ["foil"]],
    ]);
    expect(vm.checked.map((i) => i.id)).toEqual(["bread"]);
    expect(vm.remaining).toBe(3);
    expect(vm.status).toBe("1 of 4 checked");
    expect(vm.isEmpty).toBe(false);
    expect(vm.isCompleted).toBe(false);
    expect(vm.categories.slice(0, 2)).toEqual(["Dairy", "Bakery"]);
  });

  it("describes an empty list", () => {
    const { result } = render(listOf([]));

    expect(result.current.vm.isEmpty).toBe(true);
    expect(result.current.vm.status).toBe("0 of 0 checked");
  });

  it("says when a completed list was completed", () => {
    const completedAt = "2026-12-08T15:00:00Z";
    const { result } = render(listOf([item("milk", null)], completedAt));
    const date = new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
    }).format(new Date(completedAt));

    expect(result.current.vm.isCompleted).toBe(true);
    expect(result.current.vm.status).toBe(`Completed ${date}`);
  });

  it("completes and reopens the list", async () => {
    const store = storeOf();
    const { result } = render(listOf([]), store);

    await act(async () => {
      await expect(result.current.vm.complete()).resolves.toBeNull();
    });
    await act(async () => {
      await result.current.vm.reopen();
    });

    expect(store.update).toHaveBeenNthCalledWith(1, { completed: true });
    expect(store.update).toHaveBeenNthCalledWith(2, { completed: false });
  });

  it("goes back to the groceries page after removing the list", async () => {
    const store = storeOf();
    const { result } = render(listOf([]), store);

    await act(async () => {
      await expect(result.current.vm.remove()).resolves.toBeNull();
    });

    expect(store.remove).toHaveBeenCalled();
    await waitFor(() =>
      expect(result.current.location.pathname).toBe("/groceries"),
    );
  });

  it("stays put when removing fails", async () => {
    const { result } = render(
      listOf([]),
      storeOf({ remove: () => Promise.reject(new Error("500")) }),
    );

    await act(async () => {
      await expect(result.current.vm.remove()).resolves.toBe(
        "We couldn't change this list. Please try again.",
      );
    });
    expect(result.current.location.pathname).toBe("/groceries/list-1");
  });

  it("copies the list by name and tag and opens the copy", async () => {
    const store = storeOf();
    const { result } = render(listOf([]), store);

    await act(async () => {
      await result.current.vm.shopAgain();
    });

    expect(store.copy).toHaveBeenCalledWith("Weekly shop", "weekly");
    await waitFor(() =>
      expect(result.current.location.pathname).toBe("/groceries/list%202"),
    );
  });

  it("is disabled while the store refreshes", () => {
    const { result } = render(listOf([]), storeOf({ isRefreshing: true }));

    expect(result.current.vm.disabled).toBe(true);
    expect(result.current.vm.isRefreshing).toBe(true);
  });
});
