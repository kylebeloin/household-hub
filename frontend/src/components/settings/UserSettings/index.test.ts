import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import type { UserStore } from "../../../contexts/user";
import type { IUser } from "../../../models";

const useSignedInUser = jest.fn<() => IUser>();
const updateSettings = jest.fn<UserStore["updateSettings"]>();
let UserSettings: typeof import("./index").UserSettings;

beforeAll(async () => {
  jest.doMock("../../../contexts/user", () => ({
    useSignedInUser,
    useUserStore: () => ({ updateSettings }),
  }));
  jest.doMock("../../notifications", () => ({
    useNotifyError: () => jest.fn(),
  }));
  jest.doMock("../../navigation/PageTitle", () => ({ PageTitle: () => null }));
  jest.doMock("../AccountSecurity", () => ({ AccountSecurity: () => null }));
  ({ UserSettings } = await import("./index"));
});

const user: IUser = {
  id: "user-1",
  householdId: "household-1",
  email: "alex@household.test",
  displayName: "Alex",
  role: "admin",
  createdAt: "2026-01-01T00:00:00.000Z",
  settings: {
    color: null,
    timezone: null,
    avatarUrl: null,
    hiddenCalendarIds: [],
  },
};

beforeEach(() => {
  updateSettings.mockReset().mockResolvedValue();
  useSignedInUser.mockReturnValue(user);
});

describe("UserSettings form model", () => {
  it("does not write when the normalized values have not changed", async () => {
    render(createElement(UserSettings));
    fireEvent.change(screen.getByLabelText("Personal time zone"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));

    expect(await screen.findByText("No changes to save.")).toBeTruthy();
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it("validates before submitting and saves only normalized changes", async () => {
    render(createElement(UserSettings));
    const timezone = screen.getByLabelText("Personal time zone");
    fireEvent.change(timezone, { target: { value: "not-a-zone" } });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    expect(updateSettings).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBeTruthy();

    fireEvent.change(timezone, { target: { value: " UTC " } });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    expect(await screen.findByText("Settings saved.")).toBeTruthy();
    expect(updateSettings).toHaveBeenCalledWith(user, { timezone: "UTC" });
    expect((timezone as HTMLInputElement).value).toBe("UTC");

    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    expect(await screen.findByText("No changes to save.")).toBeTruthy();
    expect(updateSettings).toHaveBeenCalledTimes(1);
  });

  it("keeps changes after a failed write so they can be retried", async () => {
    updateSettings.mockRejectedValueOnce(new Error("Offline"));
    render(createElement(UserSettings));
    fireEvent.change(screen.getByLabelText("Personal time zone"), {
      target: { value: "UTC" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    expect(
      await screen.findByText("Settings could not be saved. Please try again."),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Save settings" }));
    await waitFor(() => expect(updateSettings).toHaveBeenCalledTimes(2));
    expect(updateSettings).toHaveBeenLastCalledWith(user, { timezone: "UTC" });
  });

  it("preserves a dirty draft when the same user's settings refresh", () => {
    const { rerender } = render(createElement(UserSettings));
    const timezone = screen.getByLabelText(
      "Personal time zone",
    ) as HTMLInputElement;
    fireEvent.change(timezone, { target: { value: "UTC" } });
    useSignedInUser.mockReturnValue({
      ...user,
      settings: { ...user.settings, timezone: "Europe/London" },
    });
    rerender(createElement(UserSettings));
    expect(timezone.value).toBe("UTC");
  });
});
