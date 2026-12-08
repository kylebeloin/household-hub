import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import type {
  CalendarEventOccurrence,
  ICalendar,
  IHouseholdMember,
} from "../../models";
import { eventSummary } from "./eventSummary";

const zone = "America/New_York";

const calendars: ICalendar[] = [
  {
    id: "c1",
    householdId: "h1",
    ownerUserId: null,
    name: "Family",
    color: "#ef4444",
    source: "external",
    readOnly: true,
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
  id: "e1",
  calendarId: "c1",
  title: "Dinner",
  location: "Home",
  timezone: zone,
  rrule: null,
  attendeeUserIds: [],
  createdBy: null,
  createdAt: "",
  updatedAt: "",
};

function timed(startsAt: string, endsAt: string): CalendarEventOccurrence {
  return {
    ...fields,
    allDay: false,
    startsAt,
    endsAt,
    originalStart: startsAt,
  };
}

function allDay(startDate: string, endDate: string): CalendarEventOccurrence {
  return {
    ...fields,
    allDay: true,
    startDate,
    endDate,
    originalStart: startDate,
  };
}

const summarize = (occurrence: CalendarEventOccurrence, timeZone = zone) =>
  eventSummary({ occurrence, timeZone, calendars, members });

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("eventSummary", () => {
  it("words a timed event on one day", () => {
    const summary = summarize(
      timed("2026-12-08T23:00:00Z", "2026-12-09T00:30:00Z"),
    );
    expect(summary.when).toMatch(/^Tuesday, December 8, 6:00\sPM – 7:30\sPM$/);
    expect(summary).toMatchObject({
      title: "Dinner",
      isPast: false,
      calendarName: "Family",
      color: "#ef4444",
      readOnly: true,
      recurrence: null,
      location: "Home",
      zoneNote: null,
    });
  });

  it("names both days of a timed event over midnight", () => {
    const summary = summarize(
      timed("2026-12-09T03:00:00Z", "2026-12-09T07:00:00Z"),
    );
    expect(summary.when).toMatch(
      /^Tuesday, December 8, 10:00\sPM – Wednesday, December 9, 2:00\sAM$/,
    );
  });

  it("words one all-day day and a range of them", () => {
    expect(summarize(allDay("2026-12-08", "2026-12-09")).when).toBe(
      "Tuesday, December 8, all day",
    );
    expect(summarize(allDay("2026-12-31", "2027-01-02")).when).toBe(
      "Thursday, December 31 – Friday, January 1",
    );
  });

  it("is past once its last day is before today in the viewer's zone", () => {
    expect(summarize(allDay("2026-12-07", "2026-12-08")).isPast).toBe(true);
    expect(summarize(allDay("2026-12-07", "2026-12-09")).isPast).toBe(false);
    // Already the 9th in Tokyo, so the 8th is over there.
    expect(
      summarize(allDay("2026-12-08", "2026-12-09"), "Asia/Tokyo").isPast,
    ).toBe(true);
  });

  it("falls back for an unknown calendar", () => {
    expect(
      summarize({ ...allDay("2026-12-08", "2026-12-09"), calendarId: "c9" }),
    ).toMatchObject({
      calendarName: "Unknown calendar",
      color: "currentColor",
      readOnly: false,
    });
  });

  it("lists attendees, naming former members", () => {
    const summary = summarize({
      ...allDay("2026-12-08", "2026-12-09"),
      attendeeUserIds: ["u2", "gone"],
    });
    expect(summary.attendees.map((person) => person.id)).toEqual(["u2"]);
    expect(summary.attendeeNames).toBe("Sam, Former member");
  });

  it("describes the rule and the zone it was planned in", () => {
    const summary = summarize(
      {
        ...timed("2026-12-08T23:00:00Z", "2026-12-09T00:00:00Z"),
        rrule: "FREQ=WEEKLY;BYDAY=TU",
      },
      "Europe/London",
    );
    expect(summary.recurrence).toBe("Weekly on Tue");
    expect(summary.zoneNote).toBe(`Planned in ${zone}`);
  });
});
