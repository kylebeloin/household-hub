import { z } from "zod";
import {
  todoItemSchema,
  todoListSchema,
  type ITodoInput,
  type ITodoItem,
  type ITodoList,
  type ITodoListInput,
  type ITodoUpdate,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson } from "../../utils/validation";
import { householdRequest } from "../household";

const todoItemsSchema = z.array(todoItemSchema);
const todoListsSchema = z.array(todoListSchema);
const listsPath = "/api/todos/lists";
const listPath = (id: string) => `${listsPath}/${encodeURIComponent(id)}`;

export class TodoService {
  /** Open items and those completed in the last day, oldest first. */
  static async list(
    householdId: string,
    signal?: AbortSignal,
  ): Promise<ITodoItem[]> {
    const response = await householdRequest(
      "/api/todos",
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return readJson(response, todoItemsSchema);
  }

  static async listLists(
    householdId: string,
    signal?: AbortSignal,
  ): Promise<ITodoList[]> {
    const response = await householdRequest(
      listsPath,
      HttpStatus.Ok,
      householdId,
      { signal },
    );
    return readJson(response, todoListsSchema);
  }

  static async createList(
    householdId: string,
    input: ITodoListInput,
    signal?: AbortSignal,
  ): Promise<ITodoList> {
    return readJson(
      await householdRequest(listsPath, HttpStatus.Created, householdId, {
        method: "POST",
        body: JSON.stringify(input),
        signal,
      }),
      todoListSchema,
    );
  }

  static async renameList(
    householdId: string,
    id: string,
    input: ITodoListInput,
    signal?: AbortSignal,
  ): Promise<ITodoList> {
    return readJson(
      await householdRequest(listPath(id), HttpStatus.Ok, householdId, {
        method: "PATCH",
        body: JSON.stringify(input),
        signal,
      }),
      todoListSchema,
    );
  }

  static async removeList(
    householdId: string,
    id: string,
    signal?: AbortSignal,
  ): Promise<void> {
    await householdRequest(listPath(id), HttpStatus.NoContent, householdId, {
      method: "DELETE",
      signal,
    });
  }

  static async create(
    householdId: string,
    input: ITodoInput,
  ): Promise<ITodoItem> {
    return readJson(
      await householdRequest("/api/todos", HttpStatus.Created, householdId, {
        method: "POST",
        body: JSON.stringify(input),
      }),
      todoItemSchema,
    );
  }

  static async update(
    householdId: string,
    id: string,
    input: ITodoUpdate,
  ): Promise<ITodoItem> {
    return readJson(
      await householdRequest(
        `/api/todos/${encodeURIComponent(id)}`,
        HttpStatus.Ok,
        householdId,
        { method: "PATCH", body: JSON.stringify(input) },
      ),
      todoItemSchema,
    );
  }

  static async remove(householdId: string, id: string): Promise<void> {
    await householdRequest(
      `/api/todos/${encodeURIComponent(id)}`,
      HttpStatus.NoContent,
      householdId,
      { method: "DELETE" },
    );
  }
}
