import {
  todoItemSchema,
  type ITodoFilters,
  type ITodoInput,
  type ITodoItem,
  type ITodoUpdate,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { zodValidate } from "../../utils/validation";
import { HouseholdContextChangedError } from "../household/errors";
import {
  todoEmptyResponseSchema,
  todoErrorSchema,
  todoListSchema,
} from "./todoSchemas";

const acceptedStatus = {
  list: HttpStatus.Ok,
  create: HttpStatus.Created,
  update: HttpStatus.Ok,
  remove: HttpStatus.NoContent,
} as const;

interface ITodoLoaders {
  listMine: (signal: AbortSignal) => Promise<ITodoItem[]>;
  listAll: (signal: AbortSignal) => Promise<ITodoItem[]>;
  listMineDone: (signal: AbortSignal) => Promise<ITodoItem[]>;
  listAllDone: (signal: AbortSignal) => Promise<ITodoItem[]>;
}

const scopedLoaders = new Map<string, ITodoLoaders>();

async function request(
  path: string,
  status: number,
  options: RequestInit,
): Promise<Response> {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
  });
  if (response.status !== status) {
    const json: unknown = await response.json().catch(() => null);
    const [body, error] = zodValidate(json, todoErrorSchema);
    if (error) throw new Error("Invalid to-do error response");
    if (
      response.status === HttpStatus.Conflict &&
      body.code === "HOUSEHOLD_CONTEXT_CHANGED"
    ) {
      throw new HouseholdContextChangedError();
    }
    throw new Error(body.error);
  }
  return response;
}

async function readItem(response: Response): Promise<ITodoItem> {
  const [item, error] = zodValidate(await response.json(), todoItemSchema);
  if (error) throw error;
  return item;
}

function headers(householdId?: string, json = false) {
  return {
    ...(householdId ? { "X-Household-Id": householdId } : {}),
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

export class TodoService {
  static async list(
    filters: ITodoFilters = {},
    signal?: AbortSignal,
    householdId?: string,
  ): Promise<ITodoItem[]> {
    const query = new URLSearchParams({ status: filters.status ?? "open" });
    if (filters.assignee) query.set("assignee", filters.assignee);
    const response = await request(`/api/todos?${query}`, acceptedStatus.list, {
      signal,
      headers: headers(householdId),
    });
    const [items, error] = zodValidate(await response.json(), todoListSchema);
    if (error) throw error;
    return items;
  }

  static listMine(
    signal?: AbortSignal,
    householdId?: string,
    status: ITodoFilters["status"] = "open",
  ) {
    return TodoService.list({ assignee: "me", status }, signal, householdId);
  }

  static listAll(
    signal?: AbortSignal,
    householdId?: string,
    status: ITodoFilters["status"] = "open",
  ) {
    return TodoService.list({ status }, signal, householdId);
  }

  /** Stable loaders share requests without reusing another household's data. */
  static loadersFor(userId: string, householdId: string): ITodoLoaders {
    const key = `${userId}:${householdId}`;
    const existing = scopedLoaders.get(key);
    if (existing) return existing;
    const loaders = {
      listMine: (signal: AbortSignal) =>
        TodoService.listMine(signal, householdId),
      listAll: (signal: AbortSignal) =>
        TodoService.listAll(signal, householdId),
      listMineDone: (signal: AbortSignal) =>
        TodoService.listMine(signal, householdId, "done"),
      listAllDone: (signal: AbortSignal) =>
        TodoService.listAll(signal, householdId, "done"),
    };
    scopedLoaders.set(key, loaders);
    return loaders;
  }

  static async create(
    householdId: string,
    input: ITodoInput,
    signal?: AbortSignal,
  ): Promise<ITodoItem> {
    return readItem(
      await request("/api/todos", acceptedStatus.create, {
        method: "POST",
        headers: headers(householdId, true),
        body: JSON.stringify(input),
        signal,
      }),
    );
  }

  static async update(
    householdId: string,
    id: string,
    input: ITodoUpdate,
    signal?: AbortSignal,
  ): Promise<ITodoItem> {
    return readItem(
      await request(
        `/api/todos/${encodeURIComponent(id)}`,
        acceptedStatus.update,
        {
          method: "PATCH",
          headers: headers(householdId, true),
          body: JSON.stringify(input),
          signal,
        },
      ),
    );
  }

  static async remove(
    householdId: string,
    id: string,
    signal?: AbortSignal,
  ): Promise<void> {
    const response = await request(
      `/api/todos/${encodeURIComponent(id)}`,
      acceptedStatus.remove,
      {
        method: "DELETE",
        headers: headers(householdId),
        signal,
      },
    );
    const [, error] = zodValidate(
      await response.text(),
      todoEmptyResponseSchema,
    );
    if (error) throw error;
  }
}
