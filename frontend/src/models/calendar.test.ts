import { describe, expect, it } from "@jest/globals";
import {
  calendarEventOccurrenceSchema,
  calendarEventSchema,
  calendarSchema,
} from "./calendar";

const id = "6f1c2d3e-4b5a-4c7d-8e9f-0a1b2c3d4e5f";
const stamp = "2026-12-08T17:00:00Z";

const fields = {
  id,
  calendarId: id,
  title: "Dentist",
  location: null,
  timezone: "America/New_York",
  rrule: null,
  attendeeUserIds: [id],
  createdBy: null,
  createdAt: stamp,
  updatedAt: stamp,
};
const timed = { ...fields, allDay: false, startsAt: stamp, endsAt: stamp };
const allDay = {
  ...fields,
  allDay: true,
  startDate: "2026-12-08",
  endDate: "2026-12-09",
};

describe("calendarSchema", () => {
  const calendar = {
    id,
    householdId: id,
    ownerUserId: null,
    name: "Family",
    color: "#ff0000",
    source: "local",
    readOnly: false,
    createdAt: stamp,
    updatedAt: stamp,
  };

  it("accepts a shared calendar", () => {
    expect(calendarSchema.safeParse(calendar).success).toBe(true);
  });

  it("rejects an unknown source", () => {
    expect(
      calendarSchema.safeParse({ ...calendar, source: "google" }).success,
    ).toBe(false);
  });
});

describe("calendarEventSchema", () => {
  it("accepts timed and all-day events", () => {
    expect(calendarEventSchema.safeParse(timed).success).toBe(true);
    expect(calendarEventSchema.safeParse(allDay).success).toBe(true);
  });

  it("requires the fields of the kind named by allDay", () => {
    expect(
      calendarEventSchema.safeParse({ ...allDay, allDay: false }).success,
    ).toBe(false);
    expect(
      calendarEventSchema.safeParse({ ...timed, allDay: true }).success,
    ).toBe(false);
  });

  it("rejects a timed event whose start is a date", () => {
    expect(
      calendarEventSchema.safeParse({ ...timed, startsAt: "2026-12-08" })
        .success,
    ).toBe(false);
  });

  it("rejects a non-uuid attendee", () => {
    expect(
      calendarEventSchema.safeParse({ ...timed, attendeeUserIds: ["alex"] })
        .success,
    ).toBe(false);
  });
});

describe("calendarEventOccurrenceSchema", () => {
  it("matches originalStart to the event kind", () => {
    expect(
      calendarEventOccurrenceSchema.safeParse({
        ...timed,
        originalStart: stamp,
      }).success,
    ).toBe(true);
    expect(
      calendarEventOccurrenceSchema.safeParse({
        ...allDay,
        originalStart: "2026-12-08",
      }).success,
    ).toBe(true);
    expect(
      calendarEventOccurrenceSchema.safeParse({
        ...allDay,
        originalStart: stamp,
      }).success,
    ).toBe(false);
  });

  it("requires originalStart", () => {
    expect(calendarEventOccurrenceSchema.safeParse(timed).success).toBe(false);
  });
});
