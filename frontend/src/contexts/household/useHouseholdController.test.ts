import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import type { IUser } from "../../models";
import { SessionExpiredError, StaleContextError } from "../../services/errors";
import {
  HouseholdService,
  type IHouseholdData,
} from "../../services/household";
import { UserContext } from "../user/UserContext";
import { SignedInUserContext, type UserStore } from "../user";
import { useHouseholdController } from "./useHouseholdController";

const household = {
  id: "h1",
  name: "Home",
  timezone: "America/New_York",
  ownerUserId: "u1",
  members: [],
} satisfies IHouseholdData;

const input = { name: "Home", timezone: "Europe/London" };
const user: IUser = {
  id: household.ownerUserId,
  householdId: household.id,
  role: "admin",
  email: "owner@household.test",
  displayName: "Owner",
  createdAt: "2026-01-05T10:00:00.000Z",
  settings: {
    color: null,
    avatarUrl: null,
    timezone: null,
    hiddenCalendarIds: [],
  },
};

describe("useHouseholdController", () => {
  let getHousehold: jest.SpiedFunction<typeof HouseholdService.getHousehold>;
  let refreshUser: jest.Mock<() => void>;
  let wrapper: (props: { children: ReactNode }) => ReactNode;

  beforeEach(() => {
    getHousehold = jest
      .spyOn(HouseholdService, "getHousehold")
      .mockResolvedValue(household);
    refreshUser = jest.fn();
    const userStore = { refresh: refreshUser } as unknown as UserStore;
    wrapper = ({ children }) =>
      createElement(
        UserContext,
        { value: userStore },
        createElement(SignedInUserContext, { value: user }, children),
      );
  });

  async function run(command: () => Promise<void>) {
    await act(command);
  }

  it("loads the household", async () => {
    const { result } = renderHook(() => useHouseholdController(), { wrapper });

    await expect(result.current.promise).resolves.toBe(household);
  });

  it("reloads the household and the user after creating one", async () => {
    const create = jest.spyOn(HouseholdService, "create").mockResolvedValue();
    const { result } = renderHook(() => useHouseholdController(), { wrapper });

    await run(() => result.current.create(input));

    expect(create).toHaveBeenCalledWith(input);
    expect(getHousehold).toHaveBeenCalledTimes(2);
    expect(refreshUser).toHaveBeenCalledTimes(1);
  });

  it("rechecks the user after an unauthorized initial load", async () => {
    const error = new SessionExpiredError("Session expired");
    getHousehold.mockRejectedValue(error);
    const { result } = renderHook(() => useHouseholdController(), { wrapper });

    await expect(result.current.promise).rejects.toBe(error);
    await waitFor(() => expect(refreshUser).toHaveBeenCalledTimes(1));
    expect(getHousehold).toHaveBeenCalledTimes(1);
  });

  it("rechecks the user even when a failed refresh retains the cached household", async () => {
    const { result } = renderHook(() => useHouseholdController(), { wrapper });
    await result.current.promise;
    getHousehold.mockRejectedValue(new SessionExpiredError("Session expired"));

    await act(async () => {
      result.current.refresh();
    });

    await waitFor(() => expect(refreshUser).toHaveBeenCalledTimes(1));
    await expect(result.current.promise).resolves.toBe(household);
    expect(getHousehold).toHaveBeenCalledTimes(2);
  });

  it("reloads the household and the user after deleting it", async () => {
    const remove = jest.spyOn(HouseholdService, "delete").mockResolvedValue();
    const { result } = renderHook(() => useHouseholdController(), { wrapper });

    await run(() => result.current.deleteHousehold("h1"));

    expect(remove).toHaveBeenCalledWith("h1");
    expect(getHousehold).toHaveBeenCalledTimes(2);
    expect(refreshUser).toHaveBeenCalledTimes(1);
  });

  it("reloads only the household after an update", async () => {
    const update = jest.spyOn(HouseholdService, "update").mockResolvedValue();
    const { result } = renderHook(() => useHouseholdController(), { wrapper });

    await run(() => result.current.update("h1", input));

    expect(update).toHaveBeenCalledWith("h1", input);
    expect(getHousehold).toHaveBeenCalledTimes(2);
    expect(refreshUser).not.toHaveBeenCalled();
  });

  it("reloads only the household after adding a member", async () => {
    const member = {
      email: "sam@household.test",
      displayName: "Sam",
      password: "secret",
    };
    const addMember = jest
      .spyOn(HouseholdService, "addMember")
      .mockResolvedValue();
    const { result } = renderHook(() => useHouseholdController(), { wrapper });

    await run(() => result.current.addMember("h1", member));

    expect(addMember).toHaveBeenCalledWith("h1", member);
    expect(getHousehold).toHaveBeenCalledTimes(2);
    expect(refreshUser).not.toHaveBeenCalled();
  });

  it("invalidates both and rethrows a stale rejection", async () => {
    const error = new StaleContextError("household changed");
    jest.spyOn(HouseholdService, "update").mockRejectedValue(error);
    const { result } = renderHook(() => useHouseholdController(), { wrapper });

    await run(() =>
      expect(result.current.update("h1", input)).rejects.toBe(error),
    );

    expect(getHousehold).toHaveBeenCalledTimes(2);
    expect(refreshUser).toHaveBeenCalledTimes(1);
  });

  it("rethrows another failure without reloading", async () => {
    const error = new Error("name taken");
    jest.spyOn(HouseholdService, "create").mockRejectedValue(error);
    const { result } = renderHook(() => useHouseholdController(), { wrapper });

    await run(() => expect(result.current.create(input)).rejects.toBe(error));

    expect(getHousehold).toHaveBeenCalledTimes(1);
    expect(refreshUser).not.toHaveBeenCalled();
  });

  it("throws outside UserProvider", () => {
    jest.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => useHouseholdController())).toThrow(
      "useUserStore called outside UserProvider",
    );
  });
});
