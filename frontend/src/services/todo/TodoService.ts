import { z } from "zod";
import {
  todoItemSchema,
  type ITodoInput,
  type ITodoItem,
  type ITodoUpdate,
} from "../../models";
import { HttpStatus } from "../../utils/http";
import { readJson } from "../../utils/validation";
import { householdRequest } from "../household";

const todoListSchema = z.array(todoItemSchema);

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
    return readJson(response, todoListSchema);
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
