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
import type {
  CalendarEvent,
  CalendarEventInput,
  CalendarEventOccurrence,
  ICalendar,
  OccurrenceInput,
} from "../../models";
import { EditScope } from "./EditScope";
import type { EventEditorState } from "./EventEditorState";
import { RepeatOption } from "./recurrence";
import { useEventFormViewModel } from "./useEventFormViewModel";

type EventStore = NonNullable<ContextType<typeof calendarEvents.storeContext>>;
type FormEditor = Extract<
  EventEditorState,
  { mode: "create" } | { mode: "edit" }
>;

const zone = "America/New_York";

function calendar(id: string, readOnly = false): ICalendar {
  return {
    id,
    householdId: "h1",
    ownerUserId: null,
    name: id,
    color: "#ef4444",
    source: readOnly ? "external" : "local",
    readOnly,
    createdAt: "",
    updatedAt: "",
  };
}

const calendars = [calendar("external", true), calendar("c1"), calendar("c2")];

const occurrence: CalendarEventOccurrence = {
  id: "e1",
  calendarId: "c1",
  title: "Swim",
  location: null,
  timezone: zone,
  rrule: null,
  attendeeUserIds: [],
  createdBy: null,
  createdAt: "",
  updatedAt: "",
  allDay: false,
  startsAt: "2026-12-08T14:00:00Z",
  endsAt: "2026-12-08T15:00:00Z",
  originalStart: "2026-12-08T14:00:00Z",
};

const recurring: CalendarEventOccurrence = {
  ...occurrence,
  rrule: "FREQ=WEEKLY;BYDAY=TU",
};

const series: CalendarEvent = {
  ...recurring,
  allDay: false,
  startsAt: "2026-12-01T14:00:00Z",
  endsAt: "2026-12-01T15:00:00Z",
};

