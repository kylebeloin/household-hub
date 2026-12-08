import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, Suspense, type ReactNode } from "react";
import type { IHouseholdData } from "../../services/household";
import { CurrentHouseholdContext } from "./CurrentHouseholdContext";
import { defineHouseholdResource } from "./defineHouseholdResource";
import { HouseholdContext } from "./HouseholdContext";
import { HouseholdResourceProvider } from "./HouseholdResourceProvider";
import type { IHouseholdResourceScope } from "./IHouseholdResource";
import { ResolveHouseholdResource } from "./ResolveHouseholdResource";
import type { HouseholdStore } from "./useHouseholdController";
import { useResourceStore } from "./useResourceStore";
import { useResourceValue } from "./useResourceValue";

interface IRange {
  from: string;
  to: string;
}

function makeHousehold(): IHouseholdData {
  return {
    id: "h1",
    name: "Home",
    timezone: "America/New_York",
    ownerUserId: null,
    members: [],
  };
}

function scope(household: IHouseholdData, children: ReactNode) {
  const store = { invalidate: jest.fn() } as unknown as HouseholdStore;
  return createElement(
    HouseholdContext,
    { value: store },
    createElement(CurrentHouseholdContext, { value: household }, children),
  );
}

describe("defineHouseholdResource", () => {
  let household: IHouseholdData;

  beforeEach(() => {
    household = makeHousehold();
  });

  it("keys a resource without arguments by an empty string", () => {
    const resource = defineHouseholdResource({
      name: "things",
      load: async () => [],
      commands: () => ({}),
    });

    expect(resource.key(undefined)).toBe("");
  });

  it("gives each resource its own contexts", () => {
    const definition = {
      name: "things",
      load: async () => [],
      commands: () => ({}),
    };
    const first = defineHouseholdResource(definition);
    const second = defineHouseholdResource(definition);

    expect(first.storeContext).not.toBe(second.storeContext);
    expect(first.valueContext).not.toBe(second.valueContext);
  });

  describe("mounted with HouseholdResourceProvider", () => {
    const load = jest.fn(
      async (current: IHouseholdData, _signal: AbortSignal, range: IRange) =>
        `${current.id}:${range.from}-${range.to}`,
    );
    const commands = jest.fn(
      ({ household, write }: IHouseholdResourceScope) => ({
        save: () => write(async () => household.id),
      }),
    );
    const resource = defineHouseholdResource({
      name: "ranged",
      load,
      key: (range: IRange) => `${range.from}/${range.to}`,
      commands,
    });

    beforeEach(() => {
      load.mockClear();
      commands.mockClear();
    });

    const RangedProvider = HouseholdResourceProvider<
      string,
      { save: () => Promise<void> },
      IRange
    >;
    const RangedResolver = ResolveHouseholdResource<
      string,
      { save: () => Promise<void> },
      IRange
    >;
    let range: IRange;

    function provide(children: ReactNode) {
      return scope(
        household,
        createElement(RangedProvider, {
          resource,
          args: range,
          children,
        }),
      );
    }

    function render(initial: IRange) {
      range = initial;
      return renderHook(() => useResourceStore(resource), {
        wrapper: ({ children }: { children: ReactNode }) => provide(children),
      });
    }

    it("loads with the provider's args and exposes the commands", async () => {
      const { result } = render({ from: "2026-12-01", to: "2026-12-31" });

      await expect(result.current.promise).resolves.toBe(
        "h1:2026-12-01-2026-12-31",
      );
      expect(commands.mock.calls[0][0].household).toBe(household);
      expect(typeof result.current.save).toBe("function");
    });

    it("loads again in place when the args change", async () => {
      const { result, rerender } = render({
        from: "2026-12-01",
        to: "2026-12-31",
      });

      range = { from: "2027-01-01", to: "2027-01-31" };
      rerender();

      await expect(result.current.promise).resolves.toBe(
        "h1:2027-01-01-2027-01-31",
      );
      expect(load).toHaveBeenCalledTimes(2);
    });

    it("does not load again for equal args", () => {
      const { rerender } = render({ from: "2026-12-01", to: "2026-12-31" });

      range = { from: "2026-12-01", to: "2026-12-31" };
      rerender();

      expect(load).toHaveBeenCalledTimes(1);
    });

    it("refreshes after a command's write succeeds", async () => {
      const { result } = render({ from: "2026-12-01", to: "2026-12-31" });

      await act(() => result.current.save());

      expect(load).toHaveBeenCalledTimes(2);
    });

    it("provides the resolved value below ResolveHouseholdResource", async () => {
      range = { from: "2026-12-01", to: "2026-12-02" };
      const { result } = await act(async () =>
        renderHook(() => useResourceValue(resource), {
          wrapper: ({ children }: { children: ReactNode }) =>
            provide(
              createElement(
                Suspense,
                { fallback: null },
                createElement(RangedResolver, { resource, children }),
              ),
            ),
        }),
      );

      expect(result.current).toBe("h1:2026-12-01-2026-12-02");
    });
  });

  it("throws when the store is read outside its provider", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const resource = defineHouseholdResource({
      name: "things",
      load: async () => [],
      commands: () => ({}),
    });

    expect(() => renderHook(() => useResourceStore(resource))).toThrow(
      "useResourceStore(things) called outside HouseholdResourceProvider",
    );
  });

  it("throws when the value is read outside its resolver", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const resource = defineHouseholdResource({
      name: "things",
      load: async () => [],
      commands: () => ({}),
    });

    expect(() => renderHook(() => useResourceValue(resource))).toThrow(
      "useResourceValue(things) called outside ResolveHouseholdResource",
    );
  });
});
