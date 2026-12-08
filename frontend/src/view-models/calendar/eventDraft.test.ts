import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import type { CalendarEvent, CalendarEventOccurrence } from "../../models";
import {
  draftInput,
  draftOccurrenceInput,
  draftTimes,
  newEventDraft,
  occurrenceDraft,
  shiftToSeries,
  type IEventDraft,
} from "./eventDraft";
import { RepeatEnd, RepeatOption } from "./recurrence";

const zone = "America/New_York";

const fields = {
  id: "e1",
  calendarId: "c1",
  title: "Swim",
  location: "Pool",
  timezone: zone,
  rrule: null,
  attendeeUserIds: ["u1"],
  createdBy: null,
  createdAt: "",
  updatedAt: "",
};

function timedDraft(overrides: Partial<IEventDraft> = {}): IEventDraft {
  return { ...newEventDraft("2026-12-08", "c1"), title: "Swim", ...overrides };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("newEventDraft", () => {
  it("starts a blank hour at 9 AM by default", () => {
    expect(newEventDraft("2026-12-08", "c1")).toMatchObject({
      title: "",
      calendarId: "c1",
      allDay: false,
      startDate: "2026-12-08",
      startTime: "09:00",
      endDate: "2026-12-08",
      endTime: "10:00",
      repeat: RepeatOption.None,
      weekdays: ["TU"],
      attendeeUserIds: [],
    });
  });

  it("ends a late start on the next day, across the new year", () => {
    expect(newEventDraft("2026-12-31", "c1", "23:30")).toMatchObject({
      startDate: "2026-12-31",
      startTime: "23:30",
      endDate: "2027-01-01",
      endTime: "00:30",
    });
  });
});

describe("occurrenceDraft", () => {
  it("shows an all-day event's end date inclusively", () => {
    const occurrence: CalendarEventOccurrence = {
      ...fields,
      location: null,
      rrule: "FREQ=YEARLY",
      allDay: true,
      startDate: "2026-12-31",
      endDate: "2027-01-02",
      originalStart: "2026-12-31",
    };
    expect(occurrenceDraft(occurrence)).toMatchObject({
      allDay: true,
      startDate: "2026-12-31",
      endDate: "2027-01-01",
      location: "",
      repeat: RepeatOption.Yearly,
      attendeeUserIds: ["u1"],
    });
  });

  it("reads a timed event in its own zone", () => {
    const occurrence: CalendarEventOccurrence = {
      ...fields,
      timezone: "Europe/London",
      rrule: "FREQ=DAILY;COUNT=3",
      allDay: false,
      startsAt: "2026-12-08T23:30:00Z",
      endsAt: "2026-12-09T00:15:00Z",
      originalStart: "2026-12-08T23:30:00Z",
    };
    expect(occurrenceDraft(occurrence)).toMatchObject({
      allDay: false,
      startDate: "2026-12-08",
      startTime: "23:30",
      endDate: "2026-12-09",
      endTime: "00:15",
      location: "Pool",
      repeat: RepeatOption.Daily,
      ends: RepeatEnd.AfterCount,
      count: "3",
    });
  });
});

describe("draftTimes", () => {
  it("makes an all-day end date exclusive", () => {
    expect(
      draftTimes(
        timedDraft({
          allDay: true,
          startDate: "2026-12-31",
          endDate: "2026-12-31",
        }),
        zone,
      ),
    ).toEqual([
      { allDay: true, startDate: "2026-12-31", endDate: "2027-01-01" },
      null,
    ]);
  });

  it("rejects missing or reversed all-day dates", () => {
    expect(draftTimes(timedDraft({ allDay: true, endDate: "" }), zone)).toEqual(
      [null, "Enter a start and end date."],
    );
    expect(
      draftTimes(timedDraft({ allDay: true, startDate: "2026-12-09" }), zone),
    ).toEqual([null, "The end date must be on or after the start date."]);
  });

  it("converts wall-clock times in the zone to instants", () => {
    expect(draftTimes(timedDraft(), zone)).toEqual([
      {
        allDay: false,
        startsAt: "2026-12-08T14:00:00Z",
        endsAt: "2026-12-08T15:00:00Z",
      },
      null,
    ]);
    expect(draftTimes(timedDraft(), "Asia/Tokyo")[0]).toMatchObject({
      startsAt: "2026-12-08T00:00:00Z",
    });
  });

  it("rejects an unreadable time", () => {
    expect(draftTimes(timedDraft({ endTime: "25:00" }), zone)).toEqual([
      null,
      "Enter a start and end date and time.",
    ]);
  });

  it("rejects an end at or before the start", () => {
    const error = "The end must be after the start.";
    expect(draftTimes(timedDraft({ endTime: "09:00" }), zone)).toEqual([
      null,
      error,
    ]);
    expect(draftTimes(timedDraft({ endDate: "2026-12-07" }), zone)).toEqual([
      null,
      error,
    ]);
  });

  it("moves a time skipped when daylight time starts forward an hour", () => {
    expect(
      draftTimes(
        timedDraft({
          startDate: "2026-03-08",
          startTime: "01:30",
          endDate: "2026-03-08",
          endTime: "02:30",
        }),
        zone,
      ),
    ).toEqual([
      {
        allDay: false,
        startsAt: "2026-03-08T06:30:00Z",
        endsAt: "2026-03-08T07:30:00Z",
      },
      null,
    ]);
  });

  it("rejects a skipped hour that ends where it starts", () => {
    // 02:30 does not exist and becomes 03:30, the same instant as the end.
    expect(
      draftTimes(
        timedDraft({
          startDate: "2026-03-08",
          startTime: "02:30",
          endDate: "2026-03-08",
          endTime: "03:30",
        }),
        zone,
      ),
    ).toEqual([null, "The end must be after the start."]);
  });

  it("reads a repeated hour when standard time returns as the first one", () => {
    expect(
      draftTimes(
        timedDraft({
          startDate: "2026-11-01",
          startTime: "01:30",
          endDate: "2026-11-01",
          endTime: "02:00",
        }),
        zone,
      ),
    ).toEqual([
      {
        allDay: false,
        startsAt: "2026-11-01T05:30:00Z",
        endsAt: "2026-11-01T07:00:00Z",
      },
      null,
    ]);
  });
});

describe("draftInput", () => {
  it("builds the trimmed input with its zone and rule", () => {
    expect(
      draftInput(
        timedDraft({
          title: "  Swim  ",
          location: "   ",
          repeat: RepeatOption.Weekly,
        }),
        zone,
      ),
    ).toEqual([
      {
        allDay: false,
        startsAt: "2026-12-08T14:00:00Z",
        endsAt: "2026-12-08T15:00:00Z",
        calendarId: "c1",
        title: "Swim",
        location: null,
        timezone: zone,
        rrule: "FREQ=WEEKLY;BYDAY=TU",
        attendeeUserIds: [],
      },
      null,
    ]);
  });

  it("checks the title, then the times, then the rule", () => {
    expect(draftInput(timedDraft({ title: " " }), zone)).toEqual([
      null,
      "Enter a title.",
    ]);
    expect(
      draftInput(
        timedDraft({
          endTime: "08:00",
          repeat: RepeatOption.Daily,
          interval: "0",
        }),
        zone,
      ),
    ).toEqual([null, "The end must be after the start."]);
    expect(
      draftInput(
        timedDraft({ repeat: RepeatOption.Daily, interval: "0" }),
        zone,
      ),
    ).toEqual([null, "Repeat every must be a whole number from 1."]);
  });

  it("ends a timed rule at the last second of its end date in the zone", () => {
    const [input] = draftInput(
      timedDraft({
        repeat: RepeatOption.Daily,
        ends: RepeatEnd.OnDate,
        until: "2026-12-31",
      }),
      zone,
    );
    expect(input?.rrule).toBe("FREQ=DAILY;UNTIL=20270101T045959Z");
  });
});

describe("draftOccurrenceInput", () => {
  it("builds only the fields one occurrence can change", () => {
    expect(
      draftOccurrenceInput(
        timedDraft({ location: " Gym ", repeat: RepeatOption.Daily }),
        zone,
      ),
    ).toEqual([
      {
        allDay: false,
        startsAt: "2026-12-08T14:00:00Z",
        endsAt: "2026-12-08T15:00:00Z",
        title: "Swim",
        location: "Gym",
      },
      null,
    ]);
  });

  it("rejects a blank title or bad times", () => {
    expect(draftOccurrenceInput(timedDraft({ title: "" }), zone)).toEqual([
      null,
      "Enter a title.",
    ]);
    expect(
      draftOccurrenceInput(timedDraft({ startDate: "nope" }), zone)[1],
    ).toBe("Enter a start and end date and time.");
  });
});

describe("shiftToSeries", () => {
  const timedSeries: CalendarEvent = {
    ...fields,
    rrule: "FREQ=WEEKLY;BYDAY=TU",
    allDay: false,
    startsAt: "2026-12-01T14:00:00Z",
    endsAt: "2026-12-01T15:00:00Z",
  };
  const timedOccurrence: CalendarEventOccurrence = {
    ...timedSeries,
    startsAt: "2026-12-08T14:00:00Z",
    endsAt: "2026-12-08T15:00:00Z",
    originalStart: "2026-12-08T14:00:00Z",
  };

  it("moves the series start by as many days as the occurrence moved", () => {
    const shifted = shiftToSeries(
      timedDraft({
        startDate: "2026-12-10",
        startTime: "18:00",
        endDate: "2026-12-11",
        endTime: "01:00",
      }),
      timedOccurrence,
      timedSeries,
    );
    expect(shifted).toMatchObject({
      startDate: "2026-12-03",
      startTime: "18:00",
      endDate: "2026-12-04",
      endTime: "01:00",
    });
  });

  it("reads the original start in the series' zone", () => {
    // 10 PM on 7 December in New York, 03:00 on the 8th in UTC.
    const series: CalendarEvent = {
      ...timedSeries,
      startsAt: "2026-12-01T03:00:00Z",
      endsAt: "2026-12-01T04:00:00Z",
    };
    const occurrence: CalendarEventOccurrence = {
      ...series,
      startsAt: "2026-12-08T03:00:00Z",
      endsAt: "2026-12-08T04:00:00Z",
      originalStart: "2026-12-08T03:00:00Z",
    };
    const shifted = shiftToSeries(
      timedDraft({ startDate: "2026-12-07", endDate: "2026-12-07" }),
      occurrence,
      series,
    );
    expect(shifted.startDate).toBe("2026-11-30");
  });

  it("shifts an all-day series across a month boundary", () => {
    const series: CalendarEvent = {
      ...fields,
      rrule: "FREQ=MONTHLY",
      allDay: true,
      startDate: "2026-11-30",
      endDate: "2026-12-01",
    };
    const occurrence: CalendarEventOccurrence = {
      ...series,
      startDate: "2026-12-30",
      endDate: "2026-12-31",
      originalStart: "2026-12-30",
    };
    const shifted = shiftToSeries(
      timedDraft({
        allDay: true,
        startDate: "2027-01-01",
        endDate: "2027-01-02",
      }),
      occurrence,
      series,
    );
    expect(shifted).toMatchObject({
      startDate: "2026-12-02",
      endDate: "2026-12-03",
    });
  });

  it("leaves a draft with an unreadable date as it is", () => {
    const draft = timedDraft({ startDate: "" });
    expect(shiftToSeries(draft, timedOccurrence, timedSeries)).toBe(draft);
  });
});
