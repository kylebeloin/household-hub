import type { PoolClient } from "pg";
import { isUniqueViolation } from "../../db/postgresErrors";
import { NotFoundError, type DomainError } from "../../errors";
import type {
  ITodoItem,
  ITodoItemInput,
  ITodoItemUpdate,
  ITodoList,
  ITodoListInput,
} from "../../models/todo";
import type { ITodoListRow } from "./ITodoListRow";
import { tryCatch } from "../../utils/tryCatch";
import type { Result } from "../../utils/types";
import { Access, withActor } from "../access";
import {
  DefaultTodoListError,
  DuplicateTodoListNameError,
  InvalidAssigneeError,
} from "./errors";
import type { ITodoRepository } from "./ITodoRepository";
import type { ITodoRow } from "./ITodoRow";
import {
  recentlyCompletedWindow,
  todoItem,
  todoList,
  todoSql,
} from "./todoSql";

async function validateAssignee(
  client: PoolClient,
  householdId: string | null,
  assigneeUserId: string | null | undefined,
): Promise<InvalidAssigneeError | null> {
  if (!assigneeUserId) return null;
  const result = await client.query(todoSql.assignee, [
    assigneeUserId,
    householdId,
  ]);
  return result.rowCount ? null : new InvalidAssigneeError();
}

async function validateList(
  client: PoolClient,
  householdId: string | null,
  listId: string | undefined,
): Promise<NotFoundError | null> {
  if (listId === undefined) return null;
  const result = await client.query(todoSql.lockList, [listId, householdId]);
  return result.rowCount ? null : new NotFoundError();
}

export class PostgresTodoRepository implements ITodoRepository {
  async list(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem[], DomainError>> {
    return withActor<ITodoItem[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<ITodoRow>(todoSql.list, [
          actor.householdId,
          recentlyCompletedWindow,
        ]);
        return [result.rows.map(todoItem), null];
      },
      expectedHouseholdId,
    );
  }

  async listLists(
    actorId: string,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoList[], DomainError>> {
    return withActor<ITodoList[]>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<ITodoListRow>(todoSql.listLists, [
          actor.householdId,
        ]);
        return [result.rows.map(todoList), null];
      },
      expectedHouseholdId,
    );
  }

  async createList(
    actorId: string,
    id: string,
    data: ITodoListInput,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoList, DomainError>> {
    return withActor<ITodoList>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query<ITodoListRow>(todoSql.createList, [
          id,
          actor.householdId,
          data.name,
        ]);
        if (!result.rowCount) return [null, new DuplicateTodoListNameError()];
        return [todoList(result.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  private async lockEditableList(
    client: PoolClient,
    id: string,
    householdId: string | null,
  ): Promise<DomainError | null> {
    const existing = await client.query<Pick<ITodoListRow, "is_default">>(
      todoSql.lockList,
      [id, householdId],
    );
    if (!existing.rowCount) return new NotFoundError();
    return existing.rows[0].is_default ? new DefaultTodoListError() : null;
  }

  async renameList(
    actorId: string,
    id: string,
    data: ITodoListInput,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoList, DomainError>> {
    const [result, error] = await tryCatch(() =>
      withActor<ITodoList>(
        actorId,
        Access.householdMember,
        async (client, actor) => {
          const denied = await this.lockEditableList(
            client,
            id,
            actor.householdId,
          );
          if (denied) return [null, denied];
          const updated = await client.query<ITodoListRow>(todoSql.renameList, [
            id,
            data.name,
          ]);
          return [todoList(updated.rows[0]), null];
        },
        expectedHouseholdId,
      ),
    );
    if (!error) return result;
    if (isUniqueViolation(error, "todo_lists_household_name_idx"))
      return [null, new DuplicateTodoListNameError()];
    throw error;
  }

  async deleteList(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const denied = await this.lockEditableList(
          client,
          id,
          actor.householdId,
        );
        if (denied) return [null, denied];
        const params = [id, actor.householdId];
        await client.query(todoSql.moveToDefault, params);
        const removed = await client.query(todoSql.deleteList, params);
        if (removed.rowCount !== 1)
          throw new Error("Locked to-do list was not removed");
        return [null, null];
      },
      expectedHouseholdId,
    );
  }

  async create(
    actorId: string,
    id: string,
    data: ITodoItemInput,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem, DomainError>> {
    return withActor<ITodoItem>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const invalidList = await validateList(
          client,
          actor.householdId,
          data.listId,
        );
        if (invalidList) return [null, invalidList];
        const invalid = await validateAssignee(
          client,
          actor.householdId,
          data.assigneeUserId,
        );
        if (invalid) return [null, invalid];
        const result = await client.query<ITodoRow>(todoSql.create, [
          id,
          actor.householdId,
          data.title,
          data.assigneeUserId ?? null,
          actorId,
          data.listId ?? null,
          data.dueAt ?? null,
        ]);
        return [todoItem(result.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  async update(
    actorId: string,
    id: string,
    data: ITodoItemUpdate,
    expectedHouseholdId?: string,
  ): Promise<Result<ITodoItem, DomainError>> {
    return withActor<ITodoItem>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const invalidList = await validateList(
          client,
          actor.householdId,
          data.listId,
        );
        if (invalidList) return [null, invalidList];
        const existing = await client.query(todoSql.lockItem, [
          id,
          actor.householdId,
        ]);
        if (!existing.rowCount) return [null, new NotFoundError()];
        const invalid = await validateAssignee(
          client,
          actor.householdId,
          data.assigneeUserId,
        );
        if (invalid) return [null, invalid];
        const result = await client.query<ITodoRow>(todoSql.update, [
          id,
          data.title ?? null,
          data.assigneeUserId !== undefined,
          data.assigneeUserId ?? null,
          data.completed ?? null,
          actorId,
          actor.householdId,
          data.listId ?? null,
          data.dueAt !== undefined,
          data.dueAt ?? null,
        ]);
        return [todoItem(result.rows[0]), null];
      },
      expectedHouseholdId,
    );
  }

  async delete(
    actorId: string,
    id: string,
    expectedHouseholdId?: string,
  ): Promise<Result<null, DomainError>> {
    return withActor<null>(
      actorId,
      Access.householdMember,
      async (client, actor) => {
        const result = await client.query(todoSql.delete, [
          id,
          actor.householdId,
        ]);
        return result.rowCount ? [null, null] : [null, new NotFoundError()];
      },
      expectedHouseholdId,
    );
  }
}
