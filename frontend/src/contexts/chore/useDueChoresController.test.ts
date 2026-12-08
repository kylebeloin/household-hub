import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { ChoreService } from "../../services/chore";
import { StaleContextError } from "../../services/errors";
import type { IHouseholdData } from "../../services/household";
import type { HouseholdStore } from "../household";
import { CurrentHouseholdContext } from "../household/CurrentHouseholdContext";
import { HouseholdContext } from "../household/HouseholdContext";
import { useDueChoresController } from "./useDueChoresController";

describe("useDueChoresController", () => {
  let invalidate: jest.Mock<() => void>;
  let due: jest.SpiedFunction<typeof ChoreService.due>;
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
    due = jest.spyOn(ChoreService, "due").mockResolvedValue([]);
    const store = { invalidate } as unknown as HouseholdStore;
    wrapper = ({ children }) =>
      createElement(
        HouseholdContext,
        { value: store },
        createElement(CurrentHouseholdContext, { value: household }, children),
      );
  });

  function render() {
    return renderHook(() => useDueChoresController(), { wrapper });
  }

  it("loads what is due for the current household", async () => {
    const { result } = render();

    await expect(result.current.promise).resolves.toEqual([]);
    expect(due).toHaveBeenCalledWith("h1", expect.any(AbortSignal));
  });

  it("reloads what is due after completing an occurrence", async () => {
    const complete = jest
      .spyOn(ChoreService, "complete")
      .mockResolvedValue(undefined as never);
    const { result } = render();

    await act(() => result.current.complete("o1"));

    expect(complete).toHaveBeenCalledWith("h1", "o1");
    expect(due).toHaveBeenCalledTimes(2);
  });

  it("invalidates the household and rethrows a stale skip", async () => {
    const error = new StaleContextError("household changed");
    jest.spyOn(ChoreService, "skip").mockRejectedValue(error);
    const { result } = render();

    await act(async () => {
      await expect(result.current.skip("o1")).rejects.toBe(error);
    });

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(due).toHaveBeenCalledTimes(1);
  });

  it("rethrows another failure without reloading", async () => {
    const error = new Error("nothing to undo");
    jest.spyOn(ChoreService, "reopen").mockRejectedValue(error);
    const { result } = render();

    await act(async () => {
      await expect(result.current.reopen("o1")).rejects.toBe(error);
    });

    expect(invalidate).not.toHaveBeenCalled();
    expect(due).toHaveBeenCalledTimes(1);
  });
});
