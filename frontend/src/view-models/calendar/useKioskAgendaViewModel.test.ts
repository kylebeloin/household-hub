import { describe, expect, it } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { calendarEvents } from "../../contexts/calendar";
import type {
  CalendarEventOccurrence,
  ICalendar,
  IHouseholdMember,
} from "../../models";
import { Temporal } from "../../utils/time";
import {
  KioskEventState,
  useKioskAgendaViewModel,
} from "./useKioskAgendaViewModel";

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

function member(id: string, displayName: string): IHouseholdMember {
  return {
    id,
    email: `${id}@household.test`,
    displayName,
    role: "member",
    settings: {
      color: null,
      avatarUrl: null,
      timezone: null,
      hiddenCalendarIds: [],
    },
  };
}

const members = [member("u1", "Alex"), member("u2", "Sam")];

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

/** A timed event between two New York wall-clock times. */
function timed(
  id: string,
  start: string,
  end: string,
  attendeeUserIds: string[] = [],
): CalendarEventOccurrence {
  const instant = (value: string) =>
    Temporal.PlainDateTime.from(value)
      .toZonedDateTime(zone)
      .toInstant()
      .toString();
  return {
    ...fields,
    id,
    title: id,
    attendeeUserIds,
    allDay: false,
    startsAt: instant(start),
    endsAt: instant(end),
    originalStart: instant(start),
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
  now = "2026-12-08T12:00",
  personId: string | null = null,
) {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      calendarEvents.valueContext.Provider,
      { value: { value: occurrences } },
      children,
    );
  return renderHook(
    () =>
      useKioskAgendaViewModel({
        timeZone: zone,
        now: Temporal.PlainDateTime.from(now).toZonedDateTime(zone),
        days: 3,
        calendars,
        hiddenCalendarIds: [],
        members,
        personId,
      }),
    { wrapper },
  ).result.current;
}

const titles = (items: { title: string }[]) => items.map((item) => item.title);

describe("useKioskAgendaViewModel", () => {
  it("splits today around the present moment", () => {
    const kiosk = render([
      allDay("holiday", "2026-12-08", "2026-12-09"),
      timed("breakfast", "2026-12-08T08:00", "2026-12-08T09:00"),
      timed("meeting", "2026-12-08T11:30", "2026-12-08T12:30"),
      timed("lunch", "2026-12-08T12:00", "2026-12-08T13:00"),
      timed("school", "2026-12-08T15:00", "2026-12-08T16:00"),
    ]);
    expect(kiosk.date).toBe("2026-12-08");
    expect(titles(kiosk.allDay)).toEqual(["holiday"]);
    expect(kiosk.allDay[0]).toMatchObject({
      state: KioskEventState.Later,
      start: "All day",
    });
    expect(titles(kiosk.focus)).toEqual(["meeting", "lunch"]);
    expect(kiosk.focus.every((item) => item.relative === "Now")).toBe(true);
    expect(
      kiosk.focus.every((item) => item.state === KioskEventState.Now),
    ).toBe(true);
    expect(titles(kiosk.later)).toEqual(["school"]);
    expect(titles(kiosk.earlier)).toEqual(["breakfast"]);
    expect(kiosk.earlier[0].state).toBe(KioskEventState.Over);
  });

  it("focuses every event starting next when nothing is on", () => {
    const kiosk = render([
      timed("a", "2026-12-08T14:05", "2026-12-08T15:00"),
      timed("b", "2026-12-08T14:05", "2026-12-08T14:30"),
      timed("c", "2026-12-08T16:00", "2026-12-08T17:00"),
    ]);
    expect(titles(kiosk.focus)).toEqual(["a", "b"]);
    expect(kiosk.focus[0].relative).toBe("in 2 h 5 min");
    expect(kiosk.focus[0].start).toMatch(/^2:05\sPM$/);
    expect(titles(kiosk.later)).toEqual(["c"]);
  });

  it.each([
    ["2026-12-08T12:01", "Starting now"],
    ["2026-12-08T12:25", "in 25 min"],
    ["2026-12-08T13:00", "in 1 h"],
    ["2026-12-08T14:59", "in 2 h 59 min"],
  ])("says how long until an event at %s", (start, relative) => {
    const kiosk = render([timed("next", start, "2026-12-08T23:00")]);
    expect(kiosk.focus[0].relative).toBe(relative);
  });

  it("has no focus when today is over", () => {
    const kiosk = render(
      [timed("dinner", "2026-12-08T18:00", "2026-12-08T19:00")],
      "2026-12-08T21:00",
    );
    expect(kiosk.focus).toEqual([]);
    expect(titles(kiosk.earlier)).toEqual(["dinner"]);
  });

  it("shows an event carried over from last night until it ends", () => {
    const kiosk = render([
      timed("party", "2026-12-07T22:00", "2026-12-08T01:00"),
    ]);
    expect(kiosk.earlier[0].start).toMatch(/^Until 1:00\sAM$/);
    expect(kiosk.allDay).toEqual([]);
  });

  it("lists the following days, carrying overnight events into them", () => {
    const kiosk = render([
      timed("party", "2026-12-08T22:00", "2026-12-09T02:00"),
      allDay("trip", "2026-12-10", "2026-12-12"),
    ]);
    expect(kiosk.upcoming.map((day) => [day.date, day.label])).toEqual([
      ["2026-12-09", "Tomorrow"],
      ["2026-12-10", "Thu, Dec 10"],
    ]);
    expect(kiosk.upcoming[0].items[0].start).toMatch(/^Until 2:00\sAM$/);
    expect(titles(kiosk.upcoming[1].items)).toEqual(["trip"]);
  });

  it("crosses into the new year", () => {
    const kiosk = render(
      [allDay("new-year", "2027-01-01", "2027-01-02")],
      "2026-12-31T20:00",
    );
    expect(kiosk.upcoming[0].date).toBe("2027-01-01");
    expect(titles(kiosk.upcoming[0].items)).toEqual(["new-year"]);
    expect(kiosk.upcoming[1].label).toBe("Sat, Jan 2");
  });

  it("shows one person's events and those for everyone", () => {
    const kiosk = render(
      [
        timed("alex", "2026-12-08T14:00", "2026-12-08T15:00", ["u1"]),
        timed("sam", "2026-12-08T14:00", "2026-12-08T15:00", ["u2"]),
        timed("everyone", "2026-12-08T16:00", "2026-12-08T17:00"),
      ],
      "2026-12-08T12:00",
      "u1",
    );
    expect(titles([...kiosk.focus, ...kiosk.later])).toEqual([
      "alex",
      "everyone",
    ]);
  });

  it("names attendees, including former members", () => {
    const kiosk = render([
      timed("swim", "2026-12-08T14:00", "2026-12-08T15:00", ["u2", "gone"]),
    ]);
    expect(kiosk.focus[0].attendees.map((person) => person.id)).toEqual(["u2"]);
    expect(kiosk.focus[0].attendeeNames).toBe("Sam, Former member");
  });
});
