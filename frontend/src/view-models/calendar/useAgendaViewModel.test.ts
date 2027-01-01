import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { calendarEvents } from "../../contexts/calendar";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { useAgendaViewModel } from "./useAgendaViewModel";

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

const refresh = jest.fn();

function render(occurrences: CalendarEventOccurrence[], focus = "2026-12-30") {
  const store = {
    promise: Promise.resolve(occurrences),
    refresh,
    isRefreshing: true,
  } as unknown as Parameters<
    typeof calendarEvents.storeContext.Provider
  >[0]["value"];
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
      useAgendaViewModel({
        timeZone: zone,
        start: "2026-12-30",
        days: 3,
        focus,
        calendars,
        hiddenCalendarIds: [],
      }),
    { wrapper },
  ).result.current;
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-31T17:00:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useAgendaViewModel", () => {
  it("lists only days with events, in order, across the new year", () => {
    const agenda = render(
      [
        timed("brunch", "2027-01-01T16:00:00Z", "2027-01-01T17:00:00Z"),
        timed("party", "2027-01-01T03:00:00Z", "2027-01-01T07:00:00Z"),
      ],
      "2026-12-31",
    );
    expect(agenda.days.map((day) => day.date)).toEqual([
      "2026-12-31",
      "2027-01-01",
    ]);
    expect(agenda.days[0]).toMatchObject({
      label: "Today, Thursday",
      dateLabel: "31",
    });
    expect(agenda.days[1]).toMatchObject({ label: "Friday", dateLabel: "1" });
    expect(agenda.days[1].items.map((item) => item.title)).toEqual(["brunch"]);
  });

  it("shows both times and one date span for an overnight event", () => {
    const agenda = render(
      [timed("party", "2027-01-01T03:00:00Z", "2027-01-01T07:00:00Z")],
      "2026-12-31",
    );
    expect(agenda.days).toHaveLength(1);
    const item = agenda.days[0].items[0];
    expect(item.timeLabel).toMatch(/^10:00\sPM – 2:00\sAM$/);
    expect(item.dateSpan).toMatch(/^Dec 31, 2026\s–\sJan 1, 2027$/);
  });

  it("lists a continuing event only on the first visible day", () => {
    const agenda = render([
      {
        ...fields,
        id: "trip",
        title: "Trip",
        allDay: true,
        startDate: "2026-12-29",
        endDate: "2027-01-01",
        originalStart: "2026-12-29",
      },
    ]);
    expect(agenda.days.map((day) => day.date)).toEqual(["2026-12-30"]);
    expect(agenda.days[0].items[0].dateSpan).toMatch(/^Dec 29\s–\s31$/);
  });

  it("omits the default calendar name but keeps the location and rule", () => {
    const agenda = render([
      {
        ...timed("gym", "2026-12-30T12:00:00Z", "2026-12-30T13:00:00Z"),
        rrule: "FREQ=DAILY",
        location: "Club",
      },
    ]);
    expect(agenda.days[0].items[0]).toMatchObject({
      key: "gym/2026-12-30T12:00:00Z/2026-12-30",
      title: "gym",
      location: "Club",
      calendarName: null,
      color: "#ef4444",
      recurrence: "Daily",
    });
  });

  it("lists the focus day even when it has no events", () => {
    const agenda = render(
      [timed("brunch", "2027-01-01T16:00:00Z", "2027-01-01T17:00:00Z")],
      "2026-12-31",
    );
    expect(agenda.days.map((day) => [day.date, day.items.length])).toEqual([
      ["2026-12-31", 0],
      ["2027-01-01", 1],
    ]);
  });

  it("passes the store's refresh state through", () => {
    const agenda = render([]);
    expect(agenda.isRefreshing).toBe(true);
    agenda.refresh();
    expect(refresh).toHaveBeenCalled();
  });
});
