import { describe, expect, it } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { TodayTab } from "./TodayTab";
import { useTodayViewModel } from "./useTodayViewModel";

describe("useTodayViewModel", () => {
  it("shows tasks first and switches to groceries", () => {
    const { result } = renderHook(() => useTodayViewModel());
    expect(result.current.tab).toBe(TodayTab.Tasks);

    act(() => result.current.setTab(TodayTab.Groceries));

    expect(result.current.tab).toBe(TodayTab.Groceries);
  });
});
