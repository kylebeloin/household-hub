import assert from "node:assert/strict";
import { test } from "node:test";
import type {
  CalendarEvent,
  CalendarEventInput,
  CalendarEventOccurrence,
  ICalendarEventException,
  ICalendarEventFields,
} from "../src/models/calendar";
import {
  calendarEventInputSchema,
  InvalidRecurrenceError,
  recurrenceRuleSchema,
} from "../src/services/calendar";
import {
  cutBefore,
  expandSeries,
  occurrenceOf,
  recurrenceEnd,
} from "../src/services/calendar/recurrence";

const calendarId = "00000000-0000-4000-8000-000000000001";

function fields(rrule: string | null, timezone: string): ICalendarEventFields {
  return {
    id: "00000000-0000-4000-8000-000000000002",
    calendarId,
    title: "Swim",
    location: null,
    timezone,
    rrule,
    attendeeUserIds: [],
    createdBy: null,
    createdAt: "2027-01-01T00:00:00.000Z",
    updatedAt: "2027-01-01T00:00:00.000Z",
  };
}

function timed(
  startsAt: string,
  endsAt: string,
  rrule: string | null,
  timezone = "America/New_York",
): CalendarEvent {
  return { ...fields(rrule, timezone), allDay: false, startsAt, endsAt };
}

const expand = (
  event: CalendarEvent,
  from: string,
  to: string,
  exceptions: ICalendarEventException[] = [],
) => expandSeries([{ event, exceptions }], Date.parse(from), Date.parse(to));

const starts = (occurrences: CalendarEventOccurrence[]) =>
  occurrences.map((occurrence) =>
    occurrence.allDay ? occurrence.startDate : occurrence.startsAt,
  );

test("RRULE subset is normalized and anything else is rejected", () => {
  assert.equal(
    recurrenceRuleSchema.parse(" freq=weekly;byday=mo,we;interval=2 "),
    "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE",
  );
  assert.equal(
    recurrenceRuleSchema.parse("FREQ=MONTHLY;BYDAY=-1FR"),
    "FREQ=MONTHLY;BYDAY=-1FR",
  );
  for (const rule of [
    "",
    "FREQ=HOURLY",
    "BYDAY=MO",
    "FREQ=DAILY;FREQ=DAILY",
    "FREQ=DAILY;COUNT=2;UNTIL=20270101",
    "FREQ=WEEKLY;BYDAY=-1FR",
    "FREQ=DAILY;UNTIL=20270231",
    "DTSTART=20270101T000000Z;FREQ=DAILY",
    "FREQ=DAILY;COUNT=0",
  ]) {
    assert(!recurrenceRuleSchema.safeParse(rule).success, rule);
  }
});

test("recurring input needs a zone and an UNTIL that matches all-day", () => {
  const base = {
    calendarId,
    title: "Swim",
    allDay: false,
    startsAt: "2027-03-01T14:00:00Z",
    endsAt: "2027-03-01T15:00:00Z",
  };
  assert(
    calendarEventInputSchema.safeParse({
      ...base,
      timezone: "UTC",
      rrule: "FREQ=DAILY;UNTIL=20270310T140000Z",
    }).success,
  );
  for (const body of [
    { ...base, rrule: "FREQ=DAILY" },
    { ...base, timezone: "UTC", rrule: "FREQ=DAILY;UNTIL=20270310" },
    {
      calendarId,
      title: "Holiday",
      allDay: true,
      startDate: "2027-03-01",
      endDate: "2027-03-02",
      timezone: "UTC",
      rrule: "FREQ=DAILY;UNTIL=20270310T000000Z",
    },
  ]) {
    assert(!calendarEventInputSchema.safeParse(body).success);
  }
});

test("weekly occurrences keep their wall-clock time across DST changes", () => {
  const spring = timed(
    "2027-03-01T14:00:00.000Z",
    "2027-03-01T15:00:00.000Z",
    "FREQ=WEEKLY;BYDAY=MO",
  );
  assert.deepEqual(
    starts(expand(spring, "2027-03-01T00:00:00Z", "2027-03-23T00:00:00Z")),
    [
      "2027-03-01T14:00:00.000Z",
      "2027-03-08T14:00:00.000Z",
      "2027-03-15T13:00:00.000Z",
      "2027-03-22T13:00:00.000Z",
    ],
  );
  const autumn = timed(
    "2027-10-25T13:00:00.000Z",
    "2027-10-25T14:00:00.000Z",
    "FREQ=WEEKLY;BYDAY=MO",
  );
  assert.deepEqual(
    starts(expand(autumn, "2027-10-20T00:00:00Z", "2027-11-10T00:00:00Z")),
    [
      "2027-10-25T13:00:00.000Z",
      "2027-11-01T13:00:00.000Z",
      "2027-11-08T14:00:00.000Z",
    ],
  );
});

