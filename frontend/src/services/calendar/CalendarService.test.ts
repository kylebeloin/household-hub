/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { ZodError } from "zod";
import { HouseholdContextChangedError } from "../household";
import { CalendarService } from "./CalendarService";

const householdId = "00000000-0000-4000-8000-000000000001";
const calendarId = "00000000-0000-4000-8000-000000000005";

const calendar = {
  id: calendarId,
  householdId,
  ownerUserId: null,
  name: "Family",
  color: "#3366ff",
  source: "local",
  readOnly: false,
  createdAt: "2026-01-05T10:00:00.000Z",
  updatedAt: "2026-01-05T10:00:00.000Z",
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
    name: "list",
    call: () => CalendarService.list(householdId),
    path: "/api/calendars",
    method: "GET",
    status: 200,
    result: [calendar],
  },
  {
    name: "create",
    call: () =>
      CalendarService.create(householdId, { name: "Family", color: "#3366ff" }),
    path: "/api/calendars",
    method: "POST",
    status: 201,
    body: { name: "Family", color: "#3366ff" },
    result: calendar,
  },
  {
    name: "update",
    call: () =>
      CalendarService.update(householdId, calendarId, { ownerUserId: null }),
    path: `/api/calendars/${calendarId}`,
    method: "PATCH",
    status: 200,
    body: { ownerUserId: null },
    result: calendar,
  },
  {
    name: "remove",
    call: () => CalendarService.remove(householdId, calendarId),
    path: `/api/calendars/${calendarId}`,
    method: "DELETE",
    status: 204,
  },
];

describe("CalendarService", () => {
  it.each(cases)(
    "$name sends $method $path",
    async ({ call, path, method, status, body, result }) => {
      const fetchSpy = stubFetch(respond(status, result));

      await expect(call()).resolves.toEqual(result);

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
      stubFetch(respond(status === 200 ? 201 : 200, calendar));

      await expect(call()).rejects.toThrow(/failed$/);
    },
  );

  it.each(cases)("$name reports a changed household", async ({ call }) => {
    stubFetch(respond(409, { code: "HOUSEHOLD_CONTEXT_CHANGED" }));

    await expect(call()).rejects.toBeInstanceOf(HouseholdContextChangedError);
  });

  it("passes the abort signal through when listing", async () => {
    const fetchSpy = stubFetch(respond(200, []));
    const { signal } = new AbortController();

    await CalendarService.list(householdId, signal);

    expect(fetchSpy.mock.calls[0]?.[1]?.signal).toBe(signal);
  });

  it("encodes the id into the path", async () => {
    const fetchSpy = stubFetch(respond(204));

    await CalendarService.remove(householdId, "a b/c");

    expect(fetchSpy.mock.calls[0]?.[0]).toBe("/api/calendars/a%20b%2Fc");
  });

  it("rejects calendars that do not match the schema", async () => {
    stubFetch(respond(200, [{ ...calendar, source: "google" }]));

    await expect(CalendarService.list(householdId)).rejects.toThrow(ZodError);
  });
});
