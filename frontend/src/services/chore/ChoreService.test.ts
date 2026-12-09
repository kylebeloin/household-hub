/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { ZodError } from "zod";
import type { IChoreInput } from "../../models";
import { HouseholdContextChangedError } from "../household";
import { ChoreService } from "./ChoreService";

const householdId = "00000000-0000-4000-8000-000000000001";
const choreId = "00000000-0000-4000-8000-000000000008";
const occurrenceId = "00000000-0000-4000-8000-000000000009";
const userId = "00000000-0000-4000-8000-000000000002";

const occurrence = {
  id: occurrenceId,
  choreId,
  assigneeUserId: userId,
  dueDate: "2026-03-08",
  status: "open",
  resolvedAt: null,
  resolvedBy: null,
  createdAt: "2026-01-05T10:00:00.000Z",
  updatedAt: "2026-01-05T10:00:00.000Z",
};

const input: IChoreInput = {
  title: "Take out bins",
  points: 2,
  schedule: "fixed",
  rrule: "FREQ=WEEKLY;BYDAY=MO",
  intervalDays: null,
  startsOn: "2026-03-02",
  assignment: "fixed",
  assigneeUserId: userId,
  rotationUserIds: [],
};

const chore = {
  ...input,
  id: choreId,
  createdBy: userId,
  createdAt: "2026-01-05T10:00:00.000Z",
  updatedAt: "2026-01-05T10:00:00.000Z",
  next: occurrence,
};

const dueChore = { ...occurrence, title: "Take out bins", points: 2 };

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
    call: () => ChoreService.list(householdId),
    path: "/api/chores",
    method: "GET",
    status: 200,
    result: [chore],
  },
  {
    name: "due",
    call: () => ChoreService.due(householdId),
    path: "/api/chores/due",
    method: "GET",
    status: 200,
    result: [dueChore],
  },
  {
    name: "kiosk due with today's completions",
    call: () => ChoreService.due(householdId, undefined, true),
    path: "/api/chores/due?includeCompleted=true",
    method: "GET",
    status: 200,
    result: [
      {
        ...dueChore,
        status: "done",
        resolvedAt: occurrence.updatedAt,
        resolvedBy: userId,
      },
    ],
  },
  {
    name: "create",
    call: () => ChoreService.create(householdId, input),
    path: "/api/chores",
    method: "POST",
    status: 201,
    body: input,
    result: chore,
  },
  {
    name: "update",
    call: () => ChoreService.update(householdId, choreId, input),
    path: `/api/chores/${choreId}`,
    method: "PUT",
    status: 200,
    body: input,
    result: chore,
  },
  {
    name: "archive",
    call: () => ChoreService.archive(householdId, choreId),
    path: `/api/chores/${choreId}`,
    method: "DELETE",
    status: 204,
  },
  {
    name: "history",
    call: () => ChoreService.history(householdId, choreId),
    path: `/api/chores/${choreId}/history`,
    method: "GET",
    status: 200,
    result: [occurrence],
  },
  ...(["complete", "skip", "reopen"] as const).map((action) => ({
    name: action,
    call: () => ChoreService[action](householdId, occurrenceId),
    path: `/api/chores/occurrences/${occurrenceId}/${action}`,
    method: "POST",
    status: 200,
    result: { ...occurrence, status: "done" },
  })),
];

describe("ChoreService", () => {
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
      stubFetch(respond(status === 200 ? 201 : 200, chore));

      await expect(call()).rejects.toThrow(/failed$/);
    },
  );

  it.each(cases)("$name reports a changed household", async ({ call }) => {
    stubFetch(respond(409, { code: "HOUSEHOLD_CONTEXT_CHANGED" }));

    await expect(call()).rejects.toBeInstanceOf(HouseholdContextChangedError);
  });

  it.each([
    ["list", () => ChoreService.list],
    ["due", () => ChoreService.due],
  ] as const)("%s passes the abort signal through", async (_name, method) => {
    const fetchSpy = stubFetch(respond(200, []));
    const { signal } = new AbortController();

    await method()(householdId, signal);

    expect(fetchSpy.mock.calls[0]?.[1]?.signal).toBe(signal);
  });

  it("history passes the abort signal through", async () => {
    const fetchSpy = stubFetch(respond(200, []));
    const { signal } = new AbortController();

    await ChoreService.history(householdId, choreId, signal);

    expect(fetchSpy.mock.calls[0]?.[1]?.signal).toBe(signal);
  });

  it("encodes ids into the path", async () => {
    const fetchSpy = stubFetch(respond(200, occurrence));

    await ChoreService.skip(householdId, "a/b");

    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "/api/chores/occurrences/a%2Fb/skip",
    );
  });

  it("rejects a chore that does not match the schema", async () => {
    stubFetch(respond(200, [{ ...chore, points: 1.5 }]));

    await expect(ChoreService.list(householdId)).rejects.toThrow(ZodError);
  });
});

describe("ChoreService.overview", () => {
  function routeFetch(due: Response) {
    return jest
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url) =>
        url === "/api/chores/due" ? due : respond(200, [chore]),
      );
  }

  it("combines the chores and what is due", async () => {
    const fetchSpy = routeFetch(respond(200, [dueChore]));
    const { signal } = new AbortController();

    await expect(ChoreService.overview(householdId, signal)).resolves.toEqual({
      chores: [chore],
      due: [dueChore],
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    for (const [, init] of fetchSpy.mock.calls) {
      expect(init?.signal).toBe(signal);
    }
  });

  it("rejects when either request fails", async () => {
    routeFetch(respond(500));

    await expect(ChoreService.overview(householdId)).rejects.toThrow(
      "GET /api/chores/due failed",
    );
  });
});
