import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import type { GroceryListStore } from "../../contexts/grocery";
import { GroceryListStoreContext } from "../../contexts/grocery/GroceryListContext";
import type { IGroceryItem } from "../../models";
import { StaleContextError } from "../../services/errors";
import { useGroceryItemViewModel } from "./useGroceryItemViewModel";

const item = (checkedAt: string | null): IGroceryItem => ({
  id: "item-1",
  listId: "list-1",
  name: "Milk",
  quantity: null,
  category: null,
  addedBy: "alex",
  checkedAt,
  checkedBy: checkedAt ? "alex" : null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
});

function storeOf(fields: Partial<GroceryListStore> = {}) {
  return {
    isRefreshing: false,
    updateItem: jest.fn(async () => {}),
    removeItem: jest.fn(async () => {}),
    ...fields,
  };
}

function render(groceryItem: IGroceryItem, store: Partial<GroceryListStore>) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      GroceryListStoreContext.Provider,
      { value: store as GroceryListStore },
      children,
    );
  return renderHook(() => useGroceryItemViewModel(groceryItem), { wrapper });
}

describe("useGroceryItemViewModel", () => {
  it("checks an unchecked item", async () => {
    const store = storeOf();
    const { result } = render(item(null), store);

    expect(result.current.isChecked).toBe(false);
    await act(async () => {
      await expect(result.current.toggle()).resolves.toBeNull();
    });
    expect(store.updateItem).toHaveBeenCalledWith("item-1", { checked: true });
  });

  it("unchecks a checked item", async () => {
    const store = storeOf();
    const { result } = render(item("2026-12-08T10:00:00Z"), store);

    expect(result.current.isChecked).toBe(true);
    await act(async () => {
      await result.current.toggle();
    });
    expect(store.updateItem).toHaveBeenCalledWith("item-1", {
      checked: false,
    });
  });

  it("unchecks whatever this render last saw", async () => {
    const store = storeOf();
    const { result } = render(item(null), store);

    await act(async () => {
      await result.current.uncheck();
    });
    expect(store.updateItem).toHaveBeenCalledWith("item-1", {
      checked: false,
    });
  });

  it("removes the item", async () => {
    const store = storeOf();
    const { result } = render(item(null), store);

    await act(async () => {
      await expect(result.current.remove()).resolves.toBeNull();
    });
    expect(store.removeItem).toHaveBeenCalledWith("item-1");
  });

  it("resolves failures to messages", async () => {
    const { result } = render(
      item(null),
      storeOf({
        removeItem: () => Promise.reject(new Error("500")),
        updateItem: () => Promise.reject(new StaleContextError("changed")),
      }),
    );

    await act(async () => {
      await expect(result.current.remove()).resolves.toBe(
        "We couldn't change this item. Please try again.",
      );
    });
    await act(async () => {
      await expect(result.current.toggle()).resolves.toBe(
        "Your household changed, so this change was not saved.",
      );
    });
  });

  it("lets an edit throw for the form", async () => {
    const error = new Error("500");
    const updateItem = jest
      .fn<GroceryListStore["updateItem"]>()
      .mockRejectedValue(error);
    const { result } = render(item(null), storeOf({ updateItem }));

    await expect(result.current.edit({ name: "Oat milk" })).rejects.toBe(error);
    expect(updateItem).toHaveBeenCalledWith("item-1", { name: "Oat milk" });
  });

  it("is disabled while the store refreshes", () => {
    const { result } = render(item(null), storeOf({ isRefreshing: true }));

    expect(result.current.disabled).toBe(true);
  });
});
