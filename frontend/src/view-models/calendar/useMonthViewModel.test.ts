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
import { calendarEvents } from "../../contexts/calendar";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { useMonthViewModel } from "./useMonthViewModel";

type EventStore = NonNullable<ContextType<typeof calendarEvents.storeContext>>;

const zone = "America/New_York";

const calendars: ICalendar[] = [
  {
    id: "c1",
    householdId: "h1",
    ownerUserId: null,
    name: "Family",
    color: "#ef4444",
    source: "local",
    readOnly: false,
    createdAt: "",
    updatedAt: "",
  },
];

const fields = {
  calendarId: "c1",
  location: null,
  timezone: zone,
  rrule: null,
  attendeeUserIds: [],
  createdBy: null,
  createdAt: "",
  updatedAt: "",
};

function timed(
  id: string,
  startsAt: string,
  endsAt: string,
): CalendarEventOccurrence {
  return {
    ...fields,
    id,
    title: id,
    allDay: false,
    startsAt,
    endsAt,
    originalStart: startsAt,
  };
}

function allDay(
  id: string,
  startDate: string,
  endDate: string,
): CalendarEventOccurrence {
  return {
    ...fields,
    id,
    title: id,
    allDay: true,
    startDate,
    endDate,
    originalStart: startDate,
  };
}

function render(
  occurrences: CalendarEventOccurrence[],
  month = "2026-12",
  start = "2026-11-29",
) {
  const store = {
    promise: Promise.resolve(occurrences),
    refresh: jest.fn(),
    isRefreshing: false,
  } as unknown as EventStore;
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      calendarEvents.storeContext.Provider,
      { value: store },
      createElement(
        calendarEvents.valueContext.Provider,
        { value: { value: occurrences } },
        children,
      ),
    );
  return renderHook(
    (props: { month: string; start: string }) =>
      useMonthViewModel({
        timeZone: zone,
        days: 42,
        selectedDate: null,
        ...props,
        calendars,
        hiddenCalendarIds: [],
      }),
    { wrapper, initialProps: { month, start } },
  );
}

type MonthDay = ReturnType<typeof useMonthViewModel>["weeks"][number][number];

const dayOf = (weeks: MonthDay[][], date: string) =>
  weeks.flat().find((day) => day.date === date) as MonthDay;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useMonthViewModel", () => {
  it("shows six Sunday-first weeks, dimming days outside the month", () => {
    const { result } = render([]);
    const { weeks, weekdays } = result.current;
    expect(weeks).toHaveLength(6);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0][0]).toMatchObject({
      date: "2026-11-29",
      dayNumber: 29,
      inMonth: false,
    });
    expect(weeks[5][6]).toMatchObject({ date: "2027-01-09", inMonth: false });
    expect(dayOf(weeks, "2026-12-08")).toMatchObject({
      isToday: true,
      inMonth: true,
      label: "Tuesday, December 8",
    });
    expect(weekdays[0]).toEqual({ narrow: "S", long: "Sunday" });
    expect(weekdays[6]).toEqual({ narrow: "S", long: "Saturday" });
  });

  it("makes today the active cell in its month, otherwise the 1st", () => {
    expect(render([]).result.current.activeDate).toBe("2026-12-08");
    expect(render([], "2027-01", "2026-12-27").result.current.activeDate).toBe(
      "2027-01-01",
    );
  });

  it("shows three chips a day and counts the rest", () => {
    const events = ["a", "b", "c", "d", "e"].map((id, index) =>
      timed(id, `2026-12-10T1${index}:00:00Z`, `2026-12-10T1${index}:30:00Z`),
    );
    const day = dayOf(render(events).result.current.weeks, "2026-12-10");
    expect(day.chips.map((chip) => chip.title)).toEqual(["a", "b", "c"]);
    expect(day.moreCount).toBe(2);
  });

  it("marks a multi-day event as continuing across the new year", () => {
    const { weeks } = render([allDay("trip", "2026-12-30", "2027-01-03")])
      .result.current;
    const chipOn = (date: string) => dayOf(weeks, date).chips[0];
    expect(chipOn("2026-12-30")).toMatchObject({
      time: "",
      continuesBefore: false,
      continuesAfter: true,
      label: "trip, All day, Family",
    });
    expect(chipOn("2027-01-01")).toMatchObject({
      continuesBefore: true,
      continuesAfter: true,
    });
    expect(chipOn("2027-01-02")).toMatchObject({
      continuesBefore: true,
      continuesAfter: false,
    });
    expect(dayOf(weeks, "2027-01-03").chips).toEqual([]);
  });

  it("shows a start time only on the day a timed event starts", () => {
    const { weeks } = render([
      timed("party", "2026-12-11T03:00:00Z", "2026-12-11T07:00:00Z"),
    ]).result.current;
    const first = dayOf(weeks, "2026-12-10").chips[0];
    expect(first.time).toMatch(/^10:00\sPM$/);
    expect(first.label).toMatch(/^party, From 10:00\sPM, Family$/);
    expect(dayOf(weeks, "2026-12-11").chips[0].time).toBe("");
  });

  it("moves the active cell with arrow, Home and End keys", () => {
    const { cellAfterKey } = render([]).result.current;
    expect(cellAfterKey("ArrowRight")).toBe("2026-12-09");
    expect(cellAfterKey("ArrowLeft")).toBe("2026-12-07");
    expect(cellAfterKey("ArrowUp")).toBe("2026-12-01");
    expect(cellAfterKey("ArrowDown")).toBe("2026-12-15");
    expect(cellAfterKey("Home")).toBe("2026-12-06");
    expect(cellAfterKey("End")).toBe("2026-12-12");
    expect(cellAfterKey("Enter")).toBeNull();
  });

  it("keeps keyboard moves inside the grid", () => {
    const { result } = render([]);
    act(() => result.current.setActiveDate("2026-11-29"));
    expect(result.current.cellAfterKey("ArrowLeft")).toBe("2026-11-29");
    expect(result.current.cellAfterKey("ArrowUp")).toBe("2026-11-29");
    act(() => result.current.setActiveDate("2027-01-09"));
    expect(result.current.cellAfterKey("ArrowRight")).toBe("2027-01-09");
    expect(result.current.cellAfterKey("ArrowDown")).toBe("2027-01-09");
  });

  it("falls back to the default cell when the grid moves past the active one", () => {
    const { result, rerender } = render([]);
    act(() => result.current.setActiveDate("2026-12-20"));
    expect(result.current.activeDate).toBe("2026-12-20");
    rerender({ month: "2027-02", start: "2027-01-31" });
    expect(result.current.activeDate).toBe("2027-02-01");
  });
});
