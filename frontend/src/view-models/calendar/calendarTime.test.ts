import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import type { CalendarEventOccurrence } from "../../models";
import { Temporal } from "../../utils/time";
import {
  formatDateRange,
  formatShortDate,
  needsYear,
  parseDate,
  queryRange,
  spanOf,
  timeLabel,
  viewerTimeZone,
} from "./calendarTime";

const zone = "America/New_York";
const date = (value: string) => Temporal.PlainDate.from(value);

const fields = {
  id: "e1",
  calendarId: "c1",
  title: "Event",
  location: null,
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

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("viewerTimeZone", () => {
  it("prefers the user's zone, then the household's", () => {
    expect(viewerTimeZone("Europe/Paris", zone)).toBe("Europe/Paris");
    expect(viewerTimeZone(null, zone)).toBe(zone);
    expect(viewerTimeZone("", zone)).toBe(zone);
  });

  it("falls back to the browser's zone", () => {
    expect(viewerTimeZone(undefined, undefined)).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
  });
});

describe("parseDate", () => {
  it("parses a calendar date", () => {
    expect(parseDate("2028-02-29")?.toString()).toBe("2028-02-29");
  });

  it.each([null, "", "2026-2-1", "2026-02-29", "2026-13-01", "2026-12-08T10"])(
    "rejects %p",
    (value) => {
      expect(parseDate(value)).toBeNull();
    },
  );
});

describe("queryRange", () => {
  it("pads the range a day each side at the zone's midnights", () => {
    expect(queryRange(date("2026-12-01"), 42, zone)).toEqual({
      from: "2026-11-30T05:00:00Z",
      to: "2027-01-13T05:00:00Z",
    });
  });

  it("uses each end's own offset across a daylight saving change", () => {
    expect(queryRange(date("2026-03-07"), 2, zone)).toEqual({
      from: "2026-03-06T05:00:00Z",
      to: "2026-03-10T04:00:00Z",
    });
  });
});

describe("spanOf", () => {
  it("makes an all-day event's exclusive end inclusive", () => {
    const span = spanOf(allDay("2026-12-30", "2027-01-02"), zone);
    expect(span.first.toString()).toBe("2026-12-30");
    expect(span.last.toString()).toBe("2027-01-01");
    expect(span.start).toBeNull();
    expect(span.end).toBeNull();
  });

  it("reads all-day dates the same in any zone", () => {
    const span = spanOf(allDay("2026-12-08", "2026-12-09"), "Asia/Tokyo");
    expect(span.first.toString()).toBe("2026-12-08");
    expect(span.last.toString()).toBe("2026-12-08");
  });

  it("reads a timed event in the viewer's zone", () => {
    const occurrence = timed("2026-12-08T23:30:00Z", "2026-12-09T01:00:00Z");
    expect(spanOf(occurrence, zone).first.toString()).toBe("2026-12-08");
    const tokyo = spanOf(occurrence, "Asia/Tokyo");
    expect(tokyo.first.toString()).toBe("2026-12-09");
    expect(tokyo.start?.hour).toBe(8);
  });

  it("does not let an event ending at midnight reach the next day", () => {
    const span = spanOf(
      timed("2026-12-31T22:00:00Z", "2027-01-01T05:00:00Z"),
      zone,
    );
    expect(span.first.toString()).toBe("2026-12-31");
    expect(span.last.toString()).toBe("2026-12-31");
  });

  it("keeps a zero-length event at midnight on its own day", () => {
    const span = spanOf(
      timed("2026-12-09T05:00:00Z", "2026-12-09T05:00:00Z"),
      zone,
    );
    expect(span.first.toString()).toBe("2026-12-09");
    expect(span.last.toString()).toBe("2026-12-09");
  });

  it("spans the night daylight saving time starts", () => {
    // 22:00 EST on 7 March to 09:00 EDT on 8 March.
    const span = spanOf(
      timed("2026-03-08T03:00:00Z", "2026-03-08T13:00:00Z"),
      zone,
    );
    expect(span.first.toString()).toBe("2026-03-07");
    expect(span.last.toString()).toBe("2026-03-08");
    expect(span.start?.offset).toBe("-05:00");
    expect(span.end?.offset).toBe("-04:00");
    expect(span.end?.hour).toBe(9);
  });
});

describe("needsYear", () => {
  it("needs the year only when a date is outside this year", () => {
    expect(needsYear(date("2026-01-01"), date("2026-12-31"))).toBe(false);
    expect(needsYear(date("2026-12-31"), date("2027-01-01"))).toBe(true);
    expect(needsYear()).toBe(false);
  });
});

describe("formatShortDate", () => {
  it("adds the year only outside this year", () => {
    expect(formatShortDate(date("2026-12-08"))).toBe("Dec 8");
    expect(formatShortDate(date("2027-01-05"))).toBe("Jan 5, 2027");
  });
});

describe("formatDateRange", () => {
  it("shares the month within one month", () => {
    expect(formatDateRange(date("2026-12-06"), date("2026-12-12"))).toMatch(
      /^Dec 6\s–\s12$/,
    );
  });

  it("names both months and the year across a year boundary", () => {
    expect(formatDateRange(date("2026-12-27"), date("2027-01-02"))).toMatch(
      /^Dec 27, 2026\s–\sJan 2, 2027$/,
    );
  });
});

describe("timeLabel", () => {
  it("calls an all-day event all day", () => {
    const span = spanOf(allDay("2026-12-08", "2026-12-10"), zone);
    expect(timeLabel(span, date("2026-12-09"))).toBe("All day");
  });

  it("shows both times on a single day", () => {
    const span = spanOf(
      timed("2026-12-08T14:00:00Z", "2026-12-08T15:30:00Z"),
      zone,
    );
    expect(timeLabel(span, date("2026-12-08"))).toMatch(
      /^9:00\sAM – 10:30\sAM$/,
    );
  });

  it("labels the first, middle and last days of a multi-day event", () => {
    const span = spanOf(
      timed("2026-12-08T23:00:00Z", "2026-12-10T15:00:00Z"),
      zone,
    );
    expect(timeLabel(span, date("2026-12-08"))).toMatch(/^From 6:00\sPM$/);
    expect(timeLabel(span, date("2026-12-09"))).toBe("All day");
    expect(timeLabel(span, date("2026-12-10"))).toMatch(/^Until 10:00\sAM$/);
  });
});
