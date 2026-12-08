import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import type { IChoreInput } from "../../models";
import { ChoreService, type IChoreOverview } from "../../services/chore";
import { StaleContextError } from "../../services/errors";
import type { IHouseholdData } from "../../services/household";
import type { HouseholdStore } from "../household";
import { CurrentHouseholdContext } from "../household/CurrentHouseholdContext";
import { HouseholdContext } from "../household/HouseholdContext";
import { useChoreOverviewController } from "./useChoreOverviewController";

type Store = ReturnType<typeof useChoreOverviewController>;

const overview: IChoreOverview = { chores: [], due: [] };
const input = { title: "Bins" } as IChoreInput;

describe("useChoreOverviewController", () => {
  let invalidate: jest.Mock<() => void>;
  let load: jest.SpiedFunction<typeof ChoreService.overview>;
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
    load = jest.spyOn(ChoreService, "overview").mockResolvedValue(overview);
    const store = { invalidate } as unknown as HouseholdStore;
    wrapper = ({ children }) =>
      createElement(
        HouseholdContext,
        { value: store },
        createElement(CurrentHouseholdContext, { value: household }, children),
      );
  });

  function render() {
    return renderHook(() => useChoreOverviewController(), { wrapper });
  }

  it("loads the overview for the current household", async () => {
    const { result } = render();

    await expect(result.current.promise).resolves.toBe(overview);
    expect(load).toHaveBeenCalledWith("h1", expect.any(AbortSignal));
  });

  it.each([
    {
      command: "create",
      spy: () => jest.spyOn(ChoreService, "create"),
      run: (store: Store) => store.create(input),
      args: ["h1", input],
    },
    {
      command: "update",
      spy: () => jest.spyOn(ChoreService, "update"),
      run: (store: Store) => store.update("c1", input),
      args: ["h1", "c1", input],
    },
    {
      command: "archive",
      spy: () => jest.spyOn(ChoreService, "archive"),
      run: (store: Store) => store.archive("c1"),
      args: ["h1", "c1"],
    },
    {
      command: "complete",
      spy: () => jest.spyOn(ChoreService, "complete"),
      run: (store: Store) => store.complete("o1"),
      args: ["h1", "o1"],
    },
    {
      command: "skip",
      spy: () => jest.spyOn(ChoreService, "skip"),
      run: (store: Store) => store.skip("o1"),
      args: ["h1", "o1"],
    },
    {
      command: "reopen",
      spy: () => jest.spyOn(ChoreService, "reopen"),
      run: (store: Store) => store.reopen("o1"),
      args: ["h1", "o1"],
    },
  ])("$command writes and reloads the overview", async ({ spy, run, args }) => {
    const service = spy().mockResolvedValue(undefined as never);
    const { result } = render();

    await act(() => run(result.current));

    expect(service.mock.calls).toEqual([args]);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("invalidates the household and rethrows a stale write", async () => {
    const error = new StaleContextError("household changed");
    jest.spyOn(ChoreService, "archive").mockRejectedValue(error);
    const { result } = render();

    await act(async () => {
      await expect(result.current.archive("c1")).rejects.toBe(error);
    });

    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("rethrows another failure without reloading", async () => {
    const error = new Error("already done");
    jest.spyOn(ChoreService, "complete").mockRejectedValue(error);
    const { result } = render();

    await act(async () => {
      await expect(result.current.complete("o1")).rejects.toBe(error);
    });

    expect(invalidate).not.toHaveBeenCalled();
    expect(load).toHaveBeenCalledTimes(1);
  });
});
