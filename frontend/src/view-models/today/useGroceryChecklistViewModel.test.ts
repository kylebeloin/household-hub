import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import type { GroceryListStore } from "../../contexts/grocery";
import {
  GroceryListContext,
  GroceryListStoreContext,
} from "../../contexts/grocery/GroceryListContext";
import type { IGroceryItem, IGroceryListDetail } from "../../models";
import { useGroceryChecklistViewModel } from "./useGroceryChecklistViewModel";

const item = (
  id: string,
  fields: Partial<IGroceryItem> = {},
): IGroceryItem => ({
  id,
  listId: "list-1",
  name: id,
  quantity: null,
  category: null,
  addedBy: "alex",
  checkedAt: null,
  checkedBy: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  ...fields,
});

const list: IGroceryListDetail = {
  id: "list-1",
  name: "Weekly shop",
  tag: null,
  createdBy: "alex",
  completedAt: null,
  completedBy: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  itemCount: 4,
  checkedCount: 1,
  items: [
    item("foil"),
    item("milk", { category: "Dairy", quantity: "2 L" }),
    item("bread", { category: "Bakery", checkedAt: "2026-12-08T10:00:00Z" }),
    item("apples", { category: "Produce" }),
  ],
};

function render(store: Partial<GroceryListStore>) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      GroceryListStoreContext.Provider,
      { value: store as GroceryListStore },
      createElement(
        GroceryListContext.Provider,
        { value: { value: list } },
        children,
      ),
    );
  return renderHook(() => useGroceryChecklistViewModel(), { wrapper });
}

describe("useGroceryChecklistViewModel", () => {
  it("lists unchecked then checked items in category order with quantities", () => {
    const { result } = render({});

    expect(
      result.current.items.map(({ key, title }) => ({ key, title })),
    ).toEqual([
      { key: "grocery-milk", title: "milk · 2 L" },
      { key: "grocery-apples", title: "apples" },
      { key: "grocery-foil", title: "foil" },
      { key: "grocery-bread", title: "bread" },
    ]);
    expect(result.current.items.map(({ isChecked }) => isChecked)).toEqual([
      false,
      false,
      false,
      true,
    ]);
  });

  it("checks and unchecks the item", async () => {
    const updateItem = jest.fn<GroceryListStore["updateItem"]>(async () => {});
    const { result } = render({ updateItem });
    const [milk] = result.current.items;

    await milk.check();
    await milk.uncheck();

    expect(updateItem).toHaveBeenNthCalledWith(1, "milk", { checked: true });
    expect(updateItem).toHaveBeenNthCalledWith(2, "milk", { checked: false });
  });
});
