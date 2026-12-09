import { describe, expect, it } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { OpenGroceryListsContext } from "../../contexts/grocery/OpenGroceryListsContext";
import type { IGroceryList } from "../../models";
import { useTodayGroceriesViewModel } from "./useTodayGroceriesViewModel";

const list = (
  id: string,
  itemCount: number,
  checkedCount: number,
): IGroceryList => ({
  id,
  name: id,
  tag: null,
  createdBy: "alex",
  completedAt: null,
  completedBy: null,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  itemCount,
  checkedCount,
});

describe("useTodayGroceriesViewModel", () => {
  it("keeps non-empty open lists, including fully checked ones, in order", () => {
    const open = [
      list("newest", 3, 1),
      list("empty", 0, 0),
      list("all-checked", 2, 2),
      list("oldest", 1, 0),
    ];
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        OpenGroceryListsContext.Provider,
        { value: { value: open } },
        children,
      );

    const { result } = renderHook(() => useTodayGroceriesViewModel(), {
      wrapper,
    });

    expect(result.current.lists.map((l) => l.id)).toEqual([
      "newest",
      "all-checked",
      "oldest",
    ]);
  });
});
