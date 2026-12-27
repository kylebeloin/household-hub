/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { ZodError } from "zod";
import type { CalendarEventInput, OccurrenceInput } from "../../models";
import { HouseholdContextChangedError } from "../household";
import { OfflineCache } from "../offline";
import { LogService } from "../logging";
import { CalendarEventService } from "./index";

const householdId = "00000000-0000-4000-8000-000000000001";
const calendarId = "00000000-0000-4000-8000-000000000005";
const eventId = "00000000-0000-4000-8000-000000000006";
const originalStart = "2026-03-08T14:00:00.000Z";
const encodedStart = encodeURIComponent(originalStart);

const timedEvent = {
  id: eventId,
  calendarId,
  title: "Dentist",
  location: null,
  timezone: "America/New_York",
  rrule: "FREQ=WEEKLY",
  attendeeUserIds: [],
  createdBy: null,
  createdAt: "2026-01-05T10:00:00.000Z",
  updatedAt: "2026-01-05T10:00:00.000Z",
  allDay: false,
  startsAt: "2026-03-01T14:00:00.000Z",
  endsAt: "2026-03-01T15:00:00.000Z",
};

const timedOccurrence = { ...timedEvent, originalStart };

const allDayOccurrence = {
  ...timedEvent,
  allDay: true,
  startsAt: undefined,
  endsAt: undefined,
  startDate: "2026-03-08",
  endDate: "2026-03-09",
  originalStart: "2026-03-08",
};

const eventInput: CalendarEventInput = {
  calendarId,
  title: "Dentist",
  allDay: false,
  startsAt: "2026-03-01T14:00:00.000Z",
  endsAt: "2026-03-01T15:00:00.000Z",
};

const occurrenceInput: OccurrenceInput = {
  title: "Dentist (moved)",
  allDay: false,
  startsAt: "2026-03-08T16:00:00.000Z",
  endsAt: "2026-03-08T17:00:00.000Z",
};

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

function stubFetch(response: Response) {
  return jest.spyOn(globalThis, "fetch").mockResolvedValue(response);
}

interface IRequestCase {
  name: string;
  call: () => Promise<unknown>;
  path: string;
  method: string;
  status: number;
  body?: unknown;
  result?: unknown;
}

const cases: IRequestCase[] = [
  {
    name: "get",
    call: () => CalendarEventService.get(householdId, eventId),
    path: `/api/events/${eventId}`,
    method: "GET",
    status: 200,
    result: timedEvent,
  },
  {
    name: "create",
    call: () => CalendarEventService.create(householdId, eventInput),
    path: "/api/events",
    method: "POST",
    status: 201,
    body: eventInput,
    result: timedEvent,
  },
  {
    name: "replace",
    call: () => CalendarEventService.replace(householdId, eventId, eventInput),
    path: `/api/events/${eventId}`,
    method: "PUT",
    status: 200,
    body: eventInput,
    result: timedEvent,
  },
  {
    name: "remove",
    call: () => CalendarEventService.remove(householdId, eventId),
    path: `/api/events/${eventId}`,
    method: "DELETE",
    status: 204,
  },
  {
    name: "updateOccurrence",
    call: () =>
      CalendarEventService.updateOccurrence(
        householdId,
        eventId,
        originalStart,
        occurrenceInput,
      ),
    path: `/api/events/${eventId}/occurrences/${encodedStart}`,
    method: "PUT",
    status: 200,
    body: occurrenceInput,
    result: timedOccurrence,
  },
  {
    name: "cancelOccurrence",
    call: () =>
      CalendarEventService.cancelOccurrence(
        householdId,
        eventId,
        originalStart,
      ),
    path: `/api/events/${eventId}/occurrences/${encodedStart}`,
    method: "DELETE",
    status: 204,
  },
  {
    name: "replaceFollowing",
    call: () =>
      CalendarEventService.replaceFollowing(
        householdId,
        eventId,
        originalStart,
        eventInput,
      ),
    path: `/api/events/${eventId}/following/${encodedStart}`,
    method: "PUT",
    status: 200,
    body: eventInput,
    result: timedEvent,
  },
  {
    name: "deleteFollowing",
    call: () =>
      CalendarEventService.deleteFollowing(householdId, eventId, originalStart),
    path: `/api/events/${eventId}/following/${encodedStart}`,
    method: "DELETE",
    status: 204,
  },
];

