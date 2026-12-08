import { describe, expect, it } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { OpenGroceryListsContext } from "../../contexts/grocery/OpenGroceryListsContext";
import type { IGroceryList } from "../../models";
import { useKioskGroceriesViewModel } from "./useKioskGroceriesViewModel";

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

function render(open: IGroceryList[]) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      OpenGroceryListsContext.Provider,
      { value: { value: open } },
      children,
    );
  return renderHook(() => useKioskGroceriesViewModel(), { wrapper });
}

describe("useKioskGroceriesViewModel", () => {
  it("shows nothing without open lists", () => {
    const { result } = render([]);

    expect(result.current).toEqual({ current: null, moreCount: 0 });
  });

  it("picks the list with the most left to buy, not the most items", () => {
    const { result } = render([
      list("big-but-done", 10, 9),
      list("most-left", 4, 0),
      list("small", 2, 1),
    ]);

    expect(result.current.current?.id).toBe("most-left");
    expect(result.current.moreCount).toBe(2);
  });

  it("keeps the newest (first) list on a tie", () => {
    const { result } = render([list("newer", 3, 0), list("older", 5, 2)]);

    expect(result.current.current?.id).toBe("newer");
    expect(result.current.moreCount).toBe(1);
  });
});