function render(editor: FormEditor, timeZone = zone) {
  const commands = {
    create: jest.fn<(input: CalendarEventInput) => Promise<void>>(
      async () => {},
    ),
    replace: jest.fn<(id: string, input: CalendarEventInput) => Promise<void>>(
      async () => {},
    ),
    getSeries: jest.fn<(id: string) => Promise<CalendarEvent>>(
      async () => series,
    ),
    updateOccurrence: jest.fn<
      (id: string, start: string, input: OccurrenceInput) => Promise<void>
    >(async () => {}),
    replaceFollowing: jest.fn<
      (id: string, start: string, input: CalendarEventInput) => Promise<void>
    >(async () => {}),
  };
  const store = {
    promise: Promise.resolve([]),
    refresh: jest.fn(),
    isRefreshing: false,
    ...commands,
  } as unknown as EventStore;
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      calendarEvents.storeContext.Provider,
      { value: store },
      children,
    );
  const { result } = renderHook(
    () => useEventFormViewModel({ editor, timeZone, calendars }),
    { wrapper },
  );
  return { result, ...commands };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-12-08T17:00:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useEventFormViewModel", () => {
  describe("creating", () => {
    it("starts a new event in the first writable calendar", () => {
      const { result } = render({
        mode: "create",
        date: "2026-12-31",
        time: "23:30",
      });
      expect(result.current).toMatchObject({
        isNew: true,
        isRecurring: false,
        readOnly: false,
        scope: EditScope.All,
        seriesFieldsLocked: false,
        zoneNote: null,
        occurrence: null,
      });
      expect(result.current.initial).toMatchObject({
        calendarId: "c1",
        startDate: "2026-12-31",
        startTime: "23:30",
        endDate: "2027-01-01",
        endTime: "00:30",
      });
      expect(result.current.writableCalendars.map((item) => item.id)).toEqual([
        "c1",
        "c2",
      ]);
    });

    it("keeps what quick create filled in", () => {
      const { result } = render({
        mode: "create",
        date: "2026-12-08",
        prefill: { title: "Swim", calendarId: "c2" },
      });
      expect(result.current.initial).toMatchObject({
        title: "Swim",
        calendarId: "c2",
        startTime: "09:00",
      });
    });

    it("moves the end one hour after a late start, across midnight", async () => {
      const { result, create } = render({ mode: "create", date: "2026-12-31" });
      const { initial, changeInterval, save } = result.current;
      const change = changeInterval(initial, "startTime", "23:30");
      expect(change).toEqual({
        startTime: "23:30",
        endDate: "2027-01-01",
        endTime: "00:30",
      });
      await save({ ...initial, ...change, title: "Swim" });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          startsAt: "2027-01-01T04:30:00Z",
          endsAt: "2027-01-01T05:30:00Z",
        }),
      );
    });

    it("moves the start one hour before an early end, to the previous day", () => {
      const { result } = render({ mode: "create", date: "2026-12-08" });
      const { initial, changeInterval } = result.current;
      expect(changeInterval(initial, "endTime", "00:30")).toEqual({
        startDate: "2026-12-07",
        startTime: "23:30",
        endTime: "00:30",
      });
    });

    it("repairs a range when a date edit makes the endpoints equal", () => {
      const { result } = render({
        mode: "create",
        date: "2026-12-08",
        time: "23:30",
      });
      const { initial, changeInterval } = result.current;
      expect(
        changeInterval(
          { ...initial, endTime: "23:30" },
          "endDate",
          "2026-12-08",
        ),
      ).toEqual({
        startDate: "2026-12-08",
        startTime: "22:30",
        endDate: "2026-12-08",
      });
    });

    it("keeps the other endpoint for a valid range or an incomplete entry", () => {
      const { result } = render({ mode: "create", date: "2026-12-08" });
      const { initial, changeInterval } = result.current;
      expect(changeInterval(initial, "startTime", "09:30")).toEqual({
        startTime: "09:30",
      });
      expect(changeInterval(initial, "endDate", "")).toEqual({ endDate: "" });
    });

    it("aligns reversed all-day dates without changing the hidden times", () => {
      const { result } = render({ mode: "create", date: "2026-12-08" });
      const { initial, changeInterval } = result.current;
      expect(
        changeInterval({ ...initial, allDay: true }, "startDate", "2026-12-09"),
      ).toEqual({ startDate: "2026-12-09", endDate: "2026-12-09" });
    });

    it.each([
      ["2026-03-08", "02:30", "04:30", "07:30", "08:30"],
      ["2026-11-01", "01:30", "02:30", "05:30", "07:30"],
    ])(
      "repairs a timed range on the clock change of %s",
      async (date, startTime, endTime, utcStart, utcEnd) => {
        const { result, create } = render({ mode: "create", date });
        const { initial, changeInterval, save } = result.current;
        const draft = { ...initial, endTime: "00:30", title: "Swim" };
        const change = changeInterval(draft, "startTime", startTime);
        expect(change).toMatchObject({ startTime, endTime });
        await save({ ...draft, ...change });
        expect(create).toHaveBeenCalledWith(
          expect.objectContaining({
            startsAt: `${date}T${utcStart}:00Z`,
            endsAt: `${date}T${utcEnd}:00Z`,
          }),
        );
      },
    );

    it("creates the event in the viewer's zone", async () => {
      const { result, create } = render(
        { mode: "create", date: "2026-12-08" },
        "Europe/London",
      );
      await result.current.save({ ...result.current.initial, title: "Swim" });
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          startsAt: "2026-12-08T09:00:00Z",
          timezone: "Europe/London",
        }),
      );
    });

    it("returns why a draft cannot be saved", async () => {
      const { result, create } = render({ mode: "create", date: "2026-12-08" });
      await expect(
        result.current.save(result.current.initial),
      ).resolves.toEqual({ error: "Enter a title." });
      expect(create).not.toHaveBeenCalled();
    });
  });

  describe("editing a one-off event", () => {
    it("does not shift the opposite endpoint when editing a saved event", () => {
      const { result } = render({ mode: "edit", occurrence });
      const { initial, changeInterval } = result.current;
      expect(changeInterval(initial, "startTime", "12:00")).toEqual({
        startTime: "12:00",
      });
    });

    it("reads the occurrence and replaces it in its own zone", async () => {
      const { result, replace } = render(
        { mode: "edit", occurrence },
        "Europe/London",
      );
      expect(result.current).toMatchObject({
        isNew: false,
        isRecurring: false,
        scope: EditScope.All,
        zoneNote: `Times are in ${zone}.`,
        occurrence,
      });
      expect(result.current.initial).toMatchObject({
        title: "Swim",
        startTime: "09:00",
      });
      await result.current.save({
        ...result.current.initial,
        endTime: "11:00",
      });
      expect(replace).toHaveBeenCalledWith(
        "e1",
        expect.objectContaining({
          startsAt: "2026-12-08T14:00:00Z",
          endsAt: "2026-12-08T16:00:00Z",
          timezone: zone,
          rrule: null,
        }),
      );
    });

    it("is read-only in a read-only calendar", () => {
      const { result } = render({
        mode: "edit",
        occurrence: { ...occurrence, calendarId: "external" },
      });
      expect(result.current.readOnly).toBe(true);
    });
  });

  describe("editing a recurring event", () => {
    it("changes only this occurrence by default", async () => {
      const { result, updateOccurrence } = render({
        mode: "edit",
        occurrence: recurring,
      });
      expect(result.current).toMatchObject({
        isRecurring: true,
        scope: EditScope.This,
        seriesFieldsLocked: true,
      });
      await result.current.save({
        ...result.current.initial,
        title: "Late swim",
        startTime: "18:00",
        endTime: "19:00",
      });
      expect(updateOccurrence).toHaveBeenCalledWith(
        "e1",
        "2026-12-08T14:00:00Z",
        {
          allDay: false,
          startsAt: "2026-12-08T23:00:00Z",
          endsAt: "2026-12-09T00:00:00Z",
          title: "Late swim",
          location: null,
        },
      );
    });

    it("replaces this and the following occurrences", async () => {
      const { result, replaceFollowing } = render({
        mode: "edit",
        occurrence: recurring,
      });
      act(() => result.current.setScope(EditScope.Following));
      expect(result.current.seriesFieldsLocked).toBe(false);
      await result.current.save(result.current.initial);
      expect(replaceFollowing).toHaveBeenCalledWith(
        "e1",
        "2026-12-08T14:00:00Z",
        expect.objectContaining({
          startsAt: "2026-12-08T14:00:00Z",
          rrule: "FREQ=WEEKLY;BYDAY=TU",
        }),
      );
    });

    it("moves the whole series by as many days as the occurrence moved", async () => {
      const { result, getSeries, replace } = render({
        mode: "edit",
        occurrence: recurring,
      });
      act(() => result.current.setScope(EditScope.All));
      await result.current.save({
        ...result.current.initial,
        startDate: "2026-12-09",
        endDate: "2026-12-09",
        weekdays: ["WE"],
      });
      expect(getSeries).toHaveBeenCalledWith("e1");
      expect(replace).toHaveBeenCalledWith(
        "e1",
        expect.objectContaining({
          startsAt: "2026-12-02T14:00:00Z",
          endsAt: "2026-12-02T15:00:00Z",
          rrule: "FREQ=WEEKLY;BYDAY=WE",
        }),
      );
    });

    it("returns a rule error for the whole series without saving", async () => {
      const { result, replace } = render({
        mode: "edit",
        occurrence: recurring,
      });
      act(() => result.current.setScope(EditScope.All));
      await expect(
        result.current.save({ ...result.current.initial, weekdays: ["MO"] }),
      ).resolves.toEqual({
        error: "Include the start day in the days it repeats on.",
      });
      expect(replace).not.toHaveBeenCalled();
    });
  });

  describe("repeatChoices", () => {
    it("labels choices against the start and offers a custom rule only when one is kept", () => {
      const plain = render({ mode: "edit", occurrence }).result.current;
      const choices = plain.repeatChoices("2026-12-29");
      expect(choices.map((choice) => choice.value)).not.toContain(
        RepeatOption.Custom,
      );
      expect(
        choices.find((choice) => choice.value === RepeatOption.MonthlyByWeekday)
          ?.label,
      ).toBe("Monthly on the last Tuesday");

      const custom = render({
        mode: "edit",
        occurrence: { ...occurrence, rrule: "FREQ=HOURLY" },
      }).result.current;
      expect(
        custom.repeatChoices("2026-12-08").map((choice) => choice.value),
      ).toContain(RepeatOption.Custom);
    });

    it("falls back to the option names for an unreadable date", () => {
      const { result } = render({ mode: "create", date: "2026-12-08" });
      expect(result.current.repeatChoices("")[0]).toEqual({
        value: RepeatOption.None,
        label: RepeatOption.None,
      });
    });
  });
});
