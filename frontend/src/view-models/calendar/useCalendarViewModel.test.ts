import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { act, renderHook } from "@testing-library/react";
import { createElement, type ContextType, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { calendars as calendarResource } from "../../contexts/calendar";
import { CurrentHouseholdContext } from "../../contexts/household";
import { SignedInUserContext } from "../../contexts/user";
import { UserContext } from "../../contexts/user/UserContext";
import type { ICalendar, IUser, IUserSettingsInput } from "../../models";
import { StaleContextError } from "../../services/errors";
import { CalendarView } from "./calendarLayout";
import { useCalendarNavigationViewModel } from "./useCalendarNavigationViewModel";
import { useCalendarViewModel } from "./useCalendarViewModel";

type CalendarStore = NonNullable<
  ContextType<typeof calendarResource.storeContext>
>;
type UserStore = NonNullable<ContextType<typeof UserContext>>;

const household = {
  id: "h1",
  name: "Home",
  timezone: "America/New_York",
  ownerUserId: "u1",
  members: [],
};

function calendar(id: string): ICalendar {
  return {
    id,
    householdId: "h1",
    ownerUserId: null,
    name: id,
    color: "#ef4444",
    source: "local",
    readOnly: false,
    createdAt: "",
    updatedAt: "",
  };
}

const calendars = [calendar("c1"), calendar("c2"), calendar("c3")];

function userWith(timezone: string | null): IUser {
  return {
    id: "u1",
    householdId: "h1",
    email: "alex@household.test",
    displayName: "Alex",
    role: "admin",
    createdAt: "",
    settings: {
      color: null,
      avatarUrl: null,
      timezone,
      hiddenCalendarIds: ["c2"],
    },
  };
}

let compact = false;

function render(url = "/", user = userWith(null)) {
  const updateSettings = jest.fn<
    (user: IUser, input: IUserSettingsInput) => Promise<void>
  >(async () => {});
  const userStore = {
    promise: Promise.resolve(user),
    refresh: jest.fn(),
    isRefreshing: false,
    updateSettings,
  } as unknown as UserStore;
  const calendarStore = {
    promise: Promise.resolve(calendars),
    refresh: jest.fn(),
    isRefreshing: false,
  } as unknown as CalendarStore;
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      MemoryRouter,
      { initialEntries: [url] },
      createElement(
        UserContext.Provider,
        { value: userStore },
        createElement(
          SignedInUserContext.Provider,
          { value: user },
          createElement(
            CurrentHouseholdContext.Provider,
            { value: household },
            createElement(
              calendarResource.storeContext.Provider,
              { value: calendarStore },
              createElement(
                calendarResource.valueContext.Provider,
                { value: { value: calendars } },
                children,
              ),
            ),
          ),
        ),
      ),
    );
  const { result } = renderHook(
    () => ({ vm: useCalendarViewModel(), location: useLocation() }),
    { wrapper },
  );
  return { result, updateSettings, user };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
  compact = false;
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: compact,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
});

afterEach(() => {
  jest.useRealTimers();
  Reflect.deleteProperty(window, "matchMedia");
});

