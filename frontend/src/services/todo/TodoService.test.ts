/**
 * @jest-environment node
 */
import { describe, expect, it, jest } from "@jest/globals";
import { ZodError } from "zod";
import { HouseholdContextChangedError } from "../household";
import { TodoService } from "./TodoService";

const householdId = "00000000-0000-4000-8000-000000000001";
const todoId = "00000000-0000-4000-8000-000000000003";

const todo = {
  id: todoId,
  listId: "00000000-0000-4000-8000-000000000004",
  title: "Buy stamps",
  assigneeUserId: null,
  createdBy: "00000000-0000-4000-8000-000000000002",
  completedAt: null,
  completedBy: null,
  dueAt: null,
  createdAt: "2026-01-05T10:00:00.000Z",
  updatedAt: "2026-01-05T10:00:00.000Z",
};

const list = {
  id: todo.listId,
  householdId,
  name: "Garden",
  isDefault: false,
  createdAt: todo.createdAt,
  updatedAt: todo.updatedAt,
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
    name: "listLists",
    call: () => TodoService.listLists(householdId),
    path: "/api/todos/lists",
    method: "GET",
    status: 200,
    result: [list],
  },
  {
    name: "createList",
    call: () => TodoService.createList(householdId, { name: "Garden" }),
    path: "/api/todos/lists",
    method: "POST",
    status: 201,
    body: { name: "Garden" },
    result: list,
  },
  {
    name: "renameList",
    call: () =>
      TodoService.renameList(householdId, list.id, { name: "Garden" }),
    path: `/api/todos/lists/${list.id}`,
    method: "PATCH",
    status: 200,
    body: { name: "Garden" },
    result: list,
  },
  {
    name: "removeList",
    call: () => TodoService.removeList(householdId, list.id),
    path: `/api/todos/lists/${list.id}`,
    method: "DELETE",
    status: 204,
  },
  {
    name: "list",
    call: () => TodoService.list(householdId),
    path: "/api/todos",
    method: "GET",
    status: 200,
    result: [todo],
  },
  {
    name: "create",
    call: () => TodoService.create(householdId, { title: "Buy stamps" }),
    path: "/api/todos",
    method: "POST",
    status: 201,
    body: { title: "Buy stamps" },
    result: todo,
  },
  {
    name: "update",
    call: () => TodoService.update(householdId, todoId, { completed: true }),
    path: `/api/todos/${todoId}`,
    method: "PATCH",
    status: 200,
    body: { completed: true },
    result: todo,
  },
  {
    name: "remove",
    call: () => TodoService.remove(householdId, todoId),
    path: `/api/todos/${todoId}`,
    method: "DELETE",
    status: 204,
  },
];

describe("TodoService", () => {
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
      stubFetch(respond(status === 200 ? 201 : 200, todo));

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

    await TodoService.list(householdId, signal);

    expect(fetchSpy.mock.calls[0]?.[1]?.signal).toBe(signal);
  });

  it("passes the abort signal through for list requests", async () => {
    const fetchSpy = stubFetch(respond(200, [list]));
    const { signal } = new AbortController();
    await TodoService.listLists(householdId, signal);
    expect(fetchSpy.mock.calls[0]?.[1]?.signal).toBe(signal);
  });

  it("encodes the id into the path", async () => {
    const fetchSpy = stubFetch(respond(204));

    await TodoService.remove(householdId, "a/b?c");

    expect(fetchSpy.mock.calls[0]?.[0]).toBe("/api/todos/a%2Fb%3Fc");
  });

  it("rejects items that do not match the schema", async () => {
    stubFetch(respond(200, [{ ...todo, completedAt: "yesterday" }]));

    await expect(TodoService.list(householdId)).rejects.toThrow(ZodError);
  });

  it.each([
    [
      "listLists",
      () => TodoService.listLists(householdId),
      200,
      [{ ...list, isDefault: "yes" }],
    ],
    [
      "createList",
      () => TodoService.createList(householdId, { name: "Garden" }),
      201,
      { ...list, householdId: "invalid" },
    ],
    [
      "renameList",
      () => TodoService.renameList(householdId, list.id, { name: "Garden" }),
      200,
      { ...list, updatedAt: "yesterday" },
    ],
  ])(
    "%s rejects malformed list responses",
    async (_name, call, status, body) => {
      stubFetch(respond(status, body));
      await expect(call()).rejects.toThrow(ZodError);
    },
  );

  it("encodes list ids when renaming and deleting", async () => {
    const fetchSpy = jest
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(respond(200, list))
      .mockResolvedValueOnce(respond(204));
    await TodoService.renameList(householdId, "a/b?c", { name: "Garden" });
    await TodoService.removeList(householdId, "a/b?c");
    expect(fetchSpy.mock.calls.map(([url]) => url)).toEqual([
      "/api/todos/lists/a%2Fb%3Fc",
      "/api/todos/lists/a%2Fb%3Fc",
    ]);
  });
});
