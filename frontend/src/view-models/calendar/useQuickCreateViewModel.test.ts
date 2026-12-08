import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createElement, type ContextType, type ReactNode } from "react";
import { calendarEvents } from "../../contexts/calendar";
import type { CalendarEventInput, ICalendar } from "../../models";
import { useQuickCreateViewModel } from "./useQuickCreateViewModel";

type EventStore = NonNullable<ContextType<typeof calendarEvents.storeContext>>;

const zone = "America/New_York";

function calendar(
  id: string,
  extra: { readOnly?: boolean; visible?: boolean } = {},
): ICalendar & { visible?: boolean } {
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
    ...extra,
  };
}

function render(
  options: {
    date?: string;
    time?: string;
    calendars?: (ICalendar & { visible?: boolean })[];
  } = {},
) {
  const create = jest.fn<(input: CalendarEventInput) => Promise<void>>(
    async () => {},
  );
  const store = {
    promise: Promise.resolve([]),
    refresh: jest.fn(),
    isRefreshing: false,
    create,
  } as unknown as EventStore;
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      calendarEvents.storeContext.Provider,
      { value: store },
      children,
    );
  const { result } = renderHook(
    () =>
      useQuickCreateViewModel({
        date: options.date ?? "2026-12-08",
        time: options.time,
        timeZone: zone,
        calendars: options.calendars ?? [calendar("c1")],
      }),
    { wrapper },
  );
  return { result, create };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useQuickCreateViewModel", () => {
  it("picks the first shown calendar that can be written to", () => {
    const { result } = render({
      calendars: [
        calendar("external", { readOnly: true }),
        calendar("hidden", { visible: false }),
        calendar("shown"),
      ],
    });
    expect(result.current.initial).toEqual({ title: "", calendarId: "shown" });
    expect(result.current.writableCalendars.map((item) => item.id)).toEqual([
      "hidden",
      "shown",
    ]);
  });

  it("falls back to a hidden calendar, then to none", () => {
    expect(
      render({ calendars: [calendar("hidden", { visible: false })] }).result
        .current.initial.calendarId,
    ).toBe("hidden");
    expect(
      render({ calendars: [calendar("external", { readOnly: true })] }).result
        .current.initial.calendarId,
    ).toBe("");
  });

  it("words when the event is", () => {
    expect(render({ time: "14:30" }).result.current.when).toMatch(
      /^Tuesday, December 8, 2:30\sPM$/,
    );
    expect(render().result.current.when).toBe("Tuesday, December 8, all day");
  });

  it("creates a one-hour event at the tapped time", async () => {
    const { result, create } = render({ time: "14:00" });
    await expect(
      result.current.save({ title: " Swim ", calendarId: "c1" }),
    ).resolves.toBeUndefined();
    expect(create).toHaveBeenCalledWith({
      allDay: false,
      startsAt: "2026-12-08T19:00:00Z",
      endsAt: "2026-12-08T20:00:00Z",
      calendarId: "c1",
      title: "Swim",
      location: null,
      timezone: zone,
      rrule: null,
      attendeeUserIds: [],
    });
  });

  it("creates an all-day event on a tapped day", async () => {
    const { result, create } = render({ date: "2026-12-31" });
    await result.current.save({ title: "New Year's Eve", calendarId: "c1" });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        allDay: true,
        startDate: "2026-12-31",
        endDate: "2027-01-01",
      }),
    );
  });

  it("returns why a blank title cannot be saved", async () => {
    const { result, create } = render();
    await expect(
      result.current.save({ title: "  ", calendarId: "c1" }),
    ).resolves.toEqual({ error: "Enter a title." });
    expect(create).not.toHaveBeenCalled();
  });
});