describe("useCalendarViewModel", () => {
  it("shows today's timeline in the household's zone by default", () => {
    const { vm } = render().result.current;
    expect(vm).toMatchObject({
      timeZone: "America/New_York",
      view: CalendarView.Day,
      list: false,
      start: "2026-12-08",
      days: 1,
      month: null,
      isToday: true,
      yearLabel: null,
      stepLabel: "day",
      compact: false,
    });
  });

  it("reads today in the user's own zone", () => {
    // Already 9 December in Tokyo.
    const { vm } = render("/", userWith("Asia/Tokyo")).result.current;
    expect(vm.timeZone).toBe("Asia/Tokyo");
    expect(vm.start).toBe("2026-12-09");
  });

  it("requests only the day Day shows", () => {
    const url = "/?view=day&date=2026-12-08";
    const { vm } = render(url).result.current;
    expect(vm.days).toBe(1);
    expect(vm.range).toEqual({
      from: "2026-12-07T05:00:00Z",
      to: "2026-12-10T05:00:00Z",
    });
  });

  it("lists the current view's range and keeps the list across views", () => {
    const { result } = render("/?view=week&date=2027-01-15");
    act(() => result.current.vm.toggleList());
    expect(result.current.location.search).toBe(
      "?view=week&date=2027-01-15&display=list",
    );
    expect(result.current.vm).toMatchObject({
      list: true,
      start: "2027-01-10",
      days: 7,
    });
    act(() => result.current.vm.transitionView(CalendarView.Month));
    expect(result.current.vm).toMatchObject({
      list: true,
      start: "2027-01-01",
      days: 31,
      month: null,
      selectedMonthDate: null,
    });
    act(() => result.current.vm.toggleList());
    expect(result.current.location.search).toBe("?view=month&date=2027-01-15");
    expect(result.current.vm.month).toBe("2027-01");
  });

  it("opens old agenda links as the day's list", () => {
    const { vm } = render("/?view=agenda&date=2027-01-15").result.current;
    expect(vm).toMatchObject({ view: CalendarView.Day, list: true, days: 1 });
  });

  it("reads the view and date from the address", () => {
    const { vm } = render("/?view=month&date=2027-01-15").result.current;
    expect(vm).toMatchObject({
      view: CalendarView.Month,
      start: "2026-12-27",
      days: 42,
      month: "2027-01",
      yearLabel: "2027",
      rangeLabel: "January 2027",
      isToday: false,
    });
  });

  it("ignores an invalid date", () => {
    expect(render("/?view=day&date=2026-02-30").result.current.vm.start).toBe(
      "2026-12-08",
    );
  });

  it("steps between months and back to today", () => {
    const { result } = render("/?view=month&date=2027-01-15");
    act(() => result.current.vm.next());
    expect(result.current.location.search).toBe("?view=month&date=2027-02-01");
    expect(result.current.vm.month).toBe("2027-02");
    act(() => result.current.vm.previous());
    act(() => result.current.vm.previous());
    expect(result.current.vm.month).toBe("2026-12");
    expect(result.current.location.search).toBe("?view=month&date=2026-12-01");
    act(() => result.current.vm.goToToday());
    expect(result.current.location.search).toBe("?view=month");
  });

  it("switches views at the same date and drops defaults from the address", () => {
    const { result } = render("/?date=2027-01-15");
    act(() => result.current.vm.transitionView(CalendarView.Week));
    expect(result.current.location.search).toBe("?view=week&date=2027-01-15");
    expect(result.current.vm.start).toBe("2027-01-10");
    act(() => result.current.vm.showDay("2026-12-08"));
    expect(result.current.location.search).toBe("");
  });

  it("closes the editor when the range changes", () => {
    const { result } = render();
    act(() => result.current.vm.openCreate());
    expect(result.current.vm.editor.mode).toBe("create");
    act(() => result.current.vm.next());
    expect(result.current.vm.editor).toEqual({ mode: "closed" });
  });

  it("creates on today when shown, otherwise on the range's first day", () => {
    const { result } = render("/?view=month&date=2027-01-15");
    act(() => result.current.vm.openCreate());
    expect(result.current.vm.editor).toEqual({
      mode: "create",
      date: "2027-01-01",
    });
    act(() => result.current.vm.goToToday());
    act(() => result.current.vm.openCreate());
    expect(result.current.vm.editor).toEqual({
      mode: "create",
      date: "2026-12-08",
    });
  });

  it("keeps the selected phone date in Month without changing the query range", () => {
    compact = true;
    const { result } = render("/?view=month");
    const range = result.current.vm.range;
    act(() => result.current.vm.showMonth("2026-12-10"));
    expect(result.current.location.search).toBe("?view=month&date=2026-12-10");
    expect(result.current.vm).toMatchObject({
      range,
      days: 35,
      isToday: false,
      selectedMonthDate: "2026-12-10",
    });
    act(() => result.current.vm.openCreate());
    expect(result.current.vm.editor).toEqual({
      mode: "create",
      date: "2026-12-10",
    });
    act(() => result.current.vm.goToToday());
    expect(result.current.vm.isToday).toBe(true);
    expect(result.current.vm.selectedMonthDate).toBe("2026-12-08");
  });

  it("shows fewer days a week on phones", () => {
    compact = true;
    const { vm } = render("/?view=week").result.current;
    expect(vm.compact).toBe(true);
    expect(vm.start).toBe("2026-12-08");
    expect(vm.days).toBe(3);
  });

  it("tracks unsaved calendar visibility", () => {
    const { result } = render();
    const visible = () =>
      result.current.vm.calendars.map((item) => [item.id, item.visible]);
    expect(visible()).toEqual([
      ["c1", true],
      ["c2", false],
      ["c3", true],
    ]);
    expect(result.current.vm.isFilterChanged).toBe(false);
    act(() => result.current.vm.toggleCalendar("c1"));
    act(() => result.current.vm.toggleCalendar("c2"));
    expect(result.current.vm.hiddenCalendarIds).toEqual(["c1"]);
    expect(result.current.vm.isFilterChanged).toBe(true);
    act(() => result.current.vm.resetFilter());
    expect(result.current.vm.hiddenCalendarIds).toEqual(["c2"]);
    expect(result.current.vm.isFilterChanged).toBe(false);
  });

  it("is unchanged after toggling a calendar twice", () => {
    const { result } = render();
    act(() => result.current.vm.toggleCalendar("c3"));
    act(() => result.current.vm.toggleCalendar("c3"));
    expect(result.current.vm.isFilterChanged).toBe(false);
  });

  it("saves the shown calendars to the user's settings", async () => {
    const { result, updateSettings, user } = render();
    act(() => result.current.vm.toggleCalendar("c3"));
    let message: string | null = "unset";
    await act(async () => {
      message = await result.current.vm.saveFilter();
    });
    expect(message).toBeNull();
    expect(updateSettings).toHaveBeenCalledWith(user, {
      hiddenCalendarIds: ["c2", "c3"],
    });
    // The draft is dropped; the saved settings (unchanged in this test) apply.
    expect(result.current.vm.hiddenCalendarIds).toEqual(["c2"]);
  });

  it("explains a failed save and keeps the draft", async () => {
    const { result, updateSettings } = render();
    updateSettings.mockRejectedValueOnce(new Error("offline"));
    act(() => result.current.vm.toggleCalendar("c3"));
    let message: string | null = null;
    await act(async () => {
      message = await result.current.vm.saveFilter();
    });
    expect(message).toBe(
      "We couldn't save which calendars are shown. Please try again.",
    );
    expect(result.current.vm.isFilterChanged).toBe(true);
  });

  it("lets a save run again after the account changed", async () => {
    const { result, updateSettings } = render();
    updateSettings.mockRejectedValueOnce(new StaleContextError("stale"));
    let message: string | null = null;
    await act(async () => {
      message = await result.current.vm.saveFilter();
    });
    expect(message).toBe("Your account changed, so this was not saved.");
    await act(async () => {
      message = await result.current.vm.saveFilter();
    });
    expect(message).toBeNull();
    expect(updateSettings).toHaveBeenCalledTimes(2);
  });

  it("toggles the manager and filter panels", () => {
    const { result } = render();
    act(() => result.current.vm.toggleManaging());
    act(() => result.current.vm.toggleFiltering());
    expect(result.current.vm.isManaging).toBe(true);
    expect(result.current.vm.isFiltering).toBe(true);
    act(() => result.current.vm.toggleManaging());
    expect(result.current.vm.isManaging).toBe(false);
  });
});

describe("useCalendarNavigationViewModel", () => {
  it("navigates with household context before calendars have loaded", () => {
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        MemoryRouter,
        null,
        createElement(
          SignedInUserContext.Provider,
          { value: userWith(null) },
          createElement(
            CurrentHouseholdContext.Provider,
            { value: household },
            children,
          ),
        ),
      );
    const { result } = renderHook(() => useCalendarNavigationViewModel(), {
      wrapper,
    });

    expect(result.current.start).toBe("2026-12-08");
    act(() => result.current.next());
    expect(result.current.start).toBe("2026-12-09");
  });
});