describe("CalendarEventService", () => {
  it.each(cases)(
    "$name sends $method $path",
    async ({ call, path, method, status, body, result }) => {
      const fetchSpy = stubFetch(respond(status, result));
      const invalidate = jest.spyOn(OfflineCache.instance, "invalidate");

      await expect(call()).resolves.toEqual(result);
      expect(invalidate).toHaveBeenCalledTimes(method === "GET" ? 0 : 1);
      if (method !== "GET")
        expect(invalidate).toHaveBeenCalledWith([
          {
            resource: "calendar-events:list",
            keyPrefix: `${householdId}/`,
          },
        ]);

      const [url, init] = fetchSpy.mock.calls[0] ?? [];
      expect(url).toBe(path);
      expect(init?.method ?? "GET").toBe(method);
      expect(init?.body).toBe(
        body === undefined ? undefined : JSON.stringify(body),
      );
      expect(init?.headers).toEqual({
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        "X-Household-Id": householdId,
      });
    },
  );

  it.each(cases)(
    "$name rejects an unexpected status",
    async ({ call, status }) => {
      stubFetch(respond(status === 200 ? 201 : 200, timedEvent));
      const invalidate = jest.spyOn(OfflineCache.instance, "invalidate");

      await expect(call()).rejects.toThrow(/failed$/);
      expect(invalidate).not.toHaveBeenCalled();
    },
  );

  it.each(cases)("$name reports a changed household", async ({ call }) => {
    stubFetch(respond(409, { code: "HOUSEHOLD_CONTEXT_CHANGED" }));

    await expect(call()).rejects.toBeInstanceOf(HouseholdContextChangedError);
  });

  it("encodes an all-day occurrence date and the event id", async () => {
    const fetchSpy = stubFetch(respond(204));

    await CalendarEventService.cancelOccurrence(
      householdId,
      "x/y",
      "2026-03-08",
    );

    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "/api/events/x%2Fy/occurrences/2026-03-08",
    );
  });

  it("reports an invalidation failure without rejecting a saved event", async () => {
    stubFetch(respond(201, timedEvent));
    const error = new Error("storage unavailable");
    jest.spyOn(OfflineCache.instance, "invalidate").mockRejectedValue(error);
    const warn = jest.spyOn(LogService.instance, "warn");

    await expect(
      CalendarEventService.create(householdId, eventInput),
    ).resolves.toEqual(timedEvent);
    expect(warn).toHaveBeenCalledWith(
      "offline.cache_invalidation_failed",
      expect.objectContaining({ "offline.operation": "create" }),
    );
  });

  it("rejects an event that does not match its all-day variant", async () => {
    stubFetch(respond(200, { ...timedEvent, allDay: true }));

    await expect(
      CalendarEventService.get(householdId, eventId),
    ).rejects.toThrow(ZodError);
  });
});

describe("CalendarEventService.list", () => {
  it("rejects a null range before building the cache key or fetching", async () => {
    const fetchSpy = jest.spyOn(globalThis, "fetch");

    await expect(
      CalendarEventService.list(householdId, null as never),
    ).rejects.toThrow(ZodError);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("uses the last valid range when the request cannot connect", async () => {
    OfflineCache.instance.setUser("calendar-user");
    await OfflineCache.instance.clear();
    const range = {
      from: "2026-03-01",
      to: "2026-03-31",
      calendarIds: [calendarId],
    };
    const fetchSpy = stubFetch(respond(200, [timedOccurrence]));
    try {
      await CalendarEventService.list(householdId, range);
      fetchSpy.mockRejectedValue(new TypeError("offline"));
      await expect(
        CalendarEventService.list(householdId, {
          ...range,
          calendarIds: [...range.calendarIds],
        }),
      ).resolves.toEqual([timedOccurrence]);
      await expect(
        CalendarEventService.list(householdId, {
          ...range,
          calendarIds: [],
        }),
      ).rejects.toThrow("Could not connect");
    } finally {
      await OfflineCache.instance.clear();
      OfflineCache.instance.setUser(null);
    }
  });

  it("does not restore a saved event range after deleting an event", async () => {
    OfflineCache.instance.setUser("calendar-user");
    const range = { from: "2026-03-01", to: "2026-03-31" };
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(respond(200, [timedOccurrence]))
      .mockResolvedValueOnce(respond(204))
      .mockRejectedValue(new TypeError("offline"));

    await expect(
      CalendarEventService.list(householdId, range),
    ).resolves.toEqual([timedOccurrence]);
    await CalendarEventService.remove(householdId, eventId);
    await expect(CalendarEventService.list(householdId, range)).rejects.toThrow(
      "Could not connect",
    );
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it("queries the range and passes the signal through", async () => {
    const fetchSpy = stubFetch(
      respond(200, [timedOccurrence, allDayOccurrence]),
    );
    const { signal } = new AbortController();

    await expect(
      CalendarEventService.list(
        householdId,
        { from: "2026-03-01T05:00:00.000Z", to: "2026-04-01T04:00:00.000Z" },
        signal,
      ),
    ).resolves.toEqual([timedOccurrence, allDayOccurrence]);

    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    expect(url).toBe(
      "/api/events?from=2026-03-01T05%3A00%3A00.000Z&to=2026-04-01T04%3A00%3A00.000Z",
    );
    expect(init?.signal).toBe(signal);
    expect(init?.headers).toEqual({ "X-Household-Id": householdId });
  });

  it("limits the query to the given calendars", async () => {
    const fetchSpy = stubFetch(respond(200, []));
    const otherCalendarId = "00000000-0000-4000-8000-000000000007";

    await CalendarEventService.list(householdId, {
      from: "2026-03-01",
      to: "2026-03-02",
      calendarIds: [calendarId, otherCalendarId],
    });

    const query = new URL(String(fetchSpy.mock.calls[0]?.[0]), "http://x")
      .searchParams;
    expect(query.get("calendarIds")).toBe(`${calendarId},${otherCalendarId}`);
  });

  it("omits an empty calendar filter", async () => {
    const fetchSpy = stubFetch(respond(200, []));

    await CalendarEventService.list(householdId, {
      from: "2026-03-01",
      to: "2026-03-02",
      calendarIds: [],
    });

    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "/api/events?from=2026-03-01&to=2026-03-02",
    );
  });

  it("rejects an occurrence whose original start does not match its kind", async () => {
    stubFetch(
      respond(200, [{ ...allDayOccurrence, originalStart: originalStart }]),
    );

    await expect(
      CalendarEventService.list(householdId, {
        from: "2026-03-01",
        to: "2026-03-02",
      }),
    ).rejects.toThrow(ZodError);
  });
});
