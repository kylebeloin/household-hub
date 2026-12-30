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
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { useTimeGridViewModel } from "./useTimeGridViewModel";

type EventStore = NonNullable<ContextType<typeof calendarEvents.storeContext>>;

const zone = "America/New_York";
const minutesPerDay = 24 * 60;
const percent = (minutes: number) => (minutes / minutesPerDay) * 100;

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
  start: string,
  days = 1,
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
    () =>
      useTimeGridViewModel({
        timeZone: zone,
        start,
        days,
        calendars,
        hiddenCalendarIds: [],
      }),
    { wrapper },
  ).result.current;
}

afterEach(() => {
  jest.useRealTimers();
});

describe("useTimeGridViewModel", () => {
  beforeEach(() => {
    // Noon in New York.
    jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
  });

  it("lays out a week of days with hour labels and the current time", () => {
    const grid = render([], "2026-12-06", 7);
    expect(grid.days.map((day) => day.date)).toEqual([
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);
    expect(grid.days[2]).toMatchObject({
      isToday: true,
      weekday: "T",
      dayNumber: 8,
      label: "Tuesday, December 8",
    });
    expect(grid.hours).toHaveLength(24);
    expect(grid.hours[0].full).toMatch(/^12\sAM$/);
    expect(grid.hours[12].short).toMatch(/^12\sPM$/);
    expect(grid.hours[13].short).toBe("1");
    expect(grid.hours[13].full).toMatch(/^1\sPM$/);
    expect(grid.nowTop).toBe(50);
    expect(grid.hasAllDay).toBe(false);
  });

  it("has no current-time line when today is not shown", () => {
    expect(render([], "2026-12-13", 7).nowTop).toBeNull();
  });

  it("marks the full week without adding other days' events to Day", () => {
    const grid = render(
      [
        allDay("weekend", "2026-12-05", "2026-12-08"),
        timed("lesson", "2026-12-12T17:00:00Z", "2026-12-12T18:00:00Z"),
      ],
      "2026-12-08",
    );
    expect(
      grid.week?.filter((day) => day.dots.length).map((day) => day.date),
    ).toEqual(["2026-12-06", "2026-12-07", "2026-12-12"]);
    expect(grid.days).toHaveLength(1);
    expect(grid.days[0].blocks).toEqual([]);
    expect(grid.hasAllDay).toBe(false);
  });

  it("clips spanning all-day and overnight bars at both edges without duplicating them", () => {
    const grid = render(
      [
        allDay("trip", "2026-12-06", "2026-12-10"),
        timed("overnight", "2026-12-10T03:00:00Z", "2026-12-10T07:00:00Z"),
        allDay("break", "2026-12-10", "2026-12-15"),
      ],
      "2026-12-08",
      3,
    );
    expect(grid.days.map((day) => day.dots.length)).toEqual([1, 2, 2]);
    expect(grid.bands).toMatchObject([
      { title: "trip", column: 1, span: 2 },
      { title: "overnight", column: 2, span: 2 },
      { title: "break", column: 3, span: 1 },
    ]);
  });

  it("keeps close short events in separate tap targets", () => {
    const grid = render(
      [
        timed("first", "2026-12-08T14:00:00Z", "2026-12-08T14:10:00Z"),
        timed("second", "2026-12-08T14:45:00Z", "2026-12-08T15:00:00Z"),
      ],
      "2026-12-08",
    );
    expect(grid.days[0].blocks).toMatchObject([
      { left: 0, width: 50 },
      { left: 50, width: 50 },
    ]);
  });

  it("positions a block by its wall-clock times", () => {
    const [day] = render(
      [timed("swim", "2026-12-08T14:00:00Z", "2026-12-08T15:30:00Z")],
      "2026-12-08",
    ).days;
    expect(day.blocks).toHaveLength(1);
    const [block] = day.blocks;
    expect(block.top).toBeCloseTo(percent(9 * 60));
    expect(block.height).toBeCloseTo(percent(90));
    expect(block).toMatchObject({ left: 0, width: 100, title: "swim" });
    expect(block.startTime).toMatch(/^9:00\sAM$/);
    expect(block.label).toMatch(/^swim, 9:00\sAM – 10:30\sAM, Family$/);
  });

  it("puts overlapping blocks side by side", () => {
    const [day] = render(
      [
        timed("a", "2026-12-08T14:00:00Z", "2026-12-08T15:00:00Z"),
        timed("b", "2026-12-08T14:30:00Z", "2026-12-08T15:30:00Z"),
        timed("c", "2026-12-08T18:00:00Z", "2026-12-08T19:00:00Z"),
      ],
      "2026-12-08",
    ).days;
    expect(
      day.blocks.map(({ title, left, width }) => ({ title, left, width })),
    ).toEqual([
      { title: "a", left: 0, width: 50 },
      { title: "b", left: 50, width: 50 },
      { title: "c", left: 0, width: 100 },
    ]);
  });

  it("gives a short event a readable minimum height", () => {
    const [day] = render(
      [timed("call", "2026-12-08T14:00:00Z", "2026-12-08T14:05:00Z")],
      "2026-12-08",
    ).days;
    expect(day.blocks[0].height).toBeCloseTo(percent(48));
  });

  it("keeps a minimum-height block inside the day", () => {
    const [day] = render(
      [timed("late", "2026-12-09T04:55:00Z", "2026-12-09T04:58:00Z")],
      "2026-12-08",
    ).days;
    const [block] = day.blocks;
    expect(block.top + block.height).toBeCloseTo(100);
  });

  it("runs an event ending at midnight to the bottom of its day", () => {
    const grid = render(
      [timed("late", "2026-12-09T04:00:00Z", "2026-12-09T05:00:00Z")],
      "2026-12-08",
      2,
    );
    const [day, next] = grid.days;
    expect(day.blocks[0].top).toBeCloseTo(percent(23 * 60));
    expect(day.blocks[0].height).toBeCloseTo(percent(60));
    expect(next.blocks).toEqual([]);
    expect(grid.bands).toEqual([]);
  });

  it("puts all-day and overnight events in the all-day row", () => {
    const grid = render(
      [
        allDay("holiday", "2026-12-08", "2026-12-09"),
        timed("party", "2026-12-09T03:00:00Z", "2026-12-09T07:00:00Z"),
      ],
      "2026-12-08",
      2,
    );
    expect(grid.hasAllDay).toBe(true);
    const [day, next] = grid.days;
    expect(day.blocks).toEqual([]);
    expect(next.blocks).toEqual([]);
    expect(grid.bands.map((chip) => chip.title)).toEqual(["holiday", "party"]);
    expect(grid.bands[1].label).toMatch(/^party, From 10:00\sPM, Family, /);
  });
});

describe("useTimeGridViewModel on daylight saving days", () => {
  it("places blocks by wall clock on the day the clocks go forward", () => {
    jest.useFakeTimers({ now: new Date("2026-03-08T16:00:00Z") });
    // 01:00 EST to 04:00 EDT: two hours long, three on the wall clock.
    const grid = render(
      [timed("night", "2026-03-08T06:00:00Z", "2026-03-08T08:00:00Z")],
      "2026-03-08",
    );
    const [block] = grid.days[0].blocks;
    expect(block.top).toBeCloseTo(percent(60));
    expect(block.height).toBeCloseTo(percent(180));
    expect(grid.nowTop).toBe(50);
  });

  it("places blocks by wall clock on the day the clocks go back", () => {
    jest.useFakeTimers({ now: new Date("2026-11-01T17:00:00Z") });
    // 00:30 EDT to 01:30 EST: two hours long, one on the wall clock.
    const [day] = render(
      [timed("night", "2026-11-01T04:30:00Z", "2026-11-01T06:30:00Z")],
      "2026-11-01",
    ).days;
    expect(day.blocks[0].top).toBeCloseTo(percent(30));
    expect(day.blocks[0].height).toBeCloseTo(percent(60));
  });
});
