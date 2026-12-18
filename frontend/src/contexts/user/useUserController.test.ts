import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import type { IUser, IUserSettings } from "../../models";
import { SessionExpiredError, StaleContextError } from "../../services/errors";
import { UserService } from "../../services/user";
import { UserSettingsService } from "../../services/user-settings";
import { useUserController } from "./useUserController";

const settings: IUserSettings = {
  color: null,
  avatarUrl: null,
  timezone: null,
  hiddenCalendarIds: [],
};

const user: IUser = {
  id: "u1",
  householdId: "h1",
  email: "alex@household.test",
  displayName: "Alex",
  role: "admin",
  createdAt: "2026-01-01T00:00:00.000Z",
  settings,
};

describe("useUserController", () => {
  let getCurrentUser: jest.SpiedFunction<typeof UserService.getCurrentUser>;

  beforeEach(() => {
    getCurrentUser = jest
      .spyOn(UserService, "getCurrentUser")
      .mockResolvedValue(null);
  });

  it("loads the current user", async () => {
    getCurrentUser.mockResolvedValue(user);
    const { result } = renderHook(() => useUserController());

    await expect(result.current.promise).resolves.toBe(user);
    expect(getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("installs the signed-in user without reloading", async () => {
    const login = jest.spyOn(UserService, "login").mockResolvedValue(user);
    const { result } = renderHook(() => useUserController());

    let signedIn = false;
    await act(async () => {
      signedIn = await result.current.login("alex@household.test", "secret");
    });

    expect(signedIn).toBe(true);
    expect(login).toHaveBeenCalledWith("alex@household.test", "secret");
    await expect(result.current.promise).resolves.toBe(user);
    expect(getCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("keeps the current resource when the credentials are rejected", async () => {
    jest.spyOn(UserService, "login").mockResolvedValue(null);
    const { result } = renderHook(() => useUserController());
    const before = result.current.promise;

    let signedIn = true;
    await act(async () => {
      signedIn = await result.current.login("alex@household.test", "wrong");
    });

    expect(signedIn).toBe(false);
    expect(result.current.promise).toBe(before);
  });

  it("clears the user on logout", async () => {
    getCurrentUser.mockResolvedValue(user);
    jest.spyOn(UserService, "logout").mockResolvedValue();
    const { result } = renderHook(() => useUserController());

    await act(() => result.current.logout());

    await expect(result.current.promise).resolves.toBeNull();
  });

  it("keeps the user when logout fails", async () => {
    getCurrentUser.mockResolvedValue(user);
    jest
      .spyOn(UserService, "logout")
      .mockRejectedValue(new Error("network down"));
    const { result } = renderHook(() => useUserController());

    await act(async () => {
      await expect(result.current.logout()).rejects.toThrow("network down");
    });

    await expect(result.current.promise).resolves.toBe(user);
  });

  it("clears the user after revoking every session", async () => {
    jest.spyOn(UserService, "logoutAll").mockResolvedValue();
    const { result } = renderHook(() => useUserController());

    await act(() => result.current.logoutAll(user));

    await expect(result.current.promise).resolves.toBeNull();
  });

  it("rechecks the user when a password change finds an expired session", async () => {
    getCurrentUser.mockResolvedValueOnce(user).mockResolvedValue(null);
    const error = new SessionExpiredError("Session expired");
    jest.spyOn(UserService, "changePassword").mockRejectedValue(error);
    const { result } = renderHook(() => useUserController());
    await result.current.promise;

    await act(async () => {
      await expect(
        result.current.changePassword(user, "old password", "new password"),
      ).rejects.toBe(error);
    });

    expect(getCurrentUser).toHaveBeenCalledTimes(2);
    await expect(result.current.promise).resolves.toBeNull();
  });

  it("keeps the user signed in when the current password is incorrect", async () => {
    getCurrentUser.mockResolvedValue(user);
    jest.spyOn(UserService, "changePassword").mockResolvedValue(false);
    const { result } = renderHook(() => useUserController());
    await result.current.promise;

    await act(async () => {
      await expect(
        result.current.changePassword(user, "wrong", "new password"),
      ).resolves.toBe(false);
    });

    expect(getCurrentUser).toHaveBeenCalledTimes(1);
    await expect(result.current.promise).resolves.toBe(user);
  });

  describe("updateSettings", () => {
    it("installs the saved settings on the user without reloading", async () => {
      const saved: IUserSettings = { ...settings, color: "#ff0000" };
      const update = jest
        .spyOn(UserSettingsService, "update")
        .mockResolvedValue(saved);
      const { result } = renderHook(() => useUserController());

      await act(() =>
        result.current.updateSettings(user, { color: "#ff0000" }),
      );

      expect(update).toHaveBeenCalledWith("u1", { color: "#ff0000" });
      await expect(result.current.promise).resolves.toEqual({
        ...user,
        settings: saved,
      });
      expect(getCurrentUser).toHaveBeenCalledTimes(1);
    });

    it("reloads the user and rethrows a stale rejection", async () => {
      const error = new StaleContextError("session changed");
      jest.spyOn(UserSettingsService, "update").mockRejectedValue(error);
      const { result } = renderHook(() => useUserController());

      await act(async () => {
        await expect(
          result.current.updateSettings(user, { color: null }),
        ).rejects.toBe(error);
      });

      expect(getCurrentUser).toHaveBeenCalledTimes(2);
    });

    it("rethrows another failure without reloading", async () => {
      const error = new Error("invalid colour");
      jest.spyOn(UserSettingsService, "update").mockRejectedValue(error);
      getCurrentUser.mockResolvedValue(user);
      const { result } = renderHook(() => useUserController());

      await act(async () => {
        await expect(
          result.current.updateSettings(user, { color: "nope" }),
        ).rejects.toBe(error);
      });

      expect(getCurrentUser).toHaveBeenCalledTimes(1);
      await expect(result.current.promise).resolves.toBe(user);
    });
  });
});
