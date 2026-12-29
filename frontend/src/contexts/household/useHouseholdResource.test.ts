import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { StaleContextError } from "../../services/errors";
import type { IHouseholdData } from "../../services/household";
import { CurrentHouseholdContext } from "./CurrentHouseholdContext";
import { HouseholdContext } from "./HouseholdContext";
import type { HouseholdStore } from "./useHouseholdController";
import { useHouseholdResource } from "./useHouseholdResource";

function makeHousehold(id = "h1"): IHouseholdData {
  return {
    id,
    name: "Home",
    timezone: "America/New_York",
    ownerUserId: null,
    members: [],
  };
}

function scope(household: IHouseholdData, invalidate: () => void) {
  const store = { invalidate } as unknown as HouseholdStore;
  return ({ children }: { children: ReactNode }) =>
    createElement(
      HouseholdContext,
      { value: store },
      createElement(CurrentHouseholdContext, { value: household }, children),
    );
}

describe("useHouseholdResource", () => {
  let household: IHouseholdData;
  let invalidate: jest.Mock<() => void>;
  let load: jest.Mock<
    (current: IHouseholdData, signal: AbortSignal) => Promise<string>
  >;

  beforeEach(() => {
    // A fresh household per test keeps the per-household loader cache empty.
    household = makeHousehold();
    invalidate = jest.fn();
    load = jest.fn(async () => "value");
  });

  it("loads with the current household and an abort signal", async () => {
    const { result } = renderHook(() => useHouseholdResource("thing", load), {
      wrapper: scope(household, invalidate),
    });

    await expect(result.current.promise).resolves.toBe("value");
    expect(load).toHaveBeenCalledTimes(1);
    expect(load.mock.calls[0][0]).toBe(household);
    expect(load.mock.calls[0][1]).toBeInstanceOf(AbortSignal);
    expect(result.current.household).toBe(household);
  });

  it("shares one request between consumers with the same name and key", () => {
    const other = jest.fn(async () => "other");
    renderHook(
      () => {
        useHouseholdResource("thing", load, "a");
        useHouseholdResource("thing", other, "a");
      },
      { wrapper: scope(household, invalidate) },
    );

    expect(load).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  it("loads separately for a different key or name", () => {
    renderHook(
      () => {
        useHouseholdResource("thing", load, "a");
        useHouseholdResource("thing", load, "b");
        useHouseholdResource("other", load, "a");
      },
      { wrapper: scope(household, invalidate) },
    );

    expect(load).toHaveBeenCalledTimes(3);
  });

  it("invalidates the household when the load is rejected as stale", async () => {
    load.mockRejectedValue(new StaleContextError("stale"));
    renderHook(() => useHouseholdResource("thing", load), {
      wrapper: scope(household, invalidate),
    });

    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(1));
  });

  it("does not invalidate on another load failure", async () => {
    load.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useHouseholdResource("thing", load), {
      wrapper: scope(household, invalidate),
    });

    await expect(result.current.promise).rejects.toThrow("offline");
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("invalidates when a reload is rejected as stale, keeping the loaded result", async () => {
    const { result } = renderHook(() => useHouseholdResource("thing", load), {
      wrapper: scope(household, invalidate),
    });
    await expect(result.current.promise).resolves.toBe("value");
    load.mockRejectedValue(new StaleContextError("stale"));

    act(() => result.current.refresh());

    await expect(result.current.promise).resolves.toBe("value");
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  describe("write", () => {
    it("returns the saved value and refreshes after a successful write", async () => {
      const { result } = renderHook(() => useHouseholdResource("thing", load), {
        wrapper: scope(household, invalidate),
      });

      await act(async () => {
        await expect(
          result.current.writeResult(async () => "done"),
        ).resolves.toBe("done");
      });

      expect(load).toHaveBeenCalledTimes(2);
      expect(invalidate).not.toHaveBeenCalled();
    });

    it("runs onSuccess instead of refreshing when given", async () => {
      const onSuccess = jest.fn();
      const { result } = renderHook(() => useHouseholdResource("thing", load), {
        wrapper: scope(household, invalidate),
      });

      await act(() => result.current.write(async () => undefined, onSuccess));

      expect(onSuccess).toHaveBeenCalledTimes(1);
      expect(load).toHaveBeenCalledTimes(1);
    });

    it("invalidates and rethrows a stale rejection without refreshing", async () => {
      const error = new StaleContextError("stale");
      const onSuccess = jest.fn();
      const { result } = renderHook(() => useHouseholdResource("thing", load), {
        wrapper: scope(household, invalidate),
      });

      await act(async () => {
        await expect(
          result.current.write(() => Promise.reject(error), onSuccess),
        ).rejects.toBe(error);
      });

      expect(invalidate).toHaveBeenCalledTimes(1);
      expect(onSuccess).not.toHaveBeenCalled();
      expect(load).toHaveBeenCalledTimes(1);
    });

    it("rethrows another failure without invalidating or refreshing", async () => {
      const error = new Error("bad request");
      const { result } = renderHook(() => useHouseholdResource("thing", load), {
        wrapper: scope(household, invalidate),
      });

      await act(async () => {
        await expect(
          result.current.write(() => Promise.reject(error)),
        ).rejects.toBe(error);
      });

      expect(invalidate).not.toHaveBeenCalled();
      expect(load).toHaveBeenCalledTimes(1);
    });
  });

  it("throws outside HouseholdScope", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => useHouseholdResource("thing", load))).toThrow(
      "useCurrentHousehold called outside HouseholdScope",
    );
  });
});
