import { describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, Suspense, type Context, type ReactNode } from "react";
import type { HouseholdStore } from "../contexts/household";
import { HouseholdContext } from "../contexts/household/HouseholdContext";
import { SignedInUserContext, type UserStore } from "../contexts/user";
import { UserContext } from "../contexts/user/UserContext";
import type { IUser } from "../models";
import { StaleContextError } from "../services/errors";
import type { IHouseholdData } from "../services/household";
import { useHouseholdViewModel } from "./useHouseholdViewModel";

const userOf = (fields: Partial<IUser> = {}): IUser => ({
  id: "alex",
  householdId: "home",
  email: "alex@household.test",
  displayName: "Alex",
  role: "member",
  createdAt: "2026-01-01T00:00:00Z",
  settings: {
    color: null,
    avatarUrl: null,
    timezone: null,
    hiddenCalendarIds: [],
  },
  ...fields,
});

const household: IHouseholdData = {
  id: "home",
  name: "Home",
  timezone: "UTC",
  ownerUserId: "sam",
  members: [],
};

function storeOf(fields: Partial<HouseholdStore> = {}) {
  return {
    promise: Promise.resolve<IHouseholdData | null>(household),
    isRefreshing: false,
    create: jest.fn<HouseholdStore["create"]>(),
    update: jest.fn<HouseholdStore["update"]>(),
    addMember: jest.fn<HouseholdStore["addMember"]>(),
    deleteHousehold: jest.fn<HouseholdStore["deleteHousehold"]>(),
    ...fields,
  };
}

function provide<T>(context: Context<T | null>, value: Partial<T>) {
  return (children: ReactNode) =>
    createElement(context.Provider, { value: value as T }, children);
}

async function render(
  store: Partial<HouseholdStore> = storeOf(),
  user: IUser = userOf(),
  userStore: Partial<UserStore> = { isRefreshing: false },
) {
  const layers = [
    provide(SignedInUserContext, user),
    provide(UserContext, userStore),
    provide(HouseholdContext, store),
    (children: ReactNode) => createElement(Suspense, null, children),
  ];
  const wrapper = ({ children }: { children: ReactNode }) =>
    layers.reduceRight<ReactNode>((inner, layer) => layer(inner), children);
  // `use()` suspends on the household promise, so the render must be awaited.
  const rendered = await act(async () =>
    renderHook(() => useHouseholdViewModel(), { wrapper }),
  );
  expect(rendered.result.current).not.toBeNull();
  return rendered;
}

describe("useHouseholdViewModel", () => {
  it("lets an admin, or the owner, manage the household", async () => {
    const admin = await render(storeOf(), userOf({ role: "admin" }));
    const owner = await render(storeOf(), userOf({ id: "sam" }));
    const member = await render();

    expect(admin.result.current).toMatchObject({
      isAdmin: true,
      canManage: true,
    });
    expect(owner.result.current).toMatchObject({
      isAdmin: false,
      canManage: true,
    });
    expect(member.result.current).toMatchObject({
      household,
      isAdmin: false,
      canManage: false,
    });
  });

  it("is busy while either store refreshes", async () => {
    const household = await render(storeOf({ isRefreshing: true }));
    const user = await render(storeOf(), userOf(), { isRefreshing: true });
    const idle = await render();

    expect(household.result.current.busy).toBe(true);
    expect(user.result.current.busy).toBe(true);
    expect(idle.result.current.busy).toBe(false);
  });

  it("is busy while a write runs, then reports success", async () => {
    let finish!: () => void;
    const store = storeOf({
      update: jest.fn<HouseholdStore["update"]>(
        () => new Promise<void>((resolve) => (finish = resolve)),
      ),
    });
    const { result } = await render(store);
    const input = { name: "Our place", timezone: "UTC" };

    let updated!: Promise<void>;
    act(() => {
      updated = result.current.update(input);
    });
    expect(result.current.busy).toBe(true);
    await act(async () => {
      finish();
      await updated;
    });

    expect(store.update).toHaveBeenCalledWith("home", input);
    expect(result.current.busy).toBe(false);
    expect(result.current.message).toBe("Household updated.");
  });

  it("creates a household and adds a member", async () => {
    const store = storeOf();
    const { result } = await render(store);
    const member = {
      email: "sam@household.test",
      displayName: "Sam",
      password: "secret-password",
    };

    await act(async () => {
      await result.current.create({ name: "Home", timezone: "UTC" });
    });
    expect(result.current.message).toBe("Household created.");

    await act(async () => {
      await result.current.addMember(member);
    });
    expect(store.addMember).toHaveBeenCalledWith("home", member);
    expect(result.current.message).toBe("Member added.");
  });

  it("rethrows a failed write for the form and clears the old message", async () => {
    const error = new Error("500");
    const store = storeOf();
    const { result } = await render(store);
    await act(async () => {
      await result.current.create({ name: "Home", timezone: "UTC" });
    });

    jest.mocked(store.update).mockRejectedValue(error);
    await act(async () => {
      await expect(
        result.current.update({ name: "x", timezone: "UTC" }),
      ).rejects.toBe(error);
    });

    expect(result.current.message).toBe("");
    expect(result.current.busy).toBe(false);
  });

  it("refuses to change a household that is not loaded", async () => {
    const store = storeOf({ promise: Promise.resolve(null) });
    const { result } = await render(store);

    await act(async () => {
      await expect(
        result.current.update({ name: "x", timezone: "UTC" }),
      ).rejects.toThrow("No household is loaded");
    });
    expect(store.update).not.toHaveBeenCalled();
  });

  it("deletes the household", async () => {
    const store = storeOf();
    const { result } = await render(store);

    await act(async () => {
      await expect(result.current.remove()).resolves.toBeNull();
    });

    expect(store.deleteHousehold).toHaveBeenCalledWith("home");
    expect(result.current.message).toBe("Household deleted.");
  });

  it("resolves a failed delete to a message", async () => {
    const store = storeOf();
    jest.mocked(store.deleteHousehold).mockRejectedValue(new Error("500"));
    const { result } = await render(store);

    await act(async () => {
      await expect(result.current.remove()).resolves.toBe(
        "We couldn't delete the household. Please try again.",
      );
    });
    expect(result.current.changed).toBe(false);
  });

  it("flags a stale delete as changed, and the next write clears it", async () => {
    const store = storeOf();
    jest
      .mocked(store.deleteHousehold)
      .mockRejectedValue(new StaleContextError("changed"));
    const { result } = await render(store);

    await act(async () => {
      await expect(result.current.remove()).resolves.toBe(
        "Your household changed, so it was not deleted.",
      );
    });
    expect(result.current.changed).toBe(true);

    await act(async () => {
      await result.current.update({ name: "x", timezone: "UTC" });
    });
    expect(result.current.changed).toBe(false);
  });

  it("flags a stale write reported by the form", async () => {
    const { result } = await render();

    act(() => result.current.handleStale());

    expect(result.current.changed).toBe(true);
  });
});
