import { describe, expect, it } from "@jest/globals";
import type { CalendarEventOccurrence, ICalendar } from "../../models";
import { Temporal } from "../../utils/time";
import { groupByDay } from "./groupByDay";

const zone = "America/New_York";

function calendar(id: string): ICalendar {
  return {
    id,
    householdId: "h1",
    ownerUserId: null,
    name: `Calendar ${id}`,
    color: "#3b82f6",
    source: "local",
    readOnly: false,
    createdAt: "",
    updatedAt: "",
  };
}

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
  calendarId = "c1",
): CalendarEventOccurrence {
  return {
    ...fields,
    id,
    title: id,
    calendarId,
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

const options = {
  timeZone: zone,
  first: Temporal.PlainDate.from("2026-12-30"),
  last: Temporal.PlainDate.from("2027-01-02"),
  calendars: [calendar("c1"), calendar("c2")],
  hiddenCalendarIds: [],
};

const titles = (days: Map<string, { occurrence: { title: string } }[]>) =>
  Object.fromEntries(
    [...days].map(([day, entries]) => [
      day,
      entries.map((entry) => entry.occurrence.title),
    ]),
  );

describe("groupByDay", () => {
  it("lists an event under each day it covers, within the range", () => {
    const days = groupByDay(
      [allDay("trip", "2026-12-28", "2027-01-05")],
      options,
    );
    expect([...days.keys()]).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    const entry = days.get("2027-01-01")?.[0];
    expect(entry?.key).toBe("trip/2026-12-28/2027-01-01");
    expect(entry?.calendar.id).toBe("c1");
    expect(entry?.startsAtTime).toBe(false);
  });

  it("leaves out events outside the range", () => {
    const days = groupByDay(
      [
        allDay("before", "2026-12-28", "2026-12-30"),
        timed("after", "2027-01-03T15:00:00Z", "2027-01-03T16:00:00Z"),
      ],
      options,
    );
    expect(days.size).toBe(0);
  });

  it("leaves out hidden calendars and unknown calendars", () => {
    const days = groupByDay(
      [
        timed("hidden", "2026-12-30T15:00:00Z", "2026-12-30T16:00:00Z", "c2"),
        timed("unknown", "2026-12-30T15:00:00Z", "2026-12-30T16:00:00Z", "c9"),
        timed("shown", "2026-12-30T15:00:00Z", "2026-12-30T16:00:00Z"),
      ],
      { ...options, hiddenCalendarIds: ["c2"] },
    );
    expect(titles(days)).toEqual({ "2026-12-30": ["shown"] });
  });

  it("starts a timed event at its time only on its first day", () => {
    // 10 PM on New Year's Eve to 2 AM on New Year's Day, in New York.
    const days = groupByDay(
      [timed("party", "2027-01-01T03:00:00Z", "2027-01-01T07:00:00Z")],
      options,
    );
    expect(days.get("2026-12-31")?.[0].startsAtTime).toBe(true);
    expect(days.get("2027-01-01")?.[0].startsAtTime).toBe(false);
  });

  it("groups by the viewer's zone", () => {
    const occurrence = timed(
      "call",
      "2026-12-31T23:30:00Z",
      "2027-01-01T00:30:00Z",
    );
    expect([...groupByDay([occurrence], options).keys()]).toEqual([
      "2026-12-31",
    ]);
    expect([
      ...groupByDay([occurrence], {
        ...options,
        timeZone: "Asia/Tokyo",
      }).keys(),
    ]).toEqual(["2027-01-01"]);
  });

  it("lists all-day and continuing entries first, then the rest by start", () => {
    const days = groupByDay(
      [
        timed("lunch", "2026-12-31T17:00:00Z", "2026-12-31T18:00:00Z"),
        timed("breakfast", "2026-12-31T13:00:00Z", "2026-12-31T14:00:00Z"),
        timed("overnight", "2026-12-31T04:00:00Z", "2026-12-31T15:00:00Z"),
        allDay("holiday", "2026-12-31", "2027-01-01"),
      ],
      options,
    );
    expect(
      days.get("2026-12-31")?.map((entry) => entry.occurrence.title),
    ).toEqual(["overnight", "holiday", "breakfast", "lunch"]);
  });

  it("keeps overlapping events on the same day apart by key", () => {
    const days = groupByDay(
      [
        timed("a", "2026-12-30T15:00:00Z", "2026-12-30T17:00:00Z"),
        timed("b", "2026-12-30T16:00:00Z", "2026-12-30T18:00:00Z"),
      ],
      options,
    );
    const keys = days.get("2026-12-30")?.map((entry) => entry.key);
    expect(keys).toEqual([
      "a/2026-12-30T15:00:00Z/2026-12-30",
      "b/2026-12-30T16:00:00Z/2026-12-30",
    ]);
  });
});
