/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { ZodError } from "zod";
import { HouseholdContextChangedError } from "../household";
import { GroceryService } from "./GroceryService";

const householdId = "00000000-0000-4000-8000-000000000001";
const listId = "00000000-0000-4000-8000-00000000000a";
const itemId = "00000000-0000-4000-8000-00000000000b";
const userId = "00000000-0000-4000-8000-000000000002";

const list = {
  id: listId,
  name: "Weekly shop",
  tag: "costco",
  createdBy: userId,
  completedAt: null,
  completedBy: null,
  createdAt: "2026-01-05T10:00:00.000Z",
  updatedAt: "2026-01-05T10:00:00.000Z",
  itemCount: 1,
  checkedCount: 0,
};

const item = {
  id: itemId,
  listId,
  name: "Milk",
  quantity: "2",
  category: null,
  addedBy: userId,
  checkedAt: null,
  checkedBy: null,
  createdAt: "2026-01-05T10:00:00.000Z",
  updatedAt: "2026-01-05T10:00:00.000Z",
};

const detail = { ...list, items: [item] };

function respond(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
  });
}

function stubFetch(response: Response) {
  return jest.spyOn(globalThis, "fetch").mockResolvedValue(response);
}

function requestedUrl(spy: ReturnType<typeof stubFetch>, call = 0): URL {
  return new URL(String(spy.mock.calls[call]?.[0]), "http://localhost");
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
    name: "search",
    call: () => GroceryService.search(householdId, { status: "open" }),
    path: "/api/grocery-lists?status=open",
    method: "GET",
    status: 200,
    result: [list],
  },
  {
    name: "get",
    call: () => GroceryService.get(householdId, listId),
    path: `/api/grocery-lists/${listId}`,
    method: "GET",
    status: 200,
    result: detail,
  },
  {
    name: "createList",
    call: () =>
      GroceryService.createList(householdId, {
        name: "Weekly shop",
        copyFromId: listId,
      }),
    path: "/api/grocery-lists",
    method: "POST",
    status: 201,
    body: { name: "Weekly shop", copyFromId: listId },
    result: detail,
  },
  {
    name: "updateList",
    call: () =>
      GroceryService.updateList(householdId, listId, { completed: true }),
    path: `/api/grocery-lists/${listId}`,
    method: "PATCH",
    status: 200,
    body: { completed: true },
    result: detail,
  },
  {
    name: "removeList",
    call: () => GroceryService.removeList(householdId, listId),
    path: `/api/grocery-lists/${listId}`,
    method: "DELETE",
    status: 204,
  },
  {
    name: "createItem",
    call: () =>
      GroceryService.createItem(householdId, listId, { name: "Milk" }),
    path: `/api/grocery-lists/${listId}/items`,
    method: "POST",
    status: 201,
    body: { name: "Milk" },
    result: item,
  },
  {
    name: "updateItem",
    call: () =>
      GroceryService.updateItem(householdId, listId, itemId, { checked: true }),
    path: `/api/grocery-lists/${listId}/items/${itemId}`,
    method: "PATCH",
    status: 200,
    body: { checked: true },
    result: item,
  },
  {
    name: "removeItem",
    call: () => GroceryService.removeItem(householdId, listId, itemId),
    path: `/api/grocery-lists/${listId}/items/${itemId}`,
    method: "DELETE",
    status: 204,
  },
];