test("an occurrence at a wall-clock time skipped by DST moves forward", () => {
  const event = timed(
    "2027-03-12T07:30:00.000Z",
    "2027-03-12T08:00:00.000Z",
    "FREQ=DAILY",
  );
  assert.deepEqual(
    starts(expand(event, "2027-03-12T00:00:00Z", "2027-03-16T00:00:00Z")),
    [
      "2027-03-12T07:30:00.000Z",
      "2027-03-13T07:30:00.000Z",
      "2027-03-14T07:30:00.000Z",
      "2027-03-15T06:30:00.000Z",
    ],
  );
});

test("recurrenceEnd validates the start and finds when a bounded series ends", () => {
  const input = (
    startsAt: string,
    endsAt: string,
    rrule: string,
  ): CalendarEventInput => ({
    calendarId,
    title: "X",
    allDay: false,
    startsAt,
    endsAt,
    timezone: "UTC",
    rrule,
  });
  assert.deepEqual(
    recurrenceEnd(
      input(
        "2027-01-31T15:00:00.000Z",
        "2027-01-31T16:00:00.000Z",
        "FREQ=MONTHLY;BYMONTHDAY=31;COUNT=3",
      ),
    ),
    ["2027-05-31T16:00:00.000Z", null],
  );
  assert.deepEqual(
    recurrenceEnd(
      input(
        "2027-01-01T10:00:00.000Z",
        "2027-01-01T11:00:00.000Z",
        "FREQ=DAILY",
      ),
    ),
    [null, null],
  );
  for (const invalid of [
    input(
      "2027-03-02T14:00:00.000Z",
      "2027-03-02T15:00:00.000Z",
      "FREQ=WEEKLY;BYDAY=MO",
    ),
    {
      ...input(
        "2027-03-01T14:00:00.000Z",
        "2027-03-01T15:00:00.000Z",
        "FREQ=DAILY",
      ),
      timezone: undefined,
    },
  ]) {
    const [, error] = recurrenceEnd(invalid);
    assert(error instanceof InvalidRecurrenceError);
  }
  const [, none] = recurrenceEnd({
    calendarId,
    title: "X",
    allDay: true,
    startDate: "2027-01-01",
    endDate: "2027-01-02",
  });
  assert.equal(none, null);
});

test("exceptions cancel occurrences and overrides can move one into range", () => {
  const event = timed(
    "2027-01-01T10:00:00.000Z",
    "2027-01-01T11:00:00.000Z",
    "FREQ=DAILY;COUNT=5",
    "UTC",
  );
  const occurrences = expand(
    event,
    "2027-01-01T00:00:00Z",
    "2027-01-04T00:00:00Z",
    [
      {
        originalStart: "2027-01-02T10:00:00.000Z",
        cancelled: true,
        override: null,
      },
      {
        originalStart: "2027-01-05T10:00:00.000Z",
        cancelled: false,
        override: {
          title: "Moved",
          allDay: false,
          startsAt: "2027-01-03T18:00:00.000Z",
          endsAt: "2027-01-03T19:00:00.000Z",
        },
      },
    ],
  );
  assert.deepEqual(
    occurrences.map((occurrence) => [
      occurrence.originalStart,
      starts([occurrence])[0],
      occurrence.title,
    ]),
    [
      ["2027-01-01T10:00:00.000Z", "2027-01-01T10:00:00.000Z", "Swim"],
      ["2027-01-03T10:00:00.000Z", "2027-01-03T10:00:00.000Z", "Swim"],
      ["2027-01-05T10:00:00.000Z", "2027-01-03T18:00:00.000Z", "Moved"],
    ],
  );
});

test("all-day series are keyed and expanded by date", () => {
  const event: CalendarEvent = {
    ...fields("FREQ=YEARLY", "America/New_York"),
    allDay: true,
    startDate: "2026-12-25",
    endDate: "2026-12-26",
  };
  const [christmas, ...rest] = expand(
    event,
    "2027-12-20T00:00:00Z",
    "2028-01-01T00:00:00Z",
  );
  assert.equal(rest.length, 0);
  assert(christmas.allDay);
  assert.equal(christmas.originalStart, "2027-12-25");
  assert.equal(christmas.endDate, "2027-12-26");
  assert.equal(occurrenceOf(event, "2027-12-26"), null);
  assert.equal(occurrenceOf(event, "2027-12-25T05:00:00.000Z"), null);
});

test("cutBefore ends a series at the previous occurrence", () => {
  const event = timed(
    "2027-01-01T10:00:00.000Z",
    "2027-01-01T11:00:00.000Z",
    "FREQ=DAILY;COUNT=5",
    "UTC",
  );
  assert.deepEqual(cutBefore(event, "2027-01-03T10:00:00.000Z"), {
    fromOriginalStart: "2027-01-03T10:00:00.000Z",
    rrule: "FREQ=DAILY;UNTIL=20270102T100000Z",
    recurrenceUntil: "2027-01-02T11:00:00.000Z",
  });
  assert.equal(cutBefore(event, "2027-01-01T10:00:00.000Z"), null);
  assert.equal(occurrenceOf(event, "2027-01-03T11:00:00.000Z"), null);
});