describe("GroceryService", () => {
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
      stubFetch(respond(status === 200 ? 201 : 200, detail));

      await expect(call()).rejects.toThrow(/failed$/);
    },
  );

  it.each(cases)("$name reports a changed household", async ({ call }) => {
    stubFetch(respond(409, { code: "HOUSEHOLD_CONTEXT_CHANGED" }));

    await expect(call()).rejects.toBeInstanceOf(HouseholdContextChangedError);
  });

  it("encodes both ids into an item path", async () => {
    const fetchSpy = stubFetch(respond(204));

    await GroceryService.removeItem(householdId, "l/1", "i?2");

    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "/api/grocery-lists/l%2F1/items/i%3F2",
    );
  });

  it("rejects a list detail that does not match the schema", async () => {
    stubFetch(respond(200, { ...detail, items: [{ ...item, listId: "x" }] }));

    await expect(GroceryService.get(householdId, listId)).rejects.toThrow(
      ZodError,
    );
  });

  it("get passes the abort signal through", async () => {
    const fetchSpy = stubFetch(respond(200, detail));
    const { signal } = new AbortController();

    await GroceryService.get(householdId, listId, signal);

    expect(fetchSpy.mock.calls[0]?.[1]?.signal).toBe(signal);
  });
});

describe("GroceryService.search", () => {
  it("adds the text and tag filters and the signal", async () => {
    const fetchSpy = stubFetch(respond(200, []));
    const { signal } = new AbortController();

    await GroceryService.search(
      householdId,
      { status: "completed", q: "bread & milk", tag: "farm shop" },
      signal,
    );

    const url = requestedUrl(fetchSpy);
    expect(url.pathname).toBe("/api/grocery-lists");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      status: "completed",
      q: "bread & milk",
      tag: "farm shop",
    });
    expect(fetchSpy.mock.calls[0]?.[1]?.signal).toBe(signal);
  });

  it("omits empty filters", async () => {
    const fetchSpy = stubFetch(respond(200, []));

    await GroceryService.search(householdId, {
      status: "completed",
      q: "",
      tag: "",
    });

    expect(fetchSpy.mock.calls[0]?.[0]).toBe(
      "/api/grocery-lists?status=completed",
    );
  });

  it("rejects counts that do not match the schema", async () => {
    stubFetch(respond(200, [{ ...list, itemCount: -1 }]));

    await expect(
      GroceryService.search(householdId, { status: "open" }),
    ).rejects.toThrow(ZodError);
  });
});

describe("GroceryService.overview", () => {
  const completed = { ...list, completedAt: "2026-01-06T10:00:00.000Z" };

  function routeFetch(tags: Response) {
    return jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input), "http://localhost");
      if (url.pathname === "/api/grocery-lists/tags") return tags;
      const status = url.searchParams.get("status");
      return respond(200, status === "open" ? [list] : [completed]);
    });
  }

  it("loads open lists, matching past trips and tags", async () => {
    const fetchSpy = routeFetch(respond(200, ["costco", "farm"]));
    const { signal } = new AbortController();

    await expect(
      GroceryService.overview(householdId, "cost", signal),
    ).resolves.toEqual({
      open: [list],
      completed: [completed],
      tags: ["costco", "farm"],
    });

    const urls = fetchSpy.mock.calls.map(([input]) => String(input));
    expect(urls).toEqual(
      expect.arrayContaining([
        "/api/grocery-lists?status=open",
        "/api/grocery-lists?status=completed&q=cost",
        "/api/grocery-lists/tags",
      ]),
    );
    for (const [, init] of fetchSpy.mock.calls) {
      expect(init?.signal).toBe(signal);
      expect(init?.headers).toEqual({ "X-Household-Id": householdId });
    }
  });

  it("lists all recent trips when the query is empty", async () => {
    const fetchSpy = routeFetch(respond(200, []));

    await GroceryService.overview(householdId, "");

    expect(fetchSpy.mock.calls.map(([input]) => String(input))).toContain(
      "/api/grocery-lists?status=completed",
    );
  });

  it("rejects tags that are not strings", async () => {
    routeFetch(respond(200, [1]));

    await expect(GroceryService.overview(householdId, "")).rejects.toThrow(
      ZodError,
    );
  });

  it("rejects when the tags request fails", async () => {
    routeFetch(respond(500));

    await expect(GroceryService.overview(householdId, "")).rejects.toThrow(
      "GET /api/grocery-lists/tags failed",
    );
  });
});
